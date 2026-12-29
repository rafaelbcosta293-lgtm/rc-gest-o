'use client'

import { useLayoutEffect, useRef } from 'react'

// Marca no <html> que um pedido acabou de ser aceite (BotaoPedido chama
// isto antes de atualizar a página). Assim o novo estado ("Reservada")
// entra com um salto só nessa vez, e não em cada visita à página.
export function marcarConfirmado(chave: string) {
  document.documentElement.dataset.confirmado = chave
}

// O que aparece quando um pedido é aceite: surge com um salto pequeno e a
// linha à volta acende-se a dourado por um instante. Sem estado aplicado
// no fim (animações WAAPI sem "fill"). Com "Reduzir movimento", nada.
export default function AoConfirmar({ chave, children }: { chave: string; children: React.ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const h = document.documentElement
    const el = ref.current
    if (!el || h.dataset.confirmado !== chave) return
    delete h.dataset.confirmado
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    el.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' })
    const linha = el.closest('li')
    const ouro = getComputedStyle(h).getPropertyValue('--brand').trim() || '#d9b96a'
    linha?.animate([{ boxShadow: `inset 0 0 0 2px ${ouro}` }, { boxShadow: 'inset 0 0 0 0 transparent' }], { duration: 1100, easing: 'ease-out' })
  }, [chave])

  return (
    <span ref={ref} className="inline-flex">
      {children}
    </span>
  )
}
