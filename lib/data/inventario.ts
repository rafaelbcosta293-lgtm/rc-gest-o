import type { SupabaseClient } from '@supabase/supabase-js'

// Inventário dos consumíveis (pedido do Rafael, 28 dez 2026). Cada produto
// tem o seu próprio mínimo: o alerta nasce quando a quantidade chega a esse
// valor (ou abaixo) e fecha-se sozinho quando o produto é reposto.

export type ProdutoInventario = {
  id: string
  estudio_id: number
  nome: string
  categoria: string
  unidade: string
  quantidade: number
  minimo: number
  notas: string | null
  contado_em: string | null
  atualizado_em: string
}

export type EstadoProduto = 'ok' | 'a_terminar' | 'esgotado'

export const COLUNAS_PRODUTO = 'id, estudio_id, nome, categoria, unidade, quantidade, minimo, notas, contado_em, atualizado_em'

export const CATEGORIAS_SUGERIDAS = ['Limpeza', 'Higiene', 'Bar', 'Treino', 'Escritório', 'Geral']
export const UNIDADES_SUGERIDAS = ['un.', 'rolos', 'caixas', 'pacotes', 'garrafas', 'L', 'kg']

// Números da base chegam como texto (numeric): normalizar sempre.
export function numero(v: unknown): number {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : 0
}

export function estadoDoProduto(quantidade: number, minimo: number): EstadoProduto {
  if (quantidade <= 0) return 'esgotado'
  if (quantidade <= minimo) return 'a_terminar'
  return 'ok'
}

export function precisaDeAlerta(quantidade: number, minimo: number): boolean {
  return estadoDoProduto(quantidade, minimo) !== 'ok'
}

// "2", "2,5", " 2.5 " → número; vazio, texto ou negativo → null. Duas casas
// decimais no máximo (a coluna é numeric(10,2)).
export function lerQuantidade(valor: unknown): number | null {
  if (typeof valor !== 'string' && typeof valor !== 'number') return null
  const texto = String(valor).trim().replace(',', '.')
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(texto)) return null
  return Number(texto)
}

export function formatarQuantidade(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toLocaleString('pt-PT', { maximumFractionDigits: 2 })
}

export function diasDesde(iso: string | null, agora = Date.now()): number | null {
  if (!iso) return null
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return null
  return Math.max(0, Math.floor((agora - t) / 86_400_000))
}

// Ordem de leitura: primeiro o que pede compra (esgotado, a terminar), dentro
// de cada categoria por nome.
export function agruparPorCategoria(produtos: ProdutoInventario[]): { categoria: string; produtos: ProdutoInventario[] }[] {
  const mapa = new Map<string, ProdutoInventario[]>()
  for (const p of produtos) {
    const c = p.categoria.trim() || 'Geral'
    mapa.set(c, [...(mapa.get(c) ?? []), p])
  }
  return [...mapa.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'pt'))
    .map(([categoria, lista]) => ({
      categoria,
      produtos: lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt')),
    }))
}

export async function contarProdutosATerminar(supabase: SupabaseClient): Promise<number> {
  const { data } = await supabase.from('inventario_produtos').select('quantidade, minimo')
  return (data ?? []).filter((p) => precisaDeAlerta(numero(p.quantidade), numero(p.minimo))).length
}

// Abre o alerta de um produto que chegou ao mínimo (um só por produto,
// enquanto estiver aberto) e fecha o de um produto reposto.
export async function sincronizarAlertasInventario(
  supabase: SupabaseClient,
  produtos: Pick<ProdutoInventario, 'id' | 'estudio_id' | 'nome' | 'unidade' | 'quantidade' | 'minimo'>[],
  nomeEstudio: (id: number) => string
): Promise<void> {
  if (produtos.length === 0) return
  const ids = produtos.map((p) => p.id)
  const { data: abertos } = await supabase
    .from('alerts')
    .select('id, inventario_produto_id')
    .in('inventario_produto_id', ids)
    .neq('estado', 'Resolvido')
  const abertoDe = new Map((abertos ?? []).map((a) => [a.inventario_produto_id as string, a.id as string]))

  const novos = produtos
    .filter((p) => precisaDeAlerta(p.quantidade, p.minimo) && !abertoDe.has(p.id))
    .map((p) => ({
      estudio_id: p.estudio_id,
      regra_chave: 'inventario_a_terminar',
      severidade: p.quantidade <= 0 ? ('Crítico' as const) : ('Atenção' as const),
      titulo:
        p.quantidade <= 0
          ? `${p.nome} esgotado em ${nomeEstudio(p.estudio_id)}`
          : `${p.nome} a terminar em ${nomeEstudio(p.estudio_id)}: ${formatarQuantidade(p.quantidade)} ${p.unidade}`,
      descricao: `Mínimo definido: ${formatarQuantidade(p.minimo)} ${p.unidade}.`,
      inventario_produto_id: p.id,
    }))
  if (novos.length) await supabase.from('alerts').insert(novos)

  const repostos = produtos.filter((p) => !precisaDeAlerta(p.quantidade, p.minimo) && abertoDe.has(p.id)).map((p) => abertoDe.get(p.id)!)
  if (repostos.length) {
    const agora = new Date().toISOString()
    await supabase.from('alerts').update({ estado: 'Resolvido', resolvido_em: agora, atualizado_em: agora }).in('id', repostos)
  }
}
