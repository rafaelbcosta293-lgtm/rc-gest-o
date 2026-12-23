import type { SupabaseClient } from '@supabase/supabase-js'
import { montarRascunho, montarRascunhoDeVenda, chaveProduto, paraConsumidorFinal, type TipoLinhaFatura } from './faturas'
import { ruaComNumero } from './fichaCliente'

const TIPOS_LINHA: TipoLinhaFatura[] = ['mensalidade', 'inscricao', 'seguro', 'reativacao', 'outro']

// Chaves de "config" usadas para pré-preencher o rascunho.
export const CHAVES_CONFIG_FATURA = [
  'taxa_inscricao',
  'seguro_anual',
  'taxa_reativacao',
  ...TIPOS_LINHA.map((t) => chaveProduto(t)),
]

export async function lerConfigFatura(supabase: SupabaseClient) {
  const { data } = await supabase.from('config').select('chave, valor').or(
    `chave.in.(${CHAVES_CONFIG_FATURA.join(',')}),chave.like.zsgo_metodo_*,chave.like.zsgo_produto_*`
  )
  return Object.fromEntries((data ?? []).map((l) => [l.chave as string, l.valor as string | null]))
}

// Cria um pedido de fatura pendente para um pagamento, com o rascunho já
// pré-preenchido. Devolve uma mensagem de erro (ou null se correu bem).
// Não emite nada: só a Administração emite, depois de validar.
export async function criarPedidoFatura(
  supabase: SupabaseClient,
  {
    pagamentoId,
    pedidoPor,
    nota,
    consumidorFinal = false,
  }: { pagamentoId: string; pedidoPor: string | null; nota?: string | null; consumidorFinal?: boolean }
): Promise<string | null> {
  const { data: pagamento, error: erroPag } = await supabase
    .from('pagamentos')
    .select(
      'id, cliente_id, valor, desconto, metodo, data_pagamento, valido_ate, inclui_inscricao, inclui_seguro, inclui_reativacao, valor_inscricao, valor_seguro, valor_reativacao, nota, anulado_em, mensalidade, voucher, plano:planos(id, nome, valor, servico:servicos(chave)), cliente:clientes(id, nome, nif, morada, morada_numero, codigo_postal, cidade, email, estudio_id)'
    )
    .eq('id', pagamentoId)
    .maybeSingle()

  if (erroPag) return erroPag.message
  if (!pagamento) return 'Pagamento não encontrado.'
  if (pagamento.anulado_em) return 'Este pagamento foi anulado — não pode ser faturado.'
  // Um voucher fatura-se a quem o comprou, no dia da venda.
  if (pagamento.voucher) return 'Este pagamento foi feito com um voucher — a fatura pede-se na venda do voucher.'

  const cliente = pagamento.cliente as unknown as {
    id: string
    nome: string
    nif: string | null
    morada: string | null
    morada_numero: string | null
    codigo_postal: string | null
    cidade: string | null
    email: string | null
    estudio_id: number
  } | null
  if (!cliente) return 'Cliente do pagamento não encontrado.'

  const config = await lerConfigFatura(supabase)
  const rascunhoBase = montarRascunho({
    pagamento: {
      valor: Number(pagamento.valor),
      desconto: Number(pagamento.desconto),
      metodo: pagamento.metodo,
      data_pagamento: pagamento.data_pagamento,
      valido_ate: pagamento.valido_ate,
      inclui_inscricao: pagamento.inclui_inscricao,
      inclui_seguro: pagamento.inclui_seguro,
      inclui_reativacao: pagamento.inclui_reativacao,
      valor_inscricao: pagamento.valor_inscricao == null ? null : Number(pagamento.valor_inscricao),
      valor_seguro: pagamento.valor_seguro == null ? null : Number(pagamento.valor_seguro),
      valor_reativacao: pagamento.valor_reativacao == null ? null : Number(pagamento.valor_reativacao),
      nota: pagamento.nota,
      mensalidade: pagamento.mensalidade,
    },
    plano: (() => {
      const pl = pagamento.plano as unknown as { id: string; nome: string; valor: number; servico: { chave: string } | { chave: string }[] | null } | null
      if (!pl) return null
      const sv = Array.isArray(pl.servico) ? pl.servico[0] : pl.servico
      return { id: pl.id, nome: pl.nome, valor: pl.valor, servicoChave: sv?.chave ?? null }
    })(),
    // Na fatura a morada é uma linha só: a rua com o número.
    cliente: { ...cliente, morada: ruaComNumero(cliente.morada, cliente.morada_numero) },
    config,
  })
  // "Consumidor final": a fatura sai sem os dados do cliente (o
  // pagamento continua ligado a ele na app).
  const rascunho = consumidorFinal ? paraConsumidorFinal(rascunhoBase) : rascunhoBase

  const { error } = await supabase.from('pedidos_fatura').insert({
    pagamento_id: pagamento.id,
    cliente_id: cliente.id,
    estudio_id: cliente.estudio_id,
    rascunho,
    nota_pedido: nota ?? null,
    pedido_por: pedidoPor,
  })

  if (error) {
    // Índice único: já existe um pedido ativo para este pagamento.
    if (error.code === '23505') return 'Já existe um pedido de fatura para este pagamento.'
    return error.message
  }
  return null
}

type UmOuVarios<T> = T | T[] | null
const um = <T,>(v: UmOuVarios<T>): T | null => (Array.isArray(v) ? (v[0] ?? null) : v)

// Pedido de fatura para uma venda que não é um pagamento de cliente: um
// produto (bar, merchandising…) ou um voucher. Quem compra pode não ter
// ficha — o nome e o NIF vão escritos no rascunho. Se a venda ficou
// associada a um cliente, usam-se os dados da ficha (e o NIF indicado
// agora, se o houver). Devolve uma mensagem de erro, ou null.
export async function criarPedidoFaturaDeVenda(
  supabase: SupabaseClient,
  {
    receitaId,
    pedidoPor,
    nome,
    nif,
    nota,
    consumidorFinal = false,
  }: {
    receitaId: string
    pedidoPor: string | null
    nome?: string | null
    nif?: string | null
    nota?: string | null
    consumidorFinal?: boolean
  }
): Promise<string | null> {
  const [{ data: venda, error: erroVenda }, { data: voucher }] = await Promise.all([
    supabase
      .from('receitas_outras')
      .select(
        'id, estudio_id, data, descricao, categoria, valor, metodo, quantidade, origem, anulado_em, cliente_id, cliente:clientes(id, nome, nif, morada, morada_numero, codigo_postal, cidade, email)'
      )
      .eq('id', receitaId)
      .maybeSingle(),
    supabase
      .from('vouchers')
      .select('codigo, comprador_nome, plano:planos(id, nome, servico:servicos(chave))')
      .eq('receita_id', receitaId)
      .maybeSingle(),
  ])
  if (erroVenda) return erroVenda.message
  if (!venda || venda.origem !== 'venda') return 'Venda não encontrada.'
  if (venda.anulado_em) return 'Esta venda foi anulada — não pode ser faturada.'

  const cliente = um(
    venda.cliente as unknown as UmOuVarios<{
      id: string
      nome: string
      nif: string | null
      morada: string | null
      morada_numero: string | null
      codigo_postal: string | null
      cidade: string | null
      email: string | null
    }>
  )
  const planoDoVoucher = um(
    (voucher?.plano ?? null) as unknown as UmOuVarios<{ id: string; nome: string; servico: UmOuVarios<{ chave: string }> }>
  )

  const config = await lerConfigFatura(supabase)
  const rascunhoBase = montarRascunhoDeVenda({
    venda: {
      descricao: (venda.descricao as string | null) ?? (venda.categoria as string),
      valor: Number(venda.valor),
      quantidade: Number(venda.quantidade) || 1,
      metodo: venda.metodo as string | null,
      data: venda.data as string,
    },
    voucher: voucher
      ? {
          codigo: voucher.codigo as string,
          plano: planoDoVoucher?.nome ?? 'Plano',
          servicoChave: um(planoDoVoucher?.servico ?? null)?.chave ?? null,
          planoId: planoDoVoucher?.id ?? null,
        }
      : null,
    comprador: cliente
      ? {
          nome: cliente.nome,
          nif: nif || cliente.nif,
          morada: ruaComNumero(cliente.morada, cliente.morada_numero),
          codigo_postal: cliente.codigo_postal,
          cidade: cliente.cidade,
          email: cliente.email,
        }
      : { nome: nome || (voucher?.comprador_nome as string | undefined) || null, nif: nif ?? null },
    config,
  })
  const rascunho = consumidorFinal ? paraConsumidorFinal(rascunhoBase) : rascunhoBase

  const { error } = await supabase.from('pedidos_fatura').insert({
    receita_id: venda.id,
    cliente_id: cliente?.id ?? null,
    estudio_id: venda.estudio_id,
    rascunho,
    nota_pedido: nota ?? null,
    pedido_por: pedidoPor,
  })
  if (error) {
    if (error.code === '23505') return 'Já existe um pedido de fatura para esta venda.'
    return error.message
  }
  return null
}

// Estado do pedido de fatura (o ativo, se houver) de cada pagamento ou
// venda — para mostrar "Fatura pedida / emitida" ao lado de cada linha.
export type EstadoDaFatura = { estado: string; numero: string | null }
export async function estadosDasFaturas(
  supabase: SupabaseClient,
  coluna: 'pagamento_id' | 'receita_id',
  ids: string[]
): Promise<Map<string, EstadoDaFatura>> {
  const mapa = new Map<string, EstadoDaFatura>()
  if (ids.length === 0) return mapa
  const { data } = await supabase
    .from('pedidos_fatura')
    .select(`${coluna}, estado, zsgo_numero, pedido_em`)
    .in(coluna, ids)
    .order('pedido_em', { ascending: true })
  for (const linha of (data ?? []) as unknown as Record<string, string | null>[]) {
    const id = linha[coluna]
    if (!id) continue
    // Um pedido rejeitado não impede um novo; qualquer outro manda.
    const atual = mapa.get(id)
    if (atual && atual.estado !== 'rejeitada' && linha.estado === 'rejeitada') continue
    mapa.set(id, { estado: linha.estado as string, numero: linha.zsgo_numero })
  }
  return mapa
}
