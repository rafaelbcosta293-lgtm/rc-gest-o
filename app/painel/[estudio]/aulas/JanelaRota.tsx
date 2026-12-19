'use client'

import { useRouter } from 'next/navigation'
import { X } from 'lucide-react'
import MolduraJanela from '@/components/janela/MolduraJanela'

// Uma janela que existe enquanto o endereço a pede (ex.: ?nova=aula).
// Fechar volta ao endereço sem ela; o formulário lá dentro, ao gravar,
// também volta para lá (campo "voltar"), por isso fecha sozinha.
export default function JanelaRota({
  titulo,
  fecharHref,
  largura = 'max-w-xl',
  children,
}: {
  titulo: string
  fecharHref: string
  largura?: string
  children: React.ReactNode
}) {
  const router = useRouter()
  const fechar = () => router.replace(fecharHref, { scroll: false })
  return (
    <MolduraJanela titulo={titulo} largura={largura} aoFechar={fechar}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-foreground">{titulo}</h2>
        <button
          type="button"
          onClick={fechar}
          aria-label="Fechar"
          className="flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-foreground/[.08] hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      {children}
    </MolduraJanela>
  )
}
