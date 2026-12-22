'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Maximize2, X } from 'lucide-react'

// Painel que desliza da direita por cima da página atual (fichas abertas
// sem sair da lista). Fechar = voltar atrás no histórico, por isso o botão
// "voltar" do browser e do telemóvel também o fecha.
//
// O painel não tem transform nem backdrop-filter em repouso: as janelas e
// confirmações dentro da ficha são "position: fixed" e têm de continuar a
// ocupar o ecrã todo (ver docs/notas/aspeto.md).
export default function PainelLateral({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [aSair, setASair] = useState(false)
  const painel = useRef<HTMLDivElement>(null)

  const fechar = useCallback(() => {
    if (aSair) return
    setASair(true)
    const reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.setTimeout(() => router.back(), reduzir ? 0 : 200)
  }, [aSair, router])

  useEffect(() => {
    painel.current?.focus({ preventScroll: true })
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // Se houver uma janela ou confirmação aberta por cima, o Esc é dela.
      if (document.querySelectorAll('[role="dialog"], [role="alertdialog"]').length > 1) return
      fechar()
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [fechar])

  return (
    <div className={`painel-lateral fixed inset-0 z-[55] ${aSair ? 'a-sair pointer-events-none' : ''}`}>
      <div className="painel-lateral-fundo absolute inset-0 bg-black/25" onClick={fechar} aria-hidden />
      <div
        ref={painel}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        tabIndex={-1}
        className="painel-lateral-caixa absolute inset-y-0 right-0 flex w-full flex-col overflow-y-auto overscroll-contain bg-background shadow-pop outline-none lg:w-[min(760px,62vw)] lg:rounded-l-3xl"
      >
        <div className="sticky top-0 z-20 flex items-center gap-1 border-b border-border-subtle bg-background/80 px-3 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))] backdrop-blur-xl lg:pt-2">
          <span className="min-w-0 flex-1 truncate px-1 text-sm font-semibold text-muted">{titulo}</span>
          {/* Abrir como página: recarrega o mesmo endereço, que fora da
              navegação interna mostra a ficha em página inteira. */}
          <a
            href={pathname}
            title="Abrir em página inteira"
            aria-label="Abrir em página inteira"
            className="hidden rounded-full p-2 text-muted hover:bg-brand/[.07] hover:text-foreground lg:flex"
          >
            <Maximize2 className="h-[18px] w-[18px]" strokeWidth={2.25} />
          </a>
          <button
            type="button"
            onClick={fechar}
            title="Fechar"
            aria-label="Fechar"
            className="flex rounded-full p-2 text-muted hover:bg-brand/[.07] hover:text-foreground pointer-coarse:p-[11px]"
          >
            <X className="h-5 w-5" strokeWidth={2.25} />
          </button>
        </div>
        <div className="min-w-0 flex-1 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>
  )
}
