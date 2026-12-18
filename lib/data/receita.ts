import type { SupabaseClient } from '@supabase/supabase-js'
import { todasAsLinhas } from '@/lib/supabase/todasAsLinhas'

// Todo o dinheiro que entrou num período, por estúdio e dia: os
// pagamentos de todos os clientes (mensalidades de qualquer serviço,
// inscrições, seguros, reativações) e as outras receitas (bar,
// merchandising, vouchers, e o histórico importado do Excel). Pedido
// do dono (18 dez 2026): "não pode haver um único cêntimo" fora dos
// relatórios. Sem anulados e sem a ficha de teste.
export type EntradaReceita = { estudioId: number; data: string; valor: number }

export async function carregarReceitas(
  supabase: SupabaseClient,
  { de, ateExclusivo, estudioIds }: { de: string; ateExclusivo: string; estudioIds?: number[] }
): Promise<EntradaReceita[]> {
  type LinhaPagamento = { valor: number | string; data_pagamento: string; clientes: { estudio_id: number; teste: boolean } | { estudio_id: number; teste: boolean }[] }
  type LinhaOutra = { valor: number | string; data: string; estudio_id: number }
  const [pagamentos, outras] = await Promise.all([
    todasAsLinhas<LinhaPagamento>(
      (a, b) =>
        supabase
          .from('pagamentos_ativos')
          .select('valor, data_pagamento, clientes!inner(estudio_id, teste)')
          .gte('data_pagamento', de)
          .lt('data_pagamento', ateExclusivo)
          .order('id')
          .range(a, b) as unknown as PromiseLike<{ data: LinhaPagamento[] | null; error: { message: string } | null }>,
      { emParalelo: 3 }
    ),
    todasAsLinhas<LinhaOutra>(
      (a, b) =>
        supabase
          .from('receitas_outras')
          .select('valor, data, estudio_id')
          .is('anulado_em', null)
          .gte('data', de)
          .lt('data', ateExclusivo)
          .order('id')
          .range(a, b) as unknown as PromiseLike<{ data: LinhaOutra[] | null; error: { message: string } | null }>
    ),
  ])
  if (pagamentos.error) throw new Error(pagamentos.error.message)
  if (outras.error) throw new Error(outras.error.message)

  const entradas: EntradaReceita[] = []
  for (const p of pagamentos.data) {
    const c = Array.isArray(p.clientes) ? p.clientes[0] : p.clientes
    if (!c || c.teste) continue
    entradas.push({ estudioId: c.estudio_id, data: p.data_pagamento, valor: Number(p.valor) })
  }
  for (const r of outras.data) entradas.push({ estudioId: r.estudio_id, data: r.data, valor: Number(r.valor) })
  return estudioIds ? entradas.filter((e) => estudioIds.includes(e.estudioId)) : entradas
}

export function somarReceita(entradas: EntradaReceita[], filtro: (e: EntradaReceita) => boolean = () => true): number {
  return Math.round(entradas.filter(filtro).reduce((s, e) => s + e.valor, 0) * 100) / 100
}
