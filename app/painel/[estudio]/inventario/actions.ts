'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getSessaoAtual } from '@/lib/data/sessao'
import { getEstudioPorSlug } from '@/lib/data/estudios'
import { sincronizarAlertaContagem } from '@/lib/data/inventarioAgenda'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { lerQuantidade, numero, sincronizarAlertasInventario, type ProdutoInventario } from '@/lib/data/inventario'

// Contagem feita no estúdio (30 dez 2026). A gravação passa pela função
// contar_inventario, que confirma que a pessoa é deste estúdio e só mexe na
// quantidade: o nome, o mínimo e o resto são da Coordenação.
export async function guardarContagem(formData: FormData) {
  const slug = String(formData.get('estudio') ?? '')
  const rota = `/painel/${encodeURIComponent(slug)}/inventario`
  const sessao = await getSessaoAtual()
  if (!sessao.userId) redirect('/login')
  const supabase = await createClient()
  const estudio = await getEstudioPorSlug(supabase, slug)
  if (!estudio) redirect('/painel')

  // "Contei tudo" grava todas as linhas, mesmo as que ficaram iguais;
  // o Guardar da barra grava só as mudadas.
  const tudo = formData.get('tudo') === '1'
  const contagens: { id: string; q: number }[] = []
  for (const [campo, valor] of formData.entries()) {
    if (!campo.startsWith('q_')) continue
    const id = campo.slice(2)
    const texto = String(valor).trim()
    const antes = String(formData.get(`a_${id}`) ?? '')
    if (texto === '' || (!tudo && texto === antes)) continue
    const q = lerQuantidade(texto)
    if (q === null) redirect(`${rota}?error=${encodeURIComponent('As quantidades têm de ser números iguais ou maiores que 0.')}`)
    contagens.push({ id, q })
  }
  const observacoes = String(formData.get('observacoes') ?? '').trim().slice(0, 1000)
  if (contagens.length === 0 && !observacoes) redirect(`${rota}?ok=0`)

  const { data, error } = await supabase.rpc('contar_inventario', {
    p_estudio: estudio.id,
    p_contagens: contagens,
    p_observacoes: observacoes || null,
    p_completa: tudo,
  })
  if (error) redirect(`${rota}?error=${encodeURIComponent('Não foi possível guardar a contagem. Tente outra vez.')}`)
  const contados: ProdutoInventario[] = ((data ?? []) as Record<string, unknown>[]).map((p) => ({
    ...(p as ProdutoInventario),
    quantidade: numero(p.quantidade),
    minimo: numero(p.minimo),
  }))
  await sincronizarAlertasInventario(supabase, contados, () => estudio.nome)
  // Uma contagem completa fecha logo o alerta "contar o inventário".
  if (tudo) await sincronizarAlertaContagem(supabase, hojeEmLisboa(), [{ id: estudio.id, nome: estudio.nome }])
  revalidatePath('/painel', 'layout')
  redirect(`${rota}?ok=${contados.length}${observacoes ? '&obs=1' : ''}`)
}
