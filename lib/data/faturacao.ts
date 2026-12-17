import type { SupabaseClient } from '@supabase/supabase-js'
import { todasAsLinhas } from '@/lib/supabase/todasAsLinhas'
import { completarComConfig, ehConsumidorFinal, normalizarNif, problemasParaEmitir, type EstadoPedidoFatura, type RascunhoFatura } from './faturas'
import { descricaoPagamento } from './fechoCaixa'

// Faturação (Coordenação e Administração): tudo o que entrou em cada
// dia, em cada estúdio — pagamentos de clientes e vendas (produtos e
// vouchers) — com o método, quem recebeu, se o dinheiro já foi
// confirmado (MB Way, TPA, transferência, numerário) e o estado da
// fatura. É daqui que se confirmam os recebimentos e se emitem as
// faturas, dia a dia ou no fim do mês.

// Os métodos como aparecem na Faturação. "TPA" é o terminal (registado
// na app como "Multibanco").
export const METODOS_FATURACAO = ['MB Way', 'TPA', 'Transferência', 'Numerário', 'Sem método'] as const
export type MetodoFaturacao = (typeof METODOS_FATURACAO)[number]

export function metodoFaturacao(metodo: string | null): MetodoFaturacao {
  if (metodo === 'MB Way') return 'MB Way'
  if (metodo === 'Multibanco') return 'TPA'
  if (metodo === 'Transferência') return 'Transferência'
  if (metodo === 'Numerário') return 'Numerário'
  return 'Sem método'
}

export type PedidoDaLinha = {
  id: string
  estado: EstadoPedidoFatura
  numero: string | null
  pdf: string | null
  consumidorFinal: boolean
  temNif: boolean
  // O que impede de emitir em lote (depois de completar com o artigo e o
  // método que a app já sabe). Vazio = pronta a emitir.
  problemas: string[]
  erro: string | null
}

export type LinhaFaturacao = {
  origem: 'pagamento' | 'venda'
  id: string
  estudioId: number
  data: string
  cliente: string
  descricao: string
  metodo: MetodoFaturacao
  valor: number
  recebidoPor: string | null
  confirmado: boolean
  pedido: PedidoDaLinha | null
}

export type FechoDoDia = { quem: string | null; hora: string }

export type DiaFaturacao = {
  data: string
  estudioId: number
  linhas: LinhaFaturacao[]
  fecho: FechoDoDia | null
}

// Pronta a emitir: confirmada, com pedido por emitir e sem nada a rever.
export function prontaAEmitir(l: LinhaFaturacao): boolean {
  return l.confirmado && !!l.pedido && (l.pedido.estado === 'pendente' || l.pedido.estado === 'erro') && l.pedido.problemas.length === 0
}

export function faltaFaturar(l: LinhaFaturacao): boolean {
  return !l.pedido || l.pedido.estado !== 'emitida'
}

type Um<T> = T | T[] | null
const um = <T,>(v: Um<T>): T | null => (Array.isArray(v) ? (v[0] ?? null) : v)
const arred = (n: number) => Math.round(n * 100) / 100

// Divide uma lista de ids em blocos — um filtro ".in()" com centenas de
// ids não cabe num pedido.
async function emBlocos<T>(ids: string[], pedir: (bloco: string[]) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const res: T[] = []
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await pedir(ids.slice(i, i + 100))
    if (error) throw new Error(error.message)
    res.push(...(data ?? []))
  }
  return res
}

type PagamentoRow = {
  id: string
  valor: number | string
  metodo: string | null
  data_pagamento: string
  inclui_inscricao: boolean
  inclui_seguro: boolean
  inclui_reativacao: boolean
  mensalidade: boolean
  nota: string | null
  plano: Um<{ nome: string }>
  cliente: Um<{ nome: string; estudio_id: number }>
  quem: Um<{ nome: string }>
  registou: Um<{ nome: string }>
}

type VendaRow = {
  id: string
  estudio_id: number
  data: string
  descricao: string | null
  categoria: string
  valor: number | string
  metodo: string | null
  cliente: Um<{ nome: string }>
  registou: Um<{ nome: string }>
}

type PedidoRow = {
  id: string
  pagamento_id: string | null
  receita_id: string | null
  estado: EstadoPedidoFatura
  zsgo_numero: string | null
  zsgo_pdf_url: string | null
  rascunho: RascunhoFatura | null
  ultimo_erro: string | null
  pedido_em: string
}

export async function carregarFaturacao(
  db: SupabaseClient,
  { de, ate, estudioIds, config }: { de: string; ate: string; estudioIds: number[]; config: Record<string, string | null> }
): Promise<DiaFaturacao[]> {
  if (estudioIds.length === 0) return []

  const [pagamentos, vendas, fechos] = await Promise.all([
    todasAsLinhas<PagamentoRow>((a, b) =>
      db
        .from('pagamentos')
        .select(
          'id, valor, metodo, data_pagamento, inclui_inscricao, inclui_seguro, inclui_reativacao, mensalidade, nota, plano:planos(nome), cliente:clientes!inner(nome, estudio_id), quem:perfis!pagamentos_quem_fez_fkey(nome), registou:perfis!pagamentos_registado_por_fkey(nome)'
        )
        .gte('data_pagamento', de)
        .lte('data_pagamento', ate)
        .is('anulado_em', null)
        // Um pagamento feito com um voucher não traz dinheiro: a fatura é a
        // da venda do voucher.
        .or('voucher.is.null,voucher.eq.false')
        .in('cliente.estudio_id', estudioIds)
        .order('id')
        .range(a, b)
    ),
    todasAsLinhas<VendaRow>((a, b) =>
      db
        .from('receitas_outras')
        .select('id, estudio_id, data, descricao, categoria, valor, metodo, cliente:clientes(nome), registou:perfis!receitas_outras_registado_por_fkey(nome)')
        .eq('origem', 'venda')
        .gte('data', de)
        .lte('data', ate)
        .is('anulado_em', null)
        .in('estudio_id', estudioIds)
        .order('id')
        .range(a, b)
    ),
    db
      .from('fechos_caixa')
      .select('estudio_id, data, criado_em, quem:perfis!fechos_caixa_quem_fez_fkey(nome), registou:perfis!fechos_caixa_registado_por_fkey(nome)')
      .gte('data', de)
      .lte('data', ate)
      .in('estudio_id', estudioIds),
  ])
  if (pagamentos.error) throw new Error(pagamentos.error.message)
  if (vendas.error) throw new Error(vendas.error.message)
  if (fechos.error) throw new Error(fechos.error.message)

  const idsPag = pagamentos.data.map((p) => p.id)
  const idsVen = vendas.data.map((v) => v.id)

  const [pedPag, pedVen, recPag, recVen, compradores] = await Promise.all([
    emBlocos<PedidoRow>(idsPag, (b) =>
      db.from('pedidos_fatura').select('id, pagamento_id, receita_id, estado, zsgo_numero, zsgo_pdf_url, rascunho, ultimo_erro, pedido_em').in('pagamento_id', b)
    ),
    emBlocos<PedidoRow>(idsVen, (b) =>
      db.from('pedidos_fatura').select('id, pagamento_id, receita_id, estado, zsgo_numero, zsgo_pdf_url, rascunho, ultimo_erro, pedido_em').in('receita_id', b)
    ),
    emBlocos<{ pagamento_id: string }>(idsPag, (b) => db.from('faturacao_recebimentos').select('pagamento_id').in('pagamento_id', b)),
    emBlocos<{ receita_id: string }>(idsVen, (b) => db.from('faturacao_recebimentos').select('receita_id').in('receita_id', b)),
    emBlocos<{ receita_id: string; comprador_nome: string | null }>(idsVen, (b) =>
      db.from('vouchers').select('receita_id, comprador_nome').in('receita_id', b)
    ),
  ])

  // O pedido que manda em cada linha: o mais recente que não foi
  // rejeitado (um rejeitado não impede um novo).
  const pedidoPor = new Map<string, PedidoRow>()
  for (const p of [...pedPag, ...pedVen].sort((a, b) => a.pedido_em.localeCompare(b.pedido_em))) {
    const chave = p.pagamento_id ?? p.receita_id
    if (!chave) continue
    const atual = pedidoPor.get(chave)
    if (atual && atual.estado !== 'rejeitada' && p.estado === 'rejeitada') continue
    pedidoPor.set(chave, p)
  }
  const confirmados = new Set<string>([...recPag.map((r) => r.pagamento_id), ...recVen.map((r) => r.receita_id)])
  const compradorDe = new Map(compradores.map((c) => [c.receita_id, c.comprador_nome]))

  const pedidoDaLinha = (id: string): PedidoDaLinha | null => {
    const p = pedidoPor.get(id)
    if (!p) return null
    const rascunho = p.rascunho ? completarComConfig(p.rascunho, config) : null
    return {
      id: p.id,
      estado: p.estado,
      numero: p.zsgo_numero,
      pdf: p.zsgo_pdf_url,
      consumidorFinal: rascunho ? ehConsumidorFinal(rascunho) : false,
      temNif: !!normalizarNif(rascunho?.cliente.nif),
      problemas: p.estado === 'pendente' || p.estado === 'erro' ? (rascunho ? problemasParaEmitir(rascunho) : ['O pedido não tem rascunho.']) : [],
      erro: p.estado === 'erro' ? p.ultimo_erro : null,
    }
  }

  const linhas: LinhaFaturacao[] = [
    ...pagamentos.data.map((p): LinhaFaturacao => {
      const cliente = um(p.cliente)
      return {
        origem: 'pagamento',
        id: p.id,
        estudioId: cliente?.estudio_id ?? 0,
        data: p.data_pagamento,
        cliente: cliente?.nome ?? '—',
        descricao:
          p.mensalidade === false && !p.inclui_seguro && !p.inclui_inscricao && !p.inclui_reativacao
            ? p.nota || 'Pagamento'
            : descricaoPagamento({ plano: um(p.plano), inclui_inscricao: p.inclui_inscricao, inclui_seguro: p.inclui_seguro, inclui_reativacao: p.inclui_reativacao, mensalidade: p.mensalidade }),
        metodo: metodoFaturacao(p.metodo),
        valor: arred(Number(p.valor)),
        recebidoPor: um(p.quem)?.nome ?? um(p.registou)?.nome ?? null,
        confirmado: confirmados.has(p.id),
        pedido: pedidoDaLinha(p.id),
      }
    }),
    ...vendas.data.map(
      (v): LinhaFaturacao => ({
        origem: 'venda',
        id: v.id,
        estudioId: v.estudio_id,
        data: v.data,
        cliente: um(v.cliente)?.nome ?? compradorDe.get(v.id) ?? 'Venda ao balcão',
        descricao: v.descricao ?? v.categoria,
        metodo: metodoFaturacao(v.metodo),
        valor: arred(Number(v.valor)),
        recebidoPor: um(v.registou)?.nome ?? null,
        confirmado: confirmados.has(v.id),
        pedido: pedidoDaLinha(v.id),
      })
    ),
  ]

  const fechoDe = new Map<string, FechoDoDia>()
  for (const f of (fechos.data ?? []) as unknown as {
    estudio_id: number
    data: string
    criado_em: string
    quem: Um<{ nome: string }>
    registou: Um<{ nome: string }>
  }[]) {
    const hora = new Date(f.criado_em).toLocaleTimeString('pt-PT', { timeZone: 'Europe/Lisbon', hour: '2-digit', minute: '2-digit' })
    fechoDe.set(`${f.data}|${f.estudio_id}`, { quem: um(f.quem)?.nome ?? um(f.registou)?.nome ?? null, hora })
  }

  const porDia = new Map<string, DiaFaturacao>()
  for (const l of linhas) {
    const chave = `${l.data}|${l.estudioId}`
    const dia = porDia.get(chave) ?? { data: l.data, estudioId: l.estudioId, linhas: [], fecho: fechoDe.get(chave) ?? null }
    dia.linhas.push(l)
    porDia.set(chave, dia)
  }
  const ordemMetodo = (m: MetodoFaturacao) => METODOS_FATURACAO.indexOf(m)
  return [...porDia.values()]
    .map((d) => ({ ...d, linhas: d.linhas.sort((a, b) => ordemMetodo(a.metodo) - ordemMetodo(b.metodo) || a.cliente.localeCompare(b.cliente, 'pt')) }))
    .sort((a, b) => b.data.localeCompare(a.data) || a.estudioId - b.estudioId)
}

// Totais por método (de um dia ou do mês): valor, quantos e quantos
// confirmados.
export type TotalMetodo = { metodo: MetodoFaturacao; valor: number; n: number; confirmados: number }
export function totaisPorMetodo(linhas: LinhaFaturacao[]): TotalMetodo[] {
  return METODOS_FATURACAO.map((metodo) => {
    const destas = linhas.filter((l) => l.metodo === metodo)
    return {
      metodo,
      valor: arred(destas.reduce((s, l) => s + l.valor, 0)),
      n: destas.length,
      confirmados: destas.filter((l) => l.confirmado).length,
    }
  }).filter((t) => t.n > 0)
}
