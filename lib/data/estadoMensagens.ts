import type { SupabaseClient } from '@supabase/supabase-js'
import type { Estudio, EstadoSmsGateway } from '@/lib/supabase/database.types'
import {
  carregarPendentesLembrete,
  dataDeAmanhaEmLisboa,
  proximoDiaAlvoLembrete,
  type PendenteLembrete,
} from '@/lib/data/lembretesSms'
import { normalizarTelefoneSms } from '@/lib/sms/gateway'
import { dataDeHojeEmLisboa } from '@/lib/data/aniversariosSms'

// Uma mensagem que não saiu, com o motivo, para a equipa do estúdio tratar.
export type MensagemNaoEnviada = {
  id: string
  tipo: 'lembrete' | 'parabens'
  nome: string
  oQue: string
  data: string
  hora: string
  motivo: 'sem_numero' | 'nao_saiu'
  clienteId: string | null
}

export type EstadoMensagens = {
  estado: EstadoSmsGateway
  // O que precisa de alguém: sem número válido (nunca vai sair) e, depois
  // da passagem das 10:00, as que tinham número mas não saíram.
  naoEnviadas: MensagemNaoEnviada[]
  // Ainda à espera da passagem das 10:00 (não é problema).
  aEsperar: number
  // Parabéns de hoje ainda à espera do envio da manhã.
  parabensAEsperar: number
  // Só a gestão as lê (regras da base de dados); para a equipa vem vazio.
  falhas: { ocorrido_em: string; origem: string; mensagem: string }[]
}

// A primeira passagem do dia é às 10:00 UTC (vercel.json: 10:00 em Lisboa
// no inverno, 11:00 no verão), com 10 minutos de margem; ao domingo não há
// envios. Antes disso, um lembrete por enviar está só à espera.
export function primeiraPassagemJaFoi(agora: Date = new Date()): boolean {
  const partes = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', weekday: 'short' }).formatToParts(agora)
  const dia = partes.find((p) => p.type === 'weekday')?.value
  return dia === 'Sun' || agora.getUTCHours() * 60 + agora.getUTCMinutes() >= 10 * 60 + 10
}

export function separarNaoEnviadas(pendentes: PendenteLembrete[], jaPassou: boolean) {
  const naoEnviadas: MensagemNaoEnviada[] = []
  let aEsperar = 0
  for (const p of pendentes) {
    const semNumero = !normalizarTelefoneSms(p.destino.telefone)
    if (!semNumero && !jaPassou) {
      aEsperar++
      continue
    }
    naoEnviadas.push({
      id: `${p.origem}-${p.id}`,
      tipo: 'lembrete',
      nome: p.destino.nome,
      oQue: p.oQue?.nome ?? 'treino',
      data: p.data,
      hora: p.hora_inicio.slice(0, 5),
      motivo: semNumero ? 'sem_numero' : 'nao_saiu',
      clienteId: p.destino.clienteId ?? null,
    })
  }
  return { naoEnviadas, aEsperar }
}

// Os parabéns saem uma vez por dia, às 9:10 (hora de Portugal no inverno,
// 10:10 no verão; ver vercel.json). Dá-se uma margem de 10 minutos.
// Só conta no mesmo dia: entre a meia-noite de Lisboa e a de UTC (verão),
// "hoje" em Lisboa já é o dia seguinte e o envio ainda não aconteceu.
export function parabensJaSairam(agora: Date = new Date()): boolean {
  return agora.toISOString().slice(0, 10) === dataDeHojeEmLisboa(agora) && agora.getUTCHours() * 60 + agora.getUTCMinutes() >= 9 * 60 + 20
}

type Aniversariante = { id: string; nome: string; telefone: string | null }

// Os mesmos critérios do envio (lib/data/aniversariosSms.ts): quem faz
// anos hoje e ainda não tem o envio deste ano registado.
export function separarParabens(aniversariantes: Aniversariante[], jaEnviados: Set<string>, hoje: string, jaSairam: boolean) {
  const naoEnviadas: MensagemNaoEnviada[] = []
  let aEsperar = 0
  for (const c of aniversariantes) {
    if (jaEnviados.has(c.id)) continue
    const semNumero = !normalizarTelefoneSms(c.telefone)
    if (!semNumero && !jaSairam) {
      aEsperar++
      continue
    }
    naoEnviadas.push({
      id: `parabens-${c.id}`,
      tipo: 'parabens',
      nome: c.nome,
      oQue: 'parabéns de aniversário',
      data: hoje,
      hora: '',
      motivo: semNumero ? 'sem_numero' : 'nao_saiu',
      clienteId: c.id,
    })
  }
  return { naoEnviadas, aEsperar }
}

async function carregarParabens(supabase: SupabaseClient, estudioId: number) {
  const hoje = dataDeHojeEmLisboa()
  // Corre em cada página do estúdio (número do menu): primeiro só o id e a
  // data, e o nome e o telefone apenas de quem faz anos hoje.
  const { data, error } = await supabase
    .from('clientes')
    .select('id, nascimento')
    .eq('estudio_id', estudioId)
    .eq('teste', false)
    .not('nascimento', 'is', null)
  if (error) throw new Error(error.message)
  const ids = ((data ?? []) as { id: string; nascimento: string }[]).filter((c) => c.nascimento.slice(5, 10) === hoje.slice(5, 10)).map((c) => c.id)
  if (ids.length === 0) return { naoEnviadas: [], aEsperar: 0 }
  const { data: dados, error: erroDados } = await supabase.from('clientes').select('id, nome, telefone').in('id', ids)
  if (erroDados) throw new Error(erroDados.message)
  const aniversariantes = (dados ?? []) as Aniversariante[]
  const { data: envios, error: erroEnvios } = await supabase
    .from('envios_aniversario')
    .select('cliente_id')
    .eq('ano', Number(hoje.slice(0, 4)))
    .in('cliente_id', aniversariantes.map((c) => c.id))
  if (erroEnvios) throw new Error(erroEnvios.message)
  return separarParabens(aniversariantes, new Set((envios ?? []).map((e) => e.cliente_id as string)), hoje, parabensJaSairam())
}

// Parabéns de hoje ainda por enviar (para a mensagem depois de Reenviar).
export async function contarParabensPorEnviar(supabase: SupabaseClient, estudioId: number): Promise<number> {
  const { naoEnviadas, aEsperar } = await carregarParabens(supabase, estudioId)
  return naoEnviadas.length + aEsperar
}

const diaAlvoDe = (slug: string) => proximoDiaAlvoLembrete(dataDeAmanhaEmLisboa(), slug)

// Para o número ao lado de "Mensagens" no menu do estúdio.
export async function contarMensagensNaoEnviadas(supabase: SupabaseClient, estudio: Pick<Estudio, 'id' | 'slug'>): Promise<number> {
  const [pendentes, parabens] = await Promise.all([
    carregarPendentesLembrete(supabase, estudio.id, diaAlvoDe(estudio.slug)),
    carregarParabens(supabase, estudio.id),
  ])
  return separarNaoEnviadas(pendentes, primeiraPassagemJaFoi()).naoEnviadas.length + parabens.naoEnviadas.length
}

// O estado das mensagens por SMS de um estúdio (lembretes e parabéns), para a página Mensagens
// (Alertas → Mensagens) e o resumo em Administração → Textos SMS.
export async function carregarEstadoMensagens(supabase: SupabaseClient, estudio: Pick<Estudio, 'id' | 'slug'>): Promise<EstadoMensagens> {
  const [{ data: estadoData, error }, pendentes, parabens, { data: falhasData }] = await Promise.all([
    supabase.from('estado_sms_gateway').select('*').eq('estudio_id', estudio.id).single(),
    carregarPendentesLembrete(supabase, estudio.id, diaAlvoDe(estudio.slug)),
    carregarParabens(supabase, estudio.id),
    supabase
      .from('sms_gateway_falhas')
      .select('ocorrido_em, origem, mensagem')
      .eq('estudio_id', estudio.id)
      .order('ocorrido_em', { ascending: false })
      .limit(5),
  ])
  if (error) throw new Error(error.message)
  const lembretes = separarNaoEnviadas(pendentes, primeiraPassagemJaFoi())
  return {
    estado: estadoData as EstadoSmsGateway,
    // Os parabéns de hoje primeiro, depois os lembretes do próximo dia.
    naoEnviadas: [...parabens.naoEnviadas, ...lembretes.naoEnviadas],
    aEsperar: lembretes.aEsperar,
    parabensAEsperar: parabens.aEsperar,
    falhas: (falhasData ?? []) as EstadoMensagens['falhas'],
  }
}
