'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getSessaoAtual } from '@/lib/data/sessao'
import { podeAcederCoordenacao } from '@/lib/data/acessos'
import { completarComConfig, type RascunhoFatura } from '@/lib/data/faturas'
import { criarPedidoFatura, criarPedidoFaturaDeVenda, lerConfigFatura } from '@/lib/data/pedidosFatura'
import { emitirPedido } from '@/lib/faturacao/emitir'

// Ações do ecrã Faturação — Coordenação (Carolina, conta geral) e
// Administração (o dono). Quem não entra na Coordenação não chega aqui.

type Resultado = { ok: true } | { error: string }

async function exigirFaturacao() {
  const sessao = await getSessaoAtual()
  if (!podeAcederCoordenacao(sessao.email)) throw new Error('Sem acesso à Faturação.')
  return sessao
}

function revalidar() {
  revalidatePath('/painel/coordenacao/faturacao')
  revalidatePath('/painel/admin/faturacao')
}

export type Origem = { origem: 'pagamento' | 'venda'; id: string }

// Marca (ou desmarca) que o dinheiro destas linhas chegou mesmo.
export async function confirmarRecebimentos(linhas: Origem[], confirmar: boolean): Promise<Resultado> {
  const sessao = await exigirFaturacao()
  if (linhas.length === 0) return { ok: true }
  const supabase = await createClient()
  const pagamentos = linhas.filter((l) => l.origem === 'pagamento').map((l) => l.id)
  const vendas = linhas.filter((l) => l.origem === 'venda').map((l) => l.id)
  if (confirmar) {
    const novas = [
      ...pagamentos.map((id) => ({ pagamento_id: id, confirmado_por: sessao.userId })),
      ...vendas.map((id) => ({ receita_id: id, confirmado_por: sessao.userId })),
    ]
    // Já confirmadas ficam como estavam (quem e quando confirmou primeiro).
    for (const coluna of ['pagamento_id', 'receita_id'] as const) {
      const destas = novas.filter((n) => coluna in n)
      if (destas.length === 0) continue
      const { error } = await supabase.from('faturacao_recebimentos').upsert(destas, { onConflict: coluna, ignoreDuplicates: true })
      if (error) return { error: error.message }
    }
  } else {
    if (pagamentos.length) {
      const { error } = await supabase.from('faturacao_recebimentos').delete().in('pagamento_id', pagamentos)
      if (error) return { error: error.message }
    }
    if (vendas.length) {
      const { error } = await supabase.from('faturacao_recebimentos').delete().in('receita_id', vendas)
      if (error) return { error: error.message }
    }
  }
  revalidar()
  return { ok: true }
}

// Pede a fatura de uma linha que ficou sem pedido (pagamentos de antes
// de a fatura passar a ser sempre pedida). Com o NIF da ficha, se houver;
// senão em "Consumidor final".
export async function pedirFaturaDaLinha(linha: Origem): Promise<Resultado> {
  const sessao = await exigirFaturacao()
  const supabase = await createClient()
  let erro: string | null
  if (linha.origem === 'pagamento') {
    const { data: pag } = await supabase.from('pagamentos').select('cliente:clientes(nif)').eq('id', linha.id).maybeSingle()
    const cliente = pag?.cliente as unknown as { nif: string | null } | { nif: string | null }[] | null
    const nif = Array.isArray(cliente) ? cliente[0]?.nif : cliente?.nif
    erro = await criarPedidoFatura(supabase, { pagamentoId: linha.id, pedidoPor: sessao.userId, consumidorFinal: !nif })
  } else {
    erro = await criarPedidoFaturaDeVenda(supabase, { receitaId: linha.id, pedidoPor: sessao.userId })
  }
  if (erro) return { error: erro }
  revalidar()
  return { ok: true }
}

export type ResultadoLote = { id: string; ok: boolean; numero?: string | null; erro?: string }[]

// Emite no ZS Go um bloco de pedidos (o ecrã manda-os aos poucos e vai
// mostrando o progresso). Só emite pedidos cuja linha está confirmada
// como recebida — confirma-se aqui outra vez, nunca só no ecrã. Antes,
// completa o rascunho com o artigo e o método que a app já sabe, só onde
// estão em branco.
export async function emitirFaturasEmLote(ids: string[]): Promise<ResultadoLote | { error: string }> {
  const sessao = await exigirFaturacao()
  if (ids.length > 10) return { error: 'No máximo 10 faturas de cada vez.' }
  // Só a gestão escreve nos pedidos de fatura (regras da base de dados):
  // a conta da Coordenação emite pela chave do servidor, depois de
  // confirmado acima quem está a usar a app.
  const db = createAdminClient()
  const config = await lerConfigFatura(db)
  const resultados: ResultadoLote = []
  for (const id of ids) {
    const { data: pedido, error } = await db
      .from('pedidos_fatura')
      .select('id, estado, rascunho, pagamento_id, receita_id')
      .eq('id', id)
      .maybeSingle()
    if (error || !pedido) {
      resultados.push({ id, ok: false, erro: error?.message ?? 'Pedido não encontrado.' })
      continue
    }
    const { data: recebido } = await db
      .from('faturacao_recebimentos')
      .select('id')
      .eq(pedido.pagamento_id ? 'pagamento_id' : 'receita_id', (pedido.pagamento_id ?? pedido.receita_id) as string)
      .maybeSingle()
    if (!recebido) {
      resultados.push({ id, ok: false, erro: 'O pagamento ainda não está confirmado como recebido.' })
      continue
    }
    if (!pedido.rascunho) {
      resultados.push({ id, ok: false, erro: 'O pedido não tem rascunho.' })
      continue
    }
    const original = pedido.rascunho as RascunhoFatura
    const rascunho = completarComConfig(original, config)
    if (JSON.stringify(rascunho) !== JSON.stringify(original)) {
      await db.from('pedidos_fatura').update({ rascunho, atualizado_em: new Date().toISOString() }).eq('id', id).in('estado', ['pendente', 'erro'])
    }
    const r = await emitirPedido(db, id, rascunho, sessao.userId)
    resultados.push(r.ok ? { id, ok: true, numero: r.numero } : { id, ok: false, erro: r.erro })
  }
  revalidar()
  revalidatePath('/painel/admin', 'layout')
  return resultados
}
