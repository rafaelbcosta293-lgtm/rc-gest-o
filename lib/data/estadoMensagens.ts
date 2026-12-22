import type { SupabaseClient } from '@supabase/supabase-js'
import type { Estudio, EstadoSmsGateway } from '@/lib/supabase/database.types'
import {
  carregarPendentesLembrete,
  dataDeAmanhaEmLisboa,
  proximoDiaAlvoLembrete,
  type PendenteLembrete,
} from '@/lib/data/lembretesSms'
import { normalizarTelefoneSms } from '@/lib/sms/gateway'

// Uma mensagem que não saiu, com o motivo, para a equipa do estúdio tratar.
export type MensagemNaoEnviada = {
  id: string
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
  // Só a gestão as lê (regras da base de dados); para a equipa vem vazio.
  falhas: { ocorrido_em: string; origem: string; mensagem: string }[]
}

// A primeira passagem do dia é às 10:00 (Lisboa) e ao domingo não há
// envios. Antes disso, um lembrete por enviar está só à espera.
export function primeiraPassagemJaFoi(agora: Date = new Date()): boolean {
  const partes = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', weekday: 'short', hour: '2-digit', hourCycle: 'h23' }).formatToParts(agora)
  const hora = Number(partes.find((p) => p.type === 'hour')?.value ?? 0)
  const dia = partes.find((p) => p.type === 'weekday')?.value
  return dia === 'Sun' || hora >= 10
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

const diaAlvoDe = (slug: string) => proximoDiaAlvoLembrete(dataDeAmanhaEmLisboa(), slug)

// Para o número ao lado de "Mensagens" no menu do estúdio.
export async function contarMensagensNaoEnviadas(supabase: SupabaseClient, estudio: Pick<Estudio, 'id' | 'slug'>): Promise<number> {
  const pendentes = await carregarPendentesLembrete(supabase, estudio.id, diaAlvoDe(estudio.slug))
  return separarNaoEnviadas(pendentes, primeiraPassagemJaFoi()).naoEnviadas.length
}

// O estado dos lembretes por SMS de um estúdio, para a página Mensagens
// (Alertas → Mensagens) e o resumo em Administração → Textos SMS.
export async function carregarEstadoMensagens(supabase: SupabaseClient, estudio: Pick<Estudio, 'id' | 'slug'>): Promise<EstadoMensagens> {
  const [{ data: estadoData, error }, pendentes, { data: falhasData }] = await Promise.all([
    supabase.from('estado_sms_gateway').select('*').eq('estudio_id', estudio.id).single(),
    carregarPendentesLembrete(supabase, estudio.id, diaAlvoDe(estudio.slug)),
    supabase
      .from('sms_gateway_falhas')
      .select('ocorrido_em, origem, mensagem')
      .eq('estudio_id', estudio.id)
      .order('ocorrido_em', { ascending: false })
      .limit(5),
  ])
  if (error) throw new Error(error.message)
  return {
    estado: estadoData as EstadoSmsGateway,
    ...separarNaoEnviadas(pendentes, primeiraPassagemJaFoi()),
    falhas: (falhasData ?? []) as EstadoMensagens['falhas'],
  }
}
