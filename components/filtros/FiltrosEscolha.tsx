'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Search, X } from 'lucide-react'
import { normalizarTexto } from '@/lib/texto'

// Filtros das listas (pedido do Rafael, 23 dez 2026): uma pesquisa por
// palavras e, em cada categoria, uma lista com caixas onde se escolhem
// várias opções (nenhuma = todas). Filtram no ecrã, sem recarregar.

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

// Estado dos filtros de uma lista.
export function useFiltros() {
  const [valores, setValores] = useState<ValoresFiltro>({})
  const [termo, setTermo] = useState('')
  const palavras = useMemo(() => palavrasDe(termo), [termo])
  const ativo = palavras.length > 0 || Object.values(valores).some((v) => v.length > 0)
  return {
    valores,
    termo,
    palavras,
    ativo,
    setTermo,
    mudar: (chave: string, novos: string[]) => setValores((a) => ({ ...a, [chave]: novos })),
    limpar: () => {
      setValores({})
      setTermo('')
    },
  }
}

export function Multi({
  rotulo,
  opcoes,
  escolhidos,
  mudar,
}: {
  rotulo: string
  opcoes: OpcaoFiltro[]
  escolhidos: string[]
  mudar: (novos: string[]) => void
}) {
  const ref = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const fora = (e: PointerEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false
    }
    document.addEventListener('pointerdown', fora)
    return () => document.removeEventListener('pointerdown', fora)
  }, [])

  const nomes = opcoes.filter((o) => escolhidos.includes(o.valor)).map((o) => o.nome)
  const resumo = nomes.length === 0 ? 'todos' : nomes.length <= 2 ? nomes.join(', ') : `${nomes.length} escolhidos`

  return (
    <details ref={ref} className="relative open:z-40">
      <summary
        className={`flex cursor-pointer list-none items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold [&::-webkit-details-marker]:hidden ${
          nomes.length ? 'border-brand bg-brand/15' : 'border-border-subtle bg-surface'
        }`}
      >
        <span className="text-muted">{rotulo}:</span>
        <span className="max-w-[14rem] truncate">{resumo}</span>
        <ChevronDown className="h-3.5 w-3.5 text-muted" />
      </summary>
      <div className="absolute left-0 z-40 mt-1 max-h-80 min-w-[12rem] overflow-y-auto rounded-xl border border-black/15 bg-white p-1.5 text-zinc-900 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.55)]">
        {opcoes.map((o) => (
          <label key={o.valor} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-black/[0.06]">
            <input
              type="checkbox"
              checked={escolhidos.includes(o.valor)}
              onChange={(e) => mudar(e.target.checked ? [...escolhidos, o.valor] : escolhidos.filter((v) => v !== o.valor))}
              className="accent-brand"
            />
            {o.nome}
          </label>
        ))}
        {nomes.length > 0 && (
          <button type="button" onClick={() => mudar([])} className="mt-1 w-full rounded-lg px-2 py-1 text-left text-xs font-semibold text-zinc-500 hover:text-zinc-900">
            Mostrar todos
          </button>
        )}
      </div>
    </details>
  )
}

// A barra: pesquisa + uma lista por categoria + "Limpar" + contagem.
export default function FiltrosEscolha({
  grupos,
  filtros,
  visiveis,
  total,
  procurar = 'Procurar…',
  className = 'mt-4',
}: {
  grupos: GrupoFiltro[]
  filtros: ReturnType<typeof useFiltros>
  visiveis: number
  total: number
  procurar?: string
  className?: string
}) {
  return (
    // relative z-30: a lista aberta fica por cima do que vem a seguir.
    <div className={`relative z-30 flex flex-wrap items-center gap-1.5 ${className}`}>
      <label className="relative flex items-center">
        <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted" />
        <input
          type="search"
          value={filtros.termo}
          onChange={(e) => filtros.setTermo(e.target.value)}
          placeholder={procurar}
          aria-label="Procurar na lista"
          className="w-52 rounded-full border border-border-subtle bg-surface py-1 pl-7 pr-7 text-xs outline-none focus:border-brand [&::-webkit-search-cancel-button]:hidden"
        />
        {filtros.termo && (
          <button type="button" onClick={() => filtros.setTermo('')} aria-label="Limpar pesquisa" className="absolute right-2 text-muted hover:text-foreground">
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </label>
      {grupos
        .filter((g) => g.opcoes.length > 1)
        .map((g) => (
          <Multi key={g.chave} rotulo={g.rotulo} opcoes={g.opcoes} escolhidos={filtros.valores[g.chave] ?? []} mudar={(n) => filtros.mudar(g.chave, n)} />
        ))}
      {filtros.ativo && (
        <button type="button" onClick={filtros.limpar} className="rounded-full px-2 py-1 text-xs font-semibold text-muted hover:text-foreground">
          Limpar filtros
        </button>
      )}
      <span className="ml-auto text-xs tabular-nums text-muted">{filtros.ativo ? `${visiveis} de ${total}` : total}</span>
    </div>
  )
}

// Para listas feitas no servidor: cada linha tem data-linha, data-pesquisa
// (texto) e data-f-<chave> (valores separados por "|"). Esconde no ecrã as
// que não passam. As linhas procuram-se dentro de [data-lista="<lista>"].
export function FiltrosDaLista({
  lista,
  grupos,
  procurar,
  className,
}: {
  lista: string
  grupos: GrupoFiltro[]
  procurar?: string
  className?: string
}) {
  const filtros = useFiltros()
  const [contagem, setContagem] = useState({ visiveis: 0, total: 0 })
  const { valores, palavras } = filtros

  useEffect(() => {
    const linhas = document.querySelectorAll<HTMLElement>(`[data-lista="${lista}"] [data-linha]`)
    let n = 0
    linhas.forEach((el) => {
      const daLinha: Record<string, string[]> = {}
      for (const g of grupos) daLinha[g.chave] = (el.getAttribute(`data-f-${g.chave}`) ?? '').split('|')
      const passa = passaFiltro(valores, palavras, daLinha, el.dataset.pesquisa ?? el.textContent ?? '')
      el.hidden = !passa
      if (passa) n++
    })
    // Blocos (ex.: uma categoria) que ficam sem nenhuma linha à vista.
    document.querySelectorAll<HTMLElement>(`[data-lista="${lista}"] [data-bloco]`).forEach((b) => {
      b.hidden = !b.querySelector('[data-linha]:not([hidden])')
    })
    const id = requestAnimationFrame(() => setContagem({ visiveis: n, total: linhas.length }))
    return () => cancelAnimationFrame(id)
  }, [lista, grupos, valores, palavras])

  return <FiltrosEscolha grupos={grupos} filtros={filtros} visiveis={contagem.visiveis} total={contagem.total} procurar={procurar} className={className} />
}
