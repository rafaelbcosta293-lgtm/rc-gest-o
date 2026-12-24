'use server'

import { lerQuemFez } from '@/lib/data/quemFez'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { calcularFechoCaixa, somarNumerario, somarSaidas } from '@/lib/data/fechoCaixa'
import { fmt } from '@/lib/data/presencas'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { diaPorFechar } from '@/lib/data/diaPorFechar'

const REGRA_DIFERENCA_FECHO = 'fecho_caixa_diferenca'

// O saldo anterior nunca é introduzido à mão — é sempre o valor
// contado no fecho mais recente antes de hoje (normalmente ontem;
// se um dia ficar sem fecho, usa o último que existir, para a
// contagem nunca perder o fio).
async function obterSaldoAnterior(
  supabase: Awaited<ReturnType<typeof createClient>>,
  estudioId: number,
  hoje: string
): Promise<number> {
  const { data } = await supabase
    .from('fechos_caixa')
    .select('valor_contado')
    .eq('estudio_id', estudioId)
    .lt('data', hoje)
    .order('data', { ascending: false })
    .limit(1)
    .maybeSingle()
  return data ? Number(data.valor_contado) : 0
}

// O dia a que um registo do fecho pertence: hoje ou, se ficou um dia por
// fechar (ver lib/data/diaPorFechar.ts), esse dia — e só enquanto não
// houver o fecho de hoje. Qualquer outro dia é recusado.
async function diaDoRegisto(
  supabase: Awaited<ReturnType<typeof createClient>>,
  estudioId: number,
  formData: FormData
): Promise<{ dia: string; atrasado: boolean } | { erro: string }> {
  const hoje = hojeEmLisboa()
  const pedido = String(formData.get('data') ?? '') || hoje
  if (pedido === hoje) return { dia: hoje, atrasado: false }
  const falta = await diaPorFechar(supabase, estudioId, hoje)
  if (!falta || falta.dia !== pedido) return { erro: 'Esse dia já não está por fechar. Atualize a página.' }
  if (falta.fechoDeHoje) return { erro: 'Reabra primeiro o fecho de hoje para fazer o fecho em falta.' }
  return { dia: pedido, atrasado: true }
}

export async function registarFechoCaixa(formData: FormData) {
  const estudioSlug = formData.get('estudio_slug') as string
  const estudioId = Number(formData.get('estudio_id'))
  const valorContado = Number(formData.get('valor_contado'))
  const nota = (formData.get('nota') as string)?.trim() || null
  const supabase = await createClient()
  const registo = await diaDoRegisto(supabase, estudioId, formData)
  if ('erro' in registo) redirect(`/painel/${estudioSlug}/fecho-caixa?error=${encodeURIComponent(registo.erro)}`)
  const { dia: hoje, atrasado } = registo
  if (!atrasado) {
    // O fecho de hoje só depois do dia em falta (corrigir o de hoje, já
    // feito, continua possível).
    const falta = await diaPorFechar(supabase, estudioId, hoje)
    if (falta && !falta.fechoDeHoje) {
      redirect(`/painel/${estudioSlug}/fecho-caixa?error=${encodeURIComponent(`Faça primeiro o fecho de ${fmt(falta.dia)}, que ficou por fazer.`)}`)
    }
  }

  if (!Number.isFinite(valorContado)) {
    redirect(
      `/painel/${estudioSlug}/fecho-caixa?error=${encodeURIComponent('Indica o valor contado em caixa.')}`
    )
  }

  const { data: userData } = await supabase.auth.getUser()

  const [
    { data: estudio, error: erroEstudio },
    { data: clientes, error: erroClientes },
  ] = await Promise.all([
    supabase.from('estudios').select('nome').eq('id', estudioId).single(),
    supabase.from('clientes').select('id').eq('estudio_id', estudioId),
  ])

  if (erroEstudio || erroClientes) {
    redirect(
      `/painel/${estudioSlug}/fecho-caixa?error=${encodeURIComponent((erroEstudio ?? erroClientes)!.message)}`
    )
  }

  const idsClientes = (clientes ?? []).map((c) => c.id)

  const [
    { data: pagamentosHoje, error: erroPagamentos },
    { data: saidasHoje, error: erroSaidas },
    { data: outrosHoje, error: erroOutros },
    { data: vendasHoje, error: erroVendas },
  ] = await Promise.all([
    idsClientes.length
      ? supabase
          .from('pagamentos_ativos')
          .select('valor, metodo')
          .in('cliente_id', idsClientes)
          .eq('data_pagamento', hoje)
      : Promise.resolve({ data: [], error: null }),
    supabase.from('saidas_caixa_ativas').select('valor').eq('estudio_id', estudioId).eq('data', hoje),
    supabase.from('outros_caixa_ativos').select('tipo, valor').eq('estudio_id', estudioId).eq('data', hoje),
    // Vendas de produtos (bar, merchandising…) do dia.
    supabase
      .from('receitas_outras')
      .select('valor, metodo')
      .eq('estudio_id', estudioId)
      .eq('origem', 'venda')
      .eq('data', hoje)
      .is('anulado_em', null),
  ])

  if (erroPagamentos || erroSaidas || erroOutros || erroVendas) {
    redirect(
      `/painel/${estudioSlug}/fecho-caixa?error=${encodeURIComponent((erroPagamentos ?? erroSaidas ?? erroOutros ?? erroVendas)!.message)}`
    )
  }

  const valorNumerarioDia = somarNumerario(
    [...(pagamentosHoje ?? []), ...(vendasHoje ?? [])].map((p) => ({ valor: Number(p.valor), metodo: p.metodo }))
  )
  const saidasCaixaDia = somarSaidas((saidasHoje ?? []).map((s) => ({ valor: Number(s.valor) })))
  const outrosEntradaDia = somarSaidas(
    (outrosHoje ?? []).filter((o) => o.tipo === 'Entrada').map((o) => ({ valor: Number(o.valor) }))
  )
  const outrosSaidaDia = somarSaidas(
    (outrosHoje ?? []).filter((o) => o.tipo === 'Saída').map((o) => ({ valor: Number(o.valor) }))
  )
  const saldoAnterior = await obterSaldoAnterior(supabase, estudioId, hoje)
  const { diferenca } = calcularFechoCaixa({
    saldoAnterior,
    valorNumerarioDia,
    saidasCaixaDia,
    outrosEntradaDia,
    outrosSaidaDia,
    valorContado,
  })

  const { error } = await supabase.from('fechos_caixa').upsert(
    {
      estudio_id: estudioId,
      data: hoje,
      valor_numerario_dia: valorNumerarioDia,
      saldo_anterior: saldoAnterior,
      saidas_caixa_dia: saidasCaixaDia,
      outros_entrada_dia: outrosEntradaDia,
      outros_saida_dia: outrosSaidaDia,
      valor_contado: valorContado,
      nota,
      registado_por: userData.user?.id ?? null,
      // Quem fez o fecho (a pessoa, não a conta do estúdio).
      quem_fez: await lerQuemFez(formData),
      atualizado_em: new Date().toISOString(),
    },
    { onConflict: 'estudio_id,data' }
  )

  if (error) {
    redirect(`/painel/${estudioSlug}/fecho-caixa?error=${encodeURIComponent(error.message)}`)
  }

  await avisarGestaoSeDiferente(supabase, estudioId, estudio?.nome ?? estudioSlug, hoje, diferenca)
  if (atrasado) {
    const quem = await lerQuemFez(formData)
    const { data: pessoa } = quem ? await supabase.from('perfis').select('nome').eq('id', quem).maybeSingle() : { data: null }
    await supabase.from('alerts').insert({
      estudio_id: estudioId,
      regra_chave: 'fecho_caixa_atrasado',
      severidade: 'Info' as const,
      titulo: `Fecho de caixa (${estudio?.nome ?? estudioSlug}) de ${fmt(hoje)} feito com atraso`,
      descricao: `Ficou por fazer no dia e foi feito a ${fmt(hojeEmLisboa())}${pessoa?.nome ? ` por ${pessoa.nome.trim()}` : ''}.`,
    })
  }

  revalidatePath(`/painel/${estudioSlug}/fecho-caixa`)
  revalidatePath(`/painel/${estudioSlug}/checklist`)
  redirect(`/painel/${estudioSlug}/fecho-caixa${atrasado ? '?atrasado=1' : ''}`)
}

// Reabrir o fecho de hoje (pedido do Rafael, 18 de dezembro de 2026: um
// fecho feito sem querer a meio da tarde). Apaga o fecho para se poder
// registar o que falta e fechar outra vez. Só o de hoje: à meia-noite
// (hora de Lisboa) o dia muda e o fecho de ontem já não se reabre. Fica
// sempre um aviso à gestão com quem reabriu (e o registo de auditoria).
export async function reabrirFechoCaixa(formData: FormData) {
  const estudioSlug = formData.get('estudio_slug') as string
  const estudioId = Number(formData.get('estudio_id'))
  const data = String(formData.get('data') ?? '')
  const hoje = hojeEmLisboa()
  const voltarCom = (erro: string): never =>
    redirect(`/painel/${estudioSlug}/fecho-caixa?error=${encodeURIComponent(erro)}`)

  if (data !== hoje) voltarCom('Só se pode reabrir o fecho de hoje, até à meia-noite.')

  const supabase = await createClient()
  const quemFez = await lerQuemFez(formData)
  const [{ data: estudio }, { data: pessoa }, { data: apagados, error }] = await Promise.all([
    supabase.from('estudios').select('nome').eq('id', estudioId).maybeSingle(),
    quemFez ? supabase.from('perfis').select('nome').eq('id', quemFez).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from('fechos_caixa').delete().eq('estudio_id', estudioId).eq('data', hoje).select('id'),
  ])
  if (error) voltarCom(error.message)
  if (!apagados?.length) voltarCom('O fecho de hoje já não existe — atualiza a página.')

  const estudioNome = estudio?.nome ?? estudioSlug
  // O alerta de diferença deste dia deixa de fazer sentido até ao novo fecho.
  await supabase
    .from('alerts')
    .update({ estado: 'Resolvido', resolvido_em: new Date().toISOString() })
    .eq('estudio_id', estudioId)
    .eq('regra_chave', REGRA_DIFERENCA_FECHO)
    .eq('titulo', `Fecho de caixa (${estudioNome}) de ${fmt(hoje)} com diferença`)
    .neq('estado', 'Resolvido')
  await supabase.from('alerts').insert({
    estudio_id: estudioId,
    regra_chave: 'fecho_caixa_reaberto',
    severidade: 'Info' as const,
    titulo: `Fecho de caixa (${estudioNome}) de ${fmt(hoje)} reaberto`,
    descricao: `Reaberto${pessoa?.nome ? ` por ${pessoa.nome.trim()}` : ''} para corrigir o dia. Falta voltar a fazer o fecho.`,
  })

  revalidatePath(`/painel/${estudioSlug}/fecho-caixa`)
  revalidatePath(`/painel/${estudioSlug}/checklist`)
  redirect(`/painel/${estudioSlug}/fecho-caixa?reaberto=1`)
}

// Nunca diz o valor da diferença (regra geral dos alertas: nunca
// valores em € na descrição) — só que há uma, para a gestão ir ver o
// fecho. Sem papel_destinatario definido, fica só visível à gestão
// (ver app/painel/[estudio]/alertas/page.tsx). Resolve sempre o
// alerta anterior deste mesmo dia primeiro, para uma correção ao
// valor contado não deixar duplicados nem alertas "fantasma" depois
// de a diferença ser corrigida para zero.
async function avisarGestaoSeDiferente(
  supabase: Awaited<ReturnType<typeof createClient>>,
  estudioId: number,
  estudioNome: string,
  hoje: string,
  diferenca: number
) {
  const titulo = `Fecho de caixa (${estudioNome}) de ${fmt(hoje)} com diferença`

  await supabase
    .from('alerts')
    .update({ estado: 'Resolvido', resolvido_em: new Date().toISOString() })
    .eq('estudio_id', estudioId)
    .eq('regra_chave', REGRA_DIFERENCA_FECHO)
    .eq('titulo', titulo)
    .neq('estado', 'Resolvido')

  if (diferenca === 0) return

  await supabase.from('alerts').insert({
    estudio_id: estudioId,
    regra_chave: REGRA_DIFERENCA_FECHO,
    severidade: 'Crítico' as const,
    titulo,
    descricao:
      'O valor contado na caixa não coincide com o valor esperado (saldo anterior + numerário recebido hoje). ' +
      'Confirma o fecho de caixa deste dia.',
  })
}

// Sangria ou compra pagas com o dinheiro da gaveta — qualquer
// PT/funcionário pode registar (mesma regra já decidida para o resto
// do fecho de caixa), sem gestão.
export async function registarSaidaCaixa(formData: FormData) {
  const estudioSlug = formData.get('estudio_slug') as string
  const estudioId = Number(formData.get('estudio_id'))
  const tipo = formData.get('tipo') as string
  const valor = Number(formData.get('valor'))
  const descricao = (formData.get('descricao') as string)?.trim() || null
  const supabase = await createClient()
  const registo = await diaDoRegisto(supabase, estudioId, formData)
  if ('erro' in registo) redirect(`/painel/${estudioSlug}/fecho-caixa?error=${encodeURIComponent(registo.erro)}`)
  const hoje = registo.dia
  const voltar = `/painel/${estudioSlug}/fecho-caixa${registo.atrasado ? `?dia=${hoje}` : ''}`

  if (!Number.isFinite(valor) || valor <= 0) {
    redirect(`/painel/${estudioSlug}/fecho-caixa?error=${encodeURIComponent('Indica o valor da saída.')}`)
  }

  const { data: userData } = await supabase.auth.getUser()

  const { error } = await supabase.from('saidas_caixa').insert({
    estudio_id: estudioId,
    data: hoje,
    tipo,
    valor,
    descricao,
    registado_por: userData.user?.id ?? null,
  })

  if (error) {
    redirect(`/painel/${estudioSlug}/fecho-caixa?error=${encodeURIComponent(error.message)}`)
  }

  revalidatePath(`/painel/${estudioSlug}/fecho-caixa`)
  redirect(voltar)
}

// "Outros" — qualquer entrada ou saída de caixa que não é pagamento de
// cliente nem sangria/compra (ex.: um documento à parte). Qualquer
// PT/funcionário pode registar, tal como as saídas normais.
export async function registarOutroCaixa(formData: FormData) {
  const estudioSlug = formData.get('estudio_slug') as string
  const estudioId = Number(formData.get('estudio_id'))
  const tipo = formData.get('tipo') as string
  const valor = Number(formData.get('valor'))
  const documento = (formData.get('documento') as string)?.trim() || null
  const descricao = (formData.get('descricao') as string)?.trim() || null
  const supabase = await createClient()
  const registo = await diaDoRegisto(supabase, estudioId, formData)
  if ('erro' in registo) redirect(`/painel/${estudioSlug}/fecho-caixa?error=${encodeURIComponent(registo.erro)}`)
  const hoje = registo.dia
  const voltar = `/painel/${estudioSlug}/fecho-caixa${registo.atrasado ? `?dia=${hoje}` : ''}`

  if (!Number.isFinite(valor) || valor <= 0) {
    redirect(`/painel/${estudioSlug}/fecho-caixa?error=${encodeURIComponent('Indica o valor.')}`)
  }

  const { data: userData } = await supabase.auth.getUser()

  const { error } = await supabase.from('outros_caixa').insert({
    estudio_id: estudioId,
    data: hoje,
    tipo,
    documento,
    descricao,
    valor,
    registado_por: userData.user?.id ?? null,
  })

  if (error) {
    redirect(`/painel/${estudioSlug}/fecho-caixa?error=${encodeURIComponent(error.message)}`)
  }

  revalidatePath(`/painel/${estudioSlug}/fecho-caixa`)
  redirect(voltar)
}

// Nunca apaga a sério — fica a linha, marcada como anulada (quem,
// quando, porquê). Só a gestão consegue (RLS "anular_outros_caixa",
// e_gestao()).
export async function anularOutroCaixa(formData: FormData) {
  const estudioSlug = formData.get('estudio_slug') as string
  const id = formData.get('id') as string
  const motivo = (formData.get('motivo') as string)?.trim() || null
  const supabase = await createClient()
  const { data: userData } = await supabase.auth.getUser()

  const { error } = await supabase
    .from('outros_caixa')
    .update({
      anulado_em: new Date().toISOString(),
      anulado_por: userData.user?.id ?? null,
      motivo_anulacao: motivo,
    })
    .eq('id', id)

  if (error) {
    redirect(`/painel/${estudioSlug}/fecho-caixa?error=${encodeURIComponent(error.message)}`)
  }

  revalidatePath(`/painel/${estudioSlug}/fecho-caixa`)
  redirect(`/painel/${estudioSlug}/fecho-caixa`)
}

// Nunca apaga a sério — fica a linha, marcada como anulada (quem,
// quando, porquê), tal como a anulação de pagamentos. Só a gestão
// consegue (RLS "anular_saidas_caixa", e_gestao()).
export async function anularSaidaCaixa(formData: FormData) {
  const estudioSlug = formData.get('estudio_slug') as string
  const id = formData.get('id') as string
  const motivo = (formData.get('motivo') as string)?.trim() || null
  const supabase = await createClient()
  const { data: userData } = await supabase.auth.getUser()

  const { error } = await supabase
    .from('saidas_caixa')
    .update({
      anulado_em: new Date().toISOString(),
      anulado_por: userData.user?.id ?? null,
      motivo_anulacao: motivo,
    })
    .eq('id', id)

  if (error) {
    redirect(`/painel/${estudioSlug}/fecho-caixa?error=${encodeURIComponent(error.message)}`)
  }

  revalidatePath(`/painel/${estudioSlug}/fecho-caixa`)
  redirect(`/painel/${estudioSlug}/fecho-caixa`)
}
