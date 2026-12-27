import { createAdminClient } from '@/lib/supabase/admin'
import { randomUUID } from 'crypto'
import { datasNovasDaSerie, participantesDaUltimaOcorrencia } from '@/lib/data/agenda'
import { gerarAulas } from '@/lib/data/aulas'
import type { AgendaSerie } from '@/lib/supabase/database.types'
import { instrutorHerdado } from '@/lib/data/controloInstrutores'

// Corre uma vez por dia. Mantém a janela de ocorrências já geradas de
// cada série "indefinida" sempre ~90 dias à frente de hoje — nunca gera
// "para sempre" de uma vez (ver HORIZONTE_INDEFINIDO_DIAS em
// lib/data/agenda.ts). Uma série deixa de ser estendida assim que
// alguém a interrompe (agenda_series.ativa = false, ver pararSerie em
// app/painel/[estudio]/agenda/actions.ts).
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  // Chamada pelo pg_cron da BD (com o segredo da sincronização da app do
  // cliente, guardado no Vault) ou à mão com CRON_SECRET.
  const segredos = [process.env.CRON_SECRET, process.env.APP_CLIENTES_CRON_SECRET].filter(Boolean)
  const recebido = request.headers.get('authorization')
  if (!segredos.some((s) => recebido === `Bearer ${s}`)) {
    return new Response('unauthorized', { status: 401 })
  }

  const admin = createAdminClient()
  const hoje = new Date().toISOString().slice(0, 10)

  const { data: seriesData, error: erroSeries } = await admin
    .from('agenda_series')
    .select('*')
    .eq('ativa', true)
  if (erroSeries) return Response.json({ error: erroSeries.message }, { status: 500 })

  const series = (seriesData ?? []) as AgendaSerie[]
  let totalGeradas = 0

  // Dias em que o estúdio está fechado (feriados): as séries saltam-nos.
  const { data: fechadosData } = await admin.from('dias_fechados').select('estudio_id, data').gte('data', hoje)
  const fechados = new Set((fechadosData ?? []).map((f) => `${f.estudio_id}|${f.data}`))

  for (const serie of series) {
    const { data: ultimaData, error: erroUltima } = await admin
      .from('agenda_eventos')
      .select('data')
      .eq('serie_id', serie.id)
      .order('data', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (erroUltima) return Response.json({ error: erroUltima.message }, { status: 500 })
    if (!ultimaData) {
      // Já não resta nenhuma ocorrência (foram todas apagadas): a série
      // acabou — desliga-se, em vez de ficar ativa sem nada para mostrar.
      await admin.from('agenda_series').update({ ativa: false }).eq('id', serie.id)
      continue
    }

    // Só datas depois do que já foi gerado antes (gerada_ate): o que
    // alguém apagou no fim da série não volta a nascer.
    const novasDatas = datasNovasDaSerie(ultimaData.data, serie.repeticao, hoje, serie.gerada_ate).filter(
      (data) => !fechados.has(`${serie.estudio_id}|${data}`)
    )
    if (novasDatas.length === 0) continue

    // Num treino em simultâneo (dupla, trio) o modelo da série não tem
    // cliente: as pessoas vêm da última ocorrência que as tem.
    let clientes: (string | null)[] = [serie.cliente_id]
    if (!serie.cliente_id) {
      const { data: comClientes, error: erroClientes } = await admin
        .from('agenda_eventos')
        .select('cliente_id, data')
        .eq('serie_id', serie.id)
        .not('cliente_id', 'is', null)
        .order('data', { ascending: false })
        .limit(12)
      if (erroClientes) return Response.json({ error: erroClientes.message }, { status: 500 })
      clientes = participantesDaUltimaOcorrencia((comClientes ?? []) as { cliente_id: string; data: string }[])
    }

    const linhas = novasDatas.flatMap((data) => {
      const grupoId = clientes.length > 1 ? randomUUID() : null
      return clientes.map((clienteId) => ({
        estudio_id: serie.estudio_id,
        servico_id: serie.servico_id ?? 1,
        cliente_id: clienteId,
        // Um treino nasce sempre sem instrutor: atribui-o quem o dá.
        pt_id: instrutorHerdado(serie.tipo, serie.pt_id),
        tipo: serie.tipo,
        titulo: serie.titulo,
        data,
        hora_inicio: serie.hora_inicio,
        duracao_min: serie.duracao_min,
        serie_id: serie.id,
        grupo_id: grupoId,
        nota: serie.nota,
        criado_por: serie.criado_por,
      }))
    })
    const { error: erroInserir } = await admin.from('agenda_eventos').insert(linhas)
    if (erroInserir) return Response.json({ error: erroInserir.message }, { status: 500 })
    await admin.from('agenda_series').update({ gerada_ate: novasDatas[novasDatas.length - 1] }).eq('id', serie.id)
    totalGeradas += linhas.length
  }

  // Aulas de grupo: mantém abertas as das próximas semanas, a partir do
  // horário semanal de cada estúdio (idempotente).
  const { data: estudios } = await admin.from('estudios').select('id')
  let aulasGeradas = 0
  for (const e of estudios ?? []) aulasGeradas += await gerarAulas(admin, e.id as number, hoje)

  return Response.json({ ok: true, series: series.length, ocorrenciasGeradas: totalGeradas, aulasGeradas })
}
