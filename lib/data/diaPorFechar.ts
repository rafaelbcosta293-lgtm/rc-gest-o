import type { SupabaseClient } from '@supabase/supabase-js'

// Fecho de caixa esquecido (pedido do Rafael, 24 de dezembro de 2026: em
// Leiria ficou um dia sem fecho e o dinheiro desse dia não aparecia no
// fecho do dia seguinte). O fecho faz-se sempre dia a dia: se um dia com
// movimentos ficou por fechar, faz-se o fecho DESSE dia (com os
// pagamentos, vendas e saídas dele) antes do de hoje, para o saldo
// passar de um dia para o outro sem perder nada.
//
// Devolve o dia mais antigo, depois do último fecho e antes de hoje, com
// algum movimento de caixa (pagamento, venda, saída ou outro), ou null.
// `depoisDeHoje` diz se já existe o fecho de hoje: nesse caso o dia em
// falta só se pode fechar depois de reabrir o de hoje (senão o saldo
// anterior de hoje ficava errado).
export async function diaPorFechar(
  supabase: SupabaseClient,
  estudioId: number,
  hoje: string
): Promise<{ dia: string; fechoDeHoje: boolean } | null> {
  const { data: ultimo, error } = await supabase
    .from('fechos_caixa')
    .select('data')
    .eq('estudio_id', estudioId)
    .lt('data', hoje)
    .order('data', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!ultimo) return null
  const desde = ultimo.data as string

  const primeiro = (r: { data: Record<string, unknown>[] | null; error: { message: string } | null }, campo: string) => {
    if (r.error) throw new Error(r.error.message)
    return (r.data?.[0]?.[campo] as string | undefined) ?? null
  }
  const [pag, venda, saida, outro, fechoHoje] = await Promise.all([
    supabase
      .from('pagamentos_ativos')
      .select('data_pagamento, clientes!inner(estudio_id)')
      .eq('clientes.estudio_id', estudioId)
      .gt('data_pagamento', desde)
      .lt('data_pagamento', hoje)
      .order('data_pagamento')
      .limit(1),
    supabase
      .from('receitas_outras')
      .select('data')
      .eq('estudio_id', estudioId)
      .eq('origem', 'venda')
      .is('anulado_em', null)
      .gt('data', desde)
      .lt('data', hoje)
      .order('data')
      .limit(1),
    supabase.from('saidas_caixa_ativas').select('data').eq('estudio_id', estudioId).gt('data', desde).lt('data', hoje).order('data').limit(1),
    supabase.from('outros_caixa_ativos').select('data').eq('estudio_id', estudioId).gt('data', desde).lt('data', hoje).order('data').limit(1),
    supabase.from('fechos_caixa').select('id').eq('estudio_id', estudioId).eq('data', hoje).maybeSingle(),
  ])
  if (fechoHoje.error) throw new Error(fechoHoje.error.message)
  const dias = [
    primeiro(pag, 'data_pagamento'),
    primeiro(venda, 'data'),
    primeiro(saida, 'data'),
    primeiro(outro, 'data'),
  ].filter((d): d is string => !!d)
  if (dias.length === 0) return null
  return { dia: dias.sort()[0], fechoDeHoje: !!fechoHoje.data }
}
