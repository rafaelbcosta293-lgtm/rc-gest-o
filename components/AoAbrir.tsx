'use client'

import { useLinkStatus } from 'next/link'
import { ArrowRight } from 'lucide-react'

// O "Entrar →" dos cartões da escolha de estúdio (30 dez 2026): mal se
// toca, passa a "A abrir…" com uma rodinha, enquanto a página é preparada.
// Tem de ficar dentro do <Link> (lê o estado desse link).
export default function EntrarAoAbrir() {
  const { pending } = useLinkStatus()
  return pending ? (
    <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-foreground" role="status">
      <span className="rc-roda h-4 w-4" aria-hidden />
      A abrir…
    </span>
  ) : (
    <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-foreground transition-transform group-hover:translate-x-0.5">
      Entrar <ArrowRight className="h-4 w-4" />
    </span>
  )
}
