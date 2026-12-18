import { instanteLisboa } from './tempo'

// Pedidos que chegam da app do cliente. A app só PEDE; quem decide é a
// gestão, com as regras daqui.

export type PedidoApp = {
  id: string
  conta_id: string
  tipo: 'inscrever_aula' | 'cancelar_aula' | 'desmarcar_treino' | 'lista_espera' | 'sair_lista_espera' | 'responder_aviso' | 'interesse_servico' | 'voucher' | 'checkin'
    | 'marcar_nutricao' | 'desmarcar_nutricao' | 'confirmar_nutricao'
  alvo: string
  nota: string | null
  criado_em: string
}

export type RespostaPedido = { id: string; estado: 'em_analise' | 'aceite' | 'recusado'; resposta: string }

export const RESPOSTAS = {
  inscrito: 'Inscrição confirmada.',
  cancelado: 'Inscrição cancelada.',
  emAnalise: 'Pedido enviado à equipa. A resposta aparece aqui.',
  desmarcado: 'O treino foi desmarcado.',
  semConta: 'A sua conta não tem acesso. Fale com a equipa do estúdio.',
  foraDeTempo: 'O pedido não foi tratado a tempo. Fale com a equipa do estúdio.',
  saiuDaEspera: 'Saiu da lista de espera.',
  mantem: 'Obrigado! Fica com o novo horário.',
  cancelouAviso: 'A sua reserva foi cancelada.',
  interesse: 'Pedido enviado. A equipa vai contactá-lo.',
  voucher: 'Pedido recebido. A equipa vai falar consigo para combinar o valor e o pagamento.',
  voucherInvalido: 'Pedido de voucher incompleto. Tente de novo.',
} as const

// Pedido de voucher de oferta feito na app: o que o cliente quer oferecer,
// a quem, a mensagem para o cartão e como prefere pagar. Vem na nota do
// pedido, em JSON curto ({"s","p","m","pg"}), para caber nos 300 carateres.
export type PedidoVoucher = { servico: string; para: string; mensagem: string | null; pagamento: 'No estúdio' | 'MB Way' }

export function lerPedidoVoucher(nota: string | null): PedidoVoucher | null {
  if (!nota) return null
  let bruto: unknown
  try {
    bruto = JSON.parse(nota)
  } catch {
    return null
  }
  if (!bruto || typeof bruto !== 'object') return null
  const o = bruto as Record<string, unknown>
  const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')
  const servico = texto(o.s, 40)
  const para = texto(o.p, 60)
  const mensagem = texto(o.m, 150)
  if (!servico || !para) return null
  return { servico, para, mensagem: mensagem || null, pagamento: o.pg === 'MB Way' ? 'MB Way' : 'No estúdio' }
}

// "Pilates para Rui (paga por MB Way) — “Parabéns!”" — para a faixa da equipa.
export function resumoPedidoVoucher(v: PedidoVoucher): string {
  const servico = v.servico === 'Sugestão da equipa' ? 'um voucher (a equipa sugere o serviço)' : v.servico
  return `${servico} a ${v.para} · paga ${v.pagamento === 'MB Way' ? 'por MB Way' : 'no estúdio'}`
}

// A resposta que chega à app quando a equipa regista a venda.
export function respostaVoucherPronto(codigo: string, para: string | null): string {
  return `O voucher ${codigo}${para ? ` para ${para}` : ''} está pronto. Pode levantá-lo no estúdio.`
}

// Presença registada pela app (QR do tablet). O resultado vem de
// registar_checkin_app, com as mesmas regras do teclado do tablet.
export function respostaCheckinApp(dados: unknown): { estado: 'aceite' | 'recusado'; resposta: string } | null {
  const d = (dados ?? {}) as { estado?: unknown; tipo?: unknown; hora?: unknown; repetido?: unknown }
  const sessao = d.tipo === 'aula' ? 'na aula' : 'no treino'
  const hora = typeof d.hora === 'string' ? ` das ${d.hora}` : ''
  switch (d.estado) {
    case 'ok':
      return d.repetido === true
        ? { estado: 'aceite', resposta: `A sua presença ${sessao}${hora} já estava registada.` }
        : { estado: 'aceite', resposta: `Presença registada ${sessao}${hora}. Bom treino!` }
    case 'sem_mensalidade':
      return { estado: 'recusado', resposta: 'Presença não registada: mensalidade por regularizar. Fale com o seu instrutor.' }
    case 'recusado':
      return { estado: 'recusado', resposta: 'Não encontrámos um treino ou aula seu agora. A presença regista-se a partir de 30 minutos antes.' }
    case 'codigo_invalido':
      return { estado: 'recusado', resposta: 'O código já mudou. Leia outra vez o código do tablet.' }
    case 'atrasado':
      return { estado: 'recusado', resposta: 'O registo demorou demasiado. Leia outra vez o código do tablet.' }
    default:
      return null
  }
}

export const naListaDeEspera = (posicao: number) =>
  `Está na lista de espera (n.º ${posicao}). Se vagar um lugar, fica com ele e recebe um aviso.`

export type EventoParaDesmarcar = {
  id: string
  cliente_id: string | null
  tipo: string
  estado: string
  data: string
  hora_inicio: string
}

// Pedido de desmarcação de um treino: só se for do próprio cliente,
// ainda agendado e no futuro. A desmarcação em si é feita pela equipa
// (na Agenda), que decide se conta ou não como realizado.
export function avaliarDesmarcacao(evento: EventoParaDesmarcar | null, clienteId: string, agora: Date): string | null {
  if (!evento || evento.cliente_id !== clienteId || !['Treino', 'Avaliação'].includes(evento.tipo)) return 'Treino não encontrado.'
  if (evento.estado === 'Cancelado') return 'Este treino já está desmarcado.'
  if (evento.estado !== 'Agendado') return 'Este treino já não pode ser desmarcado.'
  if (instanteLisboa(evento.data, evento.hora_inicio) <= agora) return 'Este treino já começou. Fale com a equipa do estúdio.'
  return null
}

// Pedido de desmarcação ainda em análise: fecha-se sozinho quando a
// equipa desmarca o treino na Agenda, ou quando o treino já passou.
export function fecharDesmarcacao(evento: EventoParaDesmarcar | null, agora: Date): RespostaPedido['estado'] | null {
  if (!evento || evento.estado === 'Cancelado') return 'aceite'
  if (instanteLisboa(evento.data, evento.hora_inicio) <= agora) return 'recusado'
  return null
}

// Erro levantado pelas funções da base de dados (raise exception) — a
// mensagem é para o cliente. Outros erros (rede, etc.) ficam para a
// próxima volta.
export function erroDeRegra(error: { code?: string; message: string } | null): string | null {
  if (!error) return null
  return error.code === 'P0001' ? error.message : null
}
