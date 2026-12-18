import { HORAS_DESMARCAR_CONSULTA } from '@/lib/data/nutricao'
import { instanteLisboa } from './tempo'

// Consultas de nutrição na app do cliente: o que se copia para lá e as
// regras dos pedidos de desmarcar e de confirmar. Funções puras.

export type ConsultaGestaoApp = {
  id: string
  cliente_id: string
  estudio_id: number
  data: string
  hora_inicio: string
  duracao_min: number
  modo: string
  primeira: boolean
  estado: string
  confirmacao: string | null
  ajustada_em: string | null
}

export type ConsultaApp = {
  id: string
  data: string
  hora_inicio: string
  duracao_min: number
  modo: 'presencial' | 'online'
  estudio_nome: string | null
  primeira: boolean
  estado: string
  confirmacao: string | null
  ajustada: boolean
}

// Só as marcadas e as já feitas; uma consulta cancelada sai da app.
export function montarConsultasApp(consultas: ConsultaGestaoApp[], nomesEstudios: Map<number, string>): ConsultaApp[] {
  return consultas
    .filter((c) => c.estado === 'Marcada' || c.estado === 'Concluída')
    .map((c) => ({
      id: c.id,
      data: c.data,
      hora_inicio: c.hora_inicio.slice(0, 5),
      duracao_min: c.duracao_min,
      modo: c.modo === 'online' ? ('online' as const) : ('presencial' as const),
      estudio_nome: nomesEstudios.get(c.estudio_id) ?? null,
      primeira: c.primeira,
      estado: c.estado,
      confirmacao: c.confirmacao,
      ajustada: !!c.ajustada_em,
    }))
    .sort((a, b) => (a.data + a.hora_inicio).localeCompare(b.data + b.hora_inicio) || a.id.localeCompare(b.id))
}

export const RESPOSTAS_NUTRICAO = {
  invalido: 'Pedido de marcação incompleto. Tente de novo.',
  desmarcada: 'A consulta foi desmarcada.',
  vem: 'Obrigado! A consulta fica confirmada.',
  naoVem: 'A consulta foi desmarcada. Pode marcar outra na página da Nutrição.',
} as const

type ConsultaParaPedido = { cliente_id: string; estado: string; data: string; hora_inicio: string }

// Desmarcar pela app: só a própria consulta, ainda marcada, e até 24 horas
// antes. Depois disso, fala com o estúdio.
export function avaliarDesmarcarConsulta(c: ConsultaParaPedido | null, clienteId: string, agora: Date): string | null {
  if (!c || c.cliente_id !== clienteId) return 'Consulta não encontrada.'
  if (c.estado !== 'Marcada') return 'Esta consulta já não está marcada.'
  const inicio = instanteLisboa(c.data, c.hora_inicio)
  if (inicio <= agora) return 'Esta consulta já começou. Fale com o estúdio.'
  if (inicio.getTime() - agora.getTime() < HORAS_DESMARCAR_CONSULTA * 3600_000)
    return `Faltam menos de ${HORAS_DESMARCAR_CONSULTA} horas. Para desmarcar, fale com o estúdio.`
  return null
}

// Confirmar na véspera ("vem" ou "não vem"): a própria consulta, marcada e
// ainda por começar. "Não vem" desmarca, mesmo a menos de 24 horas.
export function avaliarConfirmarConsulta(c: ConsultaParaPedido | null, clienteId: string, agora: Date): string | null {
  if (!c || c.cliente_id !== clienteId) return 'Consulta não encontrada.'
  if (c.estado !== 'Marcada') return 'Esta consulta já não está marcada.'
  if (instanteLisboa(c.data, c.hora_inicio) <= agora) return 'Esta consulta já começou.'
  return null
}
