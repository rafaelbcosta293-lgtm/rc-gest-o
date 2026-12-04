'use client'

import { Search } from 'lucide-react'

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
        className="w-full rounded-xl border-0 bg-white py-2.5 pr-3.5 pl-9 text-sm outline-none focus:ring-2 focus:ring-brand/60 pointer-coarse:text-base"
      />
    </div>
  )
}
