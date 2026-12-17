'use client'

import { Search, X } from 'lucide-react'

// Campo de pesquisa das listas, igual em todo o lado e ao estilo do
// iPhone/iPad: arredondado, sem contorno, com a lupa à esquerda.
export default function CampoPesquisa({
  valor,
  aoMudar,
  placeholder = 'Procurar…',
  className = '',
}: {
  valor: string
  aoMudar: (valor: string) => void
  placeholder?: string
  className?: string
}) {
  return (
    <div className={`relative ${className}`}>
      <span className="pointer-events-none absolute inset-y-0 left-3 z-10 flex items-center text-zinc-500">
        <Search className="h-4 w-4" />
      </span>
      <input
        type="text"
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border-0 bg-white py-2.5 pr-10 pl-9 text-sm outline-none focus:ring-2 focus:ring-brand/60 pointer-coarse:text-base"
      />
      {/* Limpar a pesquisa (fica guardada ao voltar à lista — ver usePesquisaGuardada). */}
      {valor && (
        <button
          type="button"
          onClick={() => aoMudar('')}
          aria-label="Limpar a pesquisa"
          className="absolute inset-y-0 right-0 z-10 flex w-10 items-center justify-center text-zinc-400 hover:text-zinc-600"
        >
          <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-zinc-400 text-white">
            <X className="h-3 w-3" strokeWidth={3} />
          </span>
        </button>
      )}
    </div>
  )
}
