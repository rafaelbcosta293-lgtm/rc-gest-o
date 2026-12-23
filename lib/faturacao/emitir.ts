import type { SupabaseClient } from '@supabase/supabase-js'
import { hojeEmLisboa } from '@/lib/data/hoje'
import {
  dataDaFatura,
  problemasParaEmitir,
  precoSemIva,
  chavePlano,
  chaveProduto,
  normalizarNif,
  ehConsumidorFinal,
  type RascunhoFatura,
} from '@/lib/data/faturas'
import { ErroZsgo, procurarClientePorNif, criarCliente, emitirDocumentoVenda } from '@/lib/zsgo'

// Código, no ZS Go, do cliente "Consumidor final" (vendas de balcão e
// pagamentos de quem não quer contribuinte) — criado na primeira vez e
// lembrado, para não nascer um cliente novo no ZS Go a cada fatura.
const CHAVE_CONSUMIDOR_FINAL = 'zsgo_cliente_consumidor_final'

export type ResultadoEmissao = { ok: true; numero: string | null; avisos: string[] } | { ok: false; erro: string }

// Emite no ZS Go o pedido de fatura indicado, com este rascunho. Usado
// pelo editor da Administração (uma fatura de cada vez) e pela
// Faturação (em lote). Só emite pedidos pendentes ou com erro: um
// segundo clique, ou outro separador, nunca emite a mesma fatura duas
// vezes. O rascunho já tem de estar guardado no pedido.
export async function emitirPedido(
  db: SupabaseClient,
  id: string,
  rascunho: RascunhoFatura,
  userId: string | null
): Promise<ResultadoEmissao> {
  const problemas = problemasParaEmitir(rascunho)
  if (problemas.length) return { ok: false, erro: problemas.join(' ') }

  // Pagamento ou venda anulados depois do pedido: não se fatura (antes só
  // se via um aviso e a emissão em lote deixava sair).
  const { data: origem } = await db
    .from('pedidos_fatura')
    .select('pagamento:pagamentos(anulado_em), receita:receitas_outras(anulado_em)')
    .eq('id', id)
    .maybeSingle()
  const anulado = (o: unknown) => !!(Array.isArray(o) ? o[0] : (o as { anulado_em?: string | null } | null))?.anulado_em
  if (origem && (anulado(origem.pagamento) || anulado(origem.receita))) {
    return { ok: false, erro: 'O pagamento foi anulado: rejeite este pedido em vez de o emitir.' }
  }

  // Trinco: passa a "a_emitir" só se ainda estiver pendente/erro.
  const { data: trancado, error: erroTrinco } = await db
    .from('pedidos_fatura')
    .update({ estado: 'a_emitir', ultimo_erro: null, atualizado_em: new Date().toISOString() })
    .eq('id', id)
    .in('estado', ['pendente', 'erro'])
    .select('id, pagamento_id, receita_id, cliente_id, cliente:clientes(nif, zsgo_cliente_codigo)')
    .maybeSingle()
  if (erroTrinco) return { ok: false, erro: erroTrinco.message }
  if (!trancado) return { ok: false, erro: 'Este pedido já está a ser emitido ou já foi tratado.' }

  const clienteApp = trancado.cliente as unknown as { nif: string | null; zsgo_cliente_codigo: string | null } | null
  const nif = normalizarNif(rascunho.cliente.nif)

  async function falhar(mensagem: string, corpo: unknown = null): Promise<ResultadoEmissao> {
    await db
      .from('pedidos_fatura')
      .update({ estado: 'erro', ultimo_erro: mensagem, zsgo_resposta: corpo as object | null, atualizado_em: new Date().toISOString() })
      .eq('id', id)
    return { ok: false, erro: mensagem }
  }

  // Cliente no ZS Go: "Consumidor final" usa sempre o mesmo; um cliente
  // da app reaproveita o código guardado se o NIF for o mesmo; senão
  // procura pelo NIF; senão cria.
  const consumidorFinal = ehConsumidorFinal(rascunho)
  let codigoCliente: string | null = null
  if (consumidorFinal) {
    const { data: lembrado } = await db.from('config').select('valor').eq('chave', CHAVE_CONSUMIDOR_FINAL).maybeSingle()
    codigoCliente = (lembrado?.valor as string | null) || null
  } else if (clienteApp?.zsgo_cliente_codigo && normalizarNif(clienteApp.nif) === nif) {
    codigoCliente = clienteApp.zsgo_cliente_codigo
  }
  try {
    if (!codigoCliente && nif) codigoCliente = await procurarClientePorNif(nif)
    if (!codigoCliente) {
      codigoCliente = await criarCliente({ ...rascunho.cliente, nif })
      if (consumidorFinal) await db.from('config').upsert({ chave: CHAVE_CONSUMIDOR_FINAL, valor: codigoCliente }, { onConflict: 'chave' })
    }
  } catch (e) {
    const err = e instanceof ErroZsgo ? e : null
    return falhar(`Cliente no ZS Go: ${e instanceof Error ? e.message : 'erro desconhecido'}`, err?.corpo ?? null)
  }

  // Na ficha do cliente fica o NIF e o código do ZS Go — nunca numa
  // fatura em "Consumidor final" (o NIF da ficha não se apaga).
  if (trancado.cliente_id && !consumidorFinal) {
    await db.from('clientes').update({ nif, zsgo_cliente_codigo: codigoCliente }).eq('id', trancado.cliente_id)
  }

  let resultado: Awaited<ReturnType<typeof emitirDocumentoVenda>>
  try {
    resultado = await emitirDocumentoVenda({
      clienteCodigo: codigoCliente as string,
      tipo: rascunho.documento.tipo,
      data: dataDaFatura(rascunho.documento.data, hojeEmLisboa()),
      metodoPagamentoId: rascunho.documento.zsgo_metodo_id,
      referencia: `RC-${String(trancado.pagamento_id ?? trancado.receita_id).slice(0, 8)}`,
      notas: rascunho.documento.notas,
      linhas: rascunho.linhas.map((l) => ({
        product_reference: l.produto_referencia as string,
        quantity: l.quantidade,
        unit_price_net: precoSemIva(l.preco_com_iva, l.iva),
        notes: l.descricao || null,
      })),
      emailPara: rascunho.documento.enviar_email ? rascunho.cliente.email : null,
    })
  } catch (e) {
    const err = e instanceof ErroZsgo ? e : null
    const base = e instanceof Error ? e.message : 'erro desconhecido'
    return falhar(
      err?.incerto ? `${base} Confirma no ZS Go (Vendas) se a fatura chegou a ser criada ANTES de tentar outra vez.` : base,
      err?.corpo ?? null
    )
  }

  await db
    .from('pedidos_fatura')
    .update({
      estado: 'emitida',
      zsgo_documento_id: resultado.id,
      zsgo_numero: resultado.numero,
      zsgo_pdf_url: resultado.pdfUrl,
      zsgo_resposta: resultado.resposta as object,
      ultimo_erro: resultado.avisos.length ? resultado.avisos.join(' · ') : null,
      resolvido_por: userId,
      resolvido_em: new Date().toISOString(),
      atualizado_em: new Date().toISOString(),
    })
    .eq('id', id)

  // Lembra o artigo escolhido por tipo de linha, para os próximos
  // rascunhos já virem bem preenchidos.
  const lembrar: { chave: string; valor: string }[] = []
  for (const l of rascunho.linhas) {
    if (!l.produto_referencia || l.tipo === 'outro') continue
    // Mensalidade com plano: lembra-se no plano (Serviços / Produtos).
    const chave = l.tipo === 'mensalidade' && l.plano_id ? chavePlano(l.plano_id) : chaveProduto(l.tipo, l.tipo === 'mensalidade' ? l.servico_chave : null)
    lembrar.push({ chave, valor: l.produto_referencia })
  }
  // Os métodos de pagamento já não se lembram aqui: definem-se só em
  // Administração → Acessos (uma escolha numa fatura trocou o MB Way pela
  // Transferência em todas as seguintes).
  if (lembrar.length) await db.from('config').upsert(lembrar, { onConflict: 'chave' })

  return { ok: true, numero: resultado.numero, avisos: resultado.avisos }
}
