// Vouchers de oferta: vendem-se a quem normalmente não é cliente (fica o
// nome de quem compra e, se se souber, de quem o vai receber) e só ficam
// ligados a um cliente quando alguém os vem usar.
//
// O dinheiro conta no dia da venda (como "outra receita", categoria
// Voucher). Ao usar, o cliente fica com um pagamento do plano a 0 €.

export type Voucher = {
  id: string
  codigo: string
  estudio_id: number
  plano_id: string
  valor: number
  metodo: string
  data_venda: string
  comprador_nome: string
  comprador_telefone: string | null
  beneficiario_nome: string | null
  // Data-limite combinada para o usar (opcional; só avisa, não bloqueia).
  usar_ate: string | null
  nota: string | null
  usado_em: string | null
  usado_cliente_id: string | null
  pagamento_id: string | null
  anulado_em: string | null
  motivo_anulacao: string | null
}

export type EstadoVoucher = 'por_usar' | 'expirado' | 'usado' | 'anulado'

type ParaEstado = Pick<Voucher, 'usado_em' | 'anulado_em' | 'usar_ate'>

// "Expirado" é um voucher por usar cuja data-limite já passou: continua
// a poder ser usado (a decisão é do estúdio), mas fica assinalado.
export function estadoDoVoucher(v: ParaEstado, hoje: string): EstadoVoucher {
  if (v.anulado_em) return 'anulado'
  if (v.usado_em) return 'usado'
  if (v.usar_ate && v.usar_ate < hoje) return 'expirado'
  return 'por_usar'
}

export const ROTULO_ESTADO_VOUCHER: Record<EstadoVoucher, string> = {
  por_usar: 'Por usar',
  expirado: 'Por usar · prazo passou',
  usado: 'Usado',
  anulado: 'Anulado',
}

// Ainda pode ser gasto por um cliente.
export const voucherDisponivel = (v: ParaEstado) => !v.anulado_em && !v.usado_em

// "V26-0001 · Mensalidade 2x · de Ana para Rui" — para listas de escolha.
export function rotuloVoucher(v: Pick<Voucher, 'codigo' | 'comprador_nome' | 'beneficiario_nome'>, plano: string | null) {
  const pessoas = v.beneficiario_nome ? `de ${v.comprador_nome} para ${v.beneficiario_nome}` : `comprado por ${v.comprador_nome}`
  return [v.codigo, plano, pessoas].filter(Boolean).join(' · ')
}

export type ResumoVouchers = {
  // Vendidos no período (sem os anulados).
  vendidos: number
  valorVendido: number
  // Dos vendidos no período, quantos já foram usados.
  usadosDoPeriodo: number
  anulados: number
  // Por usar, de qualquer altura: é o que o estúdio ainda "deve" em treino.
  porUsar: number
  valorPorUsar: number
  // Desses, com a data-limite já passada.
  expirados: number
  porPlano: { plano: string; vendidos: number; valor: number; usados: number }[]
}

type ParaResumo = ParaEstado & Pick<Voucher, 'valor' | 'data_venda'> & { plano: string | null }

// "vouchers" são todos os que interessam (do período e os por usar de
// antes); o período só decide o que conta como "vendido".
export function resumoVouchers(vouchers: ParaResumo[], inicio: string, fimExclusivo: string, hoje: string): ResumoVouchers {
  const r: ResumoVouchers = {
    vendidos: 0,
    valorVendido: 0,
    usadosDoPeriodo: 0,
    anulados: 0,
    porUsar: 0,
    valorPorUsar: 0,
    expirados: 0,
    porPlano: [],
  }
  const planos = new Map<string, { plano: string; vendidos: number; valor: number; usados: number }>()
  for (const v of vouchers) {
    const estado = estadoDoVoucher(v, hoje)
    const noPeriodo = v.data_venda >= inicio && v.data_venda < fimExclusivo
    if (estado === 'por_usar' || estado === 'expirado') {
      r.porUsar++
      r.valorPorUsar += Number(v.valor)
      if (estado === 'expirado') r.expirados++
    }
    if (!noPeriodo) continue
    if (estado === 'anulado') {
      r.anulados++
      continue
    }
    r.vendidos++
    r.valorVendido += Number(v.valor)
    if (estado === 'usado') r.usadosDoPeriodo++
    const nome = v.plano ?? 'Sem plano'
    const p = planos.get(nome) ?? { plano: nome, vendidos: 0, valor: 0, usados: 0 }
    p.vendidos++
    p.valor += Number(v.valor)
    if (estado === 'usado') p.usados++
    planos.set(nome, p)
  }
  const arred = (n: number) => Math.round(n * 100) / 100
  r.valorVendido = arred(r.valorVendido)
  r.valorPorUsar = arred(r.valorPorUsar)
  r.porPlano = [...planos.values()]
    .map((p) => ({ ...p, valor: arred(p.valor) }))
    .sort((a, b) => b.vendidos - a.vendidos || a.plano.localeCompare(b.plano, 'pt'))
  return r
}
