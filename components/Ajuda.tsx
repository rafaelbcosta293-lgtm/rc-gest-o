import type { ReactNode } from 'react'
import { CircleHelp } from 'lucide-react'

// Explicação de como um ecrã funciona, recolhida por omissão: quem já
// sabe não tem de a ler todos os dias, quem precisa abre com um toque.
export default function Ajuda({
  titulo = 'Como funciona',
  children,
  className = '',
}: {
  titulo?: string
  children: ReactNode
  className?: string
}) {
  return (
    <details className={`abre-suave text-xs text-muted ${className}`}>
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 py-1 font-medium hover:text-foreground [&::-webkit-details-marker]:hidden">
        <CircleHelp className="h-3.5 w-3.5" /> {titulo}
      </summary>
      <p className="mt-1 max-w-3xl leading-relaxed">{children}</p>
    </details>
  )
}
