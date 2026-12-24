// Funções simples dos filtros (sem React): podem ser chamadas tanto nas
// páginas do servidor como nos componentes do browser. Estavam dentro de
// FiltrosEscolha.tsx ('use client'), e por isso as páginas Despesas e
// Vouchers (do servidor) falhavam ao chamá-las.
import { normalizarTexto } from '@/lib/texto'

export type OpcaoFiltro = { valor: string; nome: string }
export type GrupoFiltro = { chave: string; rotulo: string; opcoes: OpcaoFiltro[] }
export type ValoresFiltro = Record<string, string[]>

// Opções a partir de uma lista de textos (sem repetidos, por ordem).
export function opcoesDe(valores: (string | null | undefined)[], semValor = 'Sem valor'): OpcaoFiltro[] {
  const unicos = [...new Set(valores.map((v) => (v && v.trim() ? v.trim() : semValor)))]
  return unicos.sort((a, b) => a.localeCompare(b, 'pt')).map((v) => ({ valor: v, nome: v }))
}

// Uma linha passa se, em cada categoria com escolhas, o seu valor (ou um
// dos seus valores) estiver escolhido, e se tiver todas as palavras.
export function passaFiltro(
  valores: ValoresFiltro,
  palavras: string[],
  daLinha: Record<string, string | string[] | null | undefined>,
  texto: string
): boolean {
  for (const [chave, escolhidos] of Object.entries(valores)) {
    if (!escolhidos.length) continue
    const v = daLinha[chave]
    const lista = Array.isArray(v) ? v : [v ?? '']
    if (!lista.some((x) => escolhidos.includes(x ?? ''))) return false
  }
  if (!palavras.length) return true
  const t = normalizarTexto(texto)
  return palavras.every((w) => t.includes(w))
}

export function palavrasDe(termo: string): string[] {
  return normalizarTexto(termo).split(/\s+/).filter(Boolean)
}
