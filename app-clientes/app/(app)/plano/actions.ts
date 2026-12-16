'use server'

import { criarSupabase } from '@/lib/supabase'
import { hojeLisboa } from '@/lib/datas'
import type { NotaExercicio } from '@/lib/dados'

// Guarda o que o cliente escreve no plano durante o treino (uma linha por
// plano e por dia). As regras da base de dados validam tudo: só planos da
// própria conta, textos curtos, e só se mexe até ao dia seguinte.
export type ResultadoRegisto = { ok: true; concluido_em: string | null } | { erro: string }

export async function guardarRegisto(input: {
  planoId: string
  notas: NotaExercicio[]
  notaFinal?: string | null
  concluir?: boolean
}): Promise<ResultadoRegisto> {
  if (!/^[0-9a-f-]{36}$/i.test(input.planoId)) return { erro: 'Plano inválido.' }
  const notas = (Array.isArray(input.notas) ? input.notas : [])
    .filter((n) => n && Number.isInteger(n.i) && typeof n.nota === 'string' && n.nota.trim())
    .slice(0, 80)
    .map((n) => ({ i: n.i, exercicio: String(n.exercicio ?? '').slice(0, 120), nota: n.nota.trim().slice(0, 500) }))
  const campos: Record<string, unknown> = { notas }
  if (input.notaFinal !== undefined) campos.nota_final = input.notaFinal?.trim().slice(0, 1000) || null
  if (input.concluir) campos.concluido_em = new Date().toISOString()

  const supabase = await criarSupabase()
  const hoje = hojeLisboa()
  const procurar = () => supabase.from('registos_plano').select('id').eq('plano_id', input.planoId).eq('data', hoje).maybeSingle()
  let { data: atual } = await procurar()
  if (!atual) {
    const { data, error } = await supabase
      .from('registos_plano')
      .insert({ plano_id: input.planoId, ...campos })
      .select('concluido_em')
      .single()
    if (!error && data) return { ok: true, concluido_em: (data.concluido_em as string | null) ?? null }
    // Outro separador criou-o entretanto: atualiza esse.
    if (error?.code !== '23505') return { erro: error?.code === 'P0001' ? error.message : 'Não foi possível guardar. Tente de novo.' }
    ;({ data: atual } = await procurar())
    if (!atual) return { erro: 'Não foi possível guardar. Tente de novo.' }
  }
  const { data, error } = await supabase.from('registos_plano').update(campos).eq('id', atual.id).select('concluido_em').single()
  if (error || !data) return { erro: error?.code === 'P0001' ? error.message : 'Não foi possível guardar. Tente de novo.' }
  return { ok: true, concluido_em: (data.concluido_em as string | null) ?? null }
}
