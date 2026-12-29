'use client'

import { useLayoutEffect, useRef } from 'react'

// A pastilha de uma barra de opções (separadores, Lista · Semana · Mês,
// MB Way · Dinheiro) desliza até à opção escolhida, em vez de saltar. É a
// mesma ideia do IndicadorSegmento da gestão. Põe-se dentro do elemento
// que agrupa as opções; cada opção leva `data-pastilha-item` e a escolhida
// `data-ativo="true"`. Ao tocar noutra, desliza logo, sem esperar que a
// página nova chegue. O aspeto está em app/globals.css (.com-pastilha).
const ITEM = '[data-pastilha-item]'
const ATIVO = '[data-pastilha-item][data-ativo="true"]'

// Numa lista (<ul>), a pastilha também tem de ser um <li>: `como="li"`.
export default function Pastilha({ className = '', como = 'span' }: { className?: string; como?: 'span' | 'li' }) {
  const ref = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const pastilha = ref.current
    const grupo = pastilha?.parentElement
    if (!pastilha || !grupo) return

    const por = (alvo: Element | null, animar: boolean) => {
      if (!(alvo instanceof HTMLElement)) {
        pastilha.style.opacity = '0'
        return
      }
      // A posição conta a partir do grupo, mesmo que a opção esteja dentro de um <li>.
      // Se estava escondida (nada escolhido), aparece já no sítio, sem deslizar.
      if (pastilha.style.opacity === '0') animar = false
      const g = grupo.getBoundingClientRect()
      const a = alvo.getBoundingClientRect()
      if (!animar) pastilha.style.transition = 'none'
      pastilha.style.opacity = '1'
      pastilha.style.width = `${a.width}px`
      pastilha.style.transform = `translateX(${a.left - g.left - grupo.clientLeft}px)`
      if (!animar) {
        void pastilha.offsetWidth
        pastilha.style.transition = ''
      }
    }

    grupo.classList.add('com-pastilha')
    por(grupo.querySelector(ATIVO), false)
    grupo.classList.add('pastilha-pronta')

    // Se a opção tocada não chegar a ficar escolhida (navegação cancelada),
    // a pastilha volta à que está escolhida.
    let repor: ReturnType<typeof setTimeout> | null = null
    const aoTocar = (e: Event) => {
      const item = (e.target as Element | null)?.closest(ITEM)
      if (!item || !grupo.contains(item) || item.hasAttribute('disabled')) return
      por(item, true)
      if (repor) clearTimeout(repor)
      repor = setTimeout(() => por(grupo.querySelector(ATIVO), true), 1500)
    }
    // Também quando aparecem ou saem opções (o separador "Planos").
    const mudou = new MutationObserver(() => por(grupo.querySelector(ATIVO), true))
    mudou.observe(grupo, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-ativo'] })
    const tamanho = new ResizeObserver(() => por(grupo.querySelector(ATIVO), false))
    tamanho.observe(grupo)
    grupo.addEventListener('click', aoTocar)
    return () => {
      if (repor) clearTimeout(repor)
      grupo.removeEventListener('click', aoTocar)
      mudou.disconnect()
      tamanho.disconnect()
      grupo.classList.remove('com-pastilha', 'pastilha-pronta')
    }
  }, [])

  const Elemento = como
  return <Elemento ref={ref as React.RefObject<never>} aria-hidden className={`pastilha ${className}`} style={{ opacity: 0 }} />
}
