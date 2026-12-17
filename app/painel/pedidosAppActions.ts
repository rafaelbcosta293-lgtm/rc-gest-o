'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getSessaoAtual } from '@/lib/data/sessao'

// A equipa recusa um pedido feito na app do cliente (desmarcação ou voucher). A
// resposta chega à app na próxima sincronização (segundos). As regras da
// base de dados só deixam mexer em pedidos "em análise" do próprio estúdio.
export async function recusarPedidoApp(formData: FormData) {
  const id = String(formData.get('id') ?? '')
  const motivo = String(formData.get('resposta') ?? '').trim().slice(0, 200)
  if (!id) return
  const sessao = await getSessaoAtual()
  const supabase = await createClient()
  const { data: pedido } = await supabase.from('app_clientes_pedidos').select('tipo').eq('id', id).maybeSingle()
  const voucher = pedido?.tipo === 'voucher'
  const resposta = voucher
    ? motivo
      ? `Não foi possível preparar o voucher: ${motivo}`
      : 'Não foi possível preparar o voucher. Fale com a equipa do estúdio.'
    : motivo
      ? `Não foi possível desmarcar: ${motivo}`
      : 'Não foi possível desmarcar este treino. Fale com a equipa do estúdio.'
  await supabase
    .from('app_clientes_pedidos')
    .update({
      estado: 'recusado',
      resposta,
      tratado_em: new Date().toISOString(),
      tratado_por: sessao.perfil?.id ?? null,
    })
    .eq('id', id)
    .eq('estado', 'em_analise')
  revalidatePath('/painel', 'layout')
}

// A equipa viu o que o cliente registou no plano (notas, nota final):
// sai da faixa de avisos. Só os do próprio estúdio (regras da base).
export async function marcarRegistosVistos(formData: FormData) {
  const ids = String(formData.get('ids') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^[0-9a-f-]{36}$/i.test(s))
    .slice(0, 50)
  if (ids.length === 0) return
  const sessao = await getSessaoAtual()
  const supabase = await createClient()
  await supabase
    .from('planos_registos_cliente')
    .update({ visto_em: new Date().toISOString(), visto_por: sessao.perfil?.id ?? null })
    .in('id', ids)
    .is('visto_em', null)
  revalidatePath('/painel', 'layout')
}
