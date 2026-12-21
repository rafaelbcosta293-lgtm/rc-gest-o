'use client'

import { useLayoutEffect, useRef } from 'react'

// A pastilha branca de um controlo segmentado (Dia · Semana · Mês…)
// desliza até à opção escolhida, em vez de saltar (guia visual do dono,
// 21 dez 2026). Põe-se dentro de um ".barra-segmento": segue a opção
// ativa (aria-current, aria-pressed ou .ativo) e, ao tocar noutra,
// desliza logo, sem esperar que a página nova chegue. As regras de
// aspeto estão em app/globals.css.
const ATIVO = '.barra-item[aria-current="page"], .barra-item[aria-pressed="true"], .barra-item.ativo'

export default function IndicadorSegmento() {
  const ref = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const ind = ref.current
    const grupo = ind?.parentElement
    if (!ind || !grupo) return

    const por = (alvo: Element | null, animar: boolean) => {
      if (!(alvo instanceof HTMLElement)) {
        ind.style.opacity = '0'
        return
      }
      if (!animar) ind.style.transition = 'none'
      ind.style.opacity = '1'
      ind.style.width = `${alvo.offsetWidth}px`
      ind.style.transform = `translateX(${alvo.offsetLeft}px)`
      if (!animar) {
        void ind.offsetWidth
        ind.style.transition = ''
      }
    }

    grupo.classList.add('com-indicador')
    por(grupo.querySelector(ATIVO), false)

    const aoTocar = (e: Event) => {
      const item = (e.target as Element | null)?.closest('.barra-item')
      if (item && grupo.contains(item) && !item.hasAttribute('disabled')) por(item, true)
    }
    const mudou = new MutationObserver(() => por(grupo.querySelector(ATIVO), true))
    mudou.observe(grupo, { subtree: true, attributes: true, attributeFilter: ['aria-current', 'aria-pressed', 'class'] })
    const tamanho = new ResizeObserver(() => por(grupo.querySelector(ATIVO), false))
    tamanho.observe(grupo)
    grupo.addEventListener('click', aoTocar)
    return () => {
      grupo.removeEventListener('click', aoTocar)
      mudou.disconnect()
      tamanho.disconnect()
      grupo.classList.remove('com-indicador')
    }
  }, [])

  return <span ref={ref} aria-hidden className="indicador-segmento" style={{ opacity: 0 }} />
}
