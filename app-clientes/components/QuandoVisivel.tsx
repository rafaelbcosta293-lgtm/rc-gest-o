'use client'

import { useEffect, useRef } from 'react'

// Marca o elemento com data-visivel="sim" quando entra no ecrã, para a
// animação de um gráfico começar só quando o cliente o vê. Por omissão é
// uma vez; com `repetir` volta a "nao" quando sai do ecrã (as ilustrações
// da montra só se mexem enquanto se veem) e fica com data-visto="sim"
// desde a primeira vez (o reflexo passa uma vez só). Sem
// IntersectionObserver, fica logo visível. As regras estão em app/globals.css.
export default function QuandoVisivel({ className = '', repetir = false, children }: { className?: string; repetir?: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === 'undefined') {
      el.dataset.visivel = 'sim'
      el.dataset.visto = 'sim'
      return
    }
    const io = new IntersectionObserver(
      (entradas) => {
        const dentro = entradas.some((e) => e.isIntersecting)
        if (dentro) {
          el.dataset.visivel = 'sim'
          el.dataset.visto = 'sim'
          if (!repetir) io.disconnect()
        } else if (repetir) {
          el.dataset.visivel = 'nao'
        }
      },
      { threshold: 0.35 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [repetir])

  return (
    <div ref={ref} className={className} data-visivel="nao">
      {children}
    </div>
  )
}
