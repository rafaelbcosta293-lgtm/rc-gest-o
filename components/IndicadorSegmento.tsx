'use client'

import { useLayoutEffect, useRef } from 'react'

// A pastilha branca de um controlo segmentado (Dia · Semana · Mês…)
// desliza até à opção escolhida, em vez de saltar (guia visual do dono,
// 21 dez 2026). Põe-se dentro de um ".barra-segmento": segue a opção
// ativa (aria-current, aria-pressed ou .ativo) e, ao tocar noutra,
// desliza logo, sem esperar que a página nova chegue. As regras de
// aspeto estão em app/globals.css.
//
// Também serve a "gota" de vidro da barra de baixo e a pílula dourada da
// barra de cima (Liquid Glass, 28 dez 2026): aí muda-se o que conta como
// ativo (`seletor`), o que se pode tocar (`alvoToque`), a classe da
// pastilha e, quando as opções não têm todas a mesma altura, também a
// posição vertical (`vertical`).
const ATIVO = '.barra-item[aria-current="page"], .barra-item[aria-pressed="true"], .barra-item.ativo'

export default function IndicadorSegmento({
  seletor = ATIVO,
  alvoToque = '.barra-item',
  classe = 'indicador-segmento',
  vertical = false,
}: {
  seletor?: string
  /** null: só muda quando a página muda (não ao tocar). */
  alvoToque?: string | null
  classe?: string
  vertical?: boolean
} = {}) {
  const ref = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    const ind = ref.current
    const grupo = ind?.parentElement
    if (!ind || !grupo) return

    // A primeira opção ativa que está à vista (no telemóvel há opções
    // escondidas, com largura 0).
    const ativo = () => Array.from(grupo.querySelectorAll(seletor)).find((el) => el instanceof HTMLElement && el.offsetWidth > 0) ?? null

    const por = (alvo: Element | null, animar: boolean) => {
      if (!(alvo instanceof HTMLElement)) {
        ind.style.opacity = '0'
        return
      }
      // Vinda do nada (não havia opção ativa): aparece logo no sítio.
      if (ind.style.opacity === '0') animar = false
      let x = alvo.offsetLeft
      let y = alvo.offsetTop
      if (alvo.offsetParent !== grupo) {
        // A opção está dentro de outra caixa posicionada: posição medida
        // no ecrã e passada para as medidas do grupo (que pode estar
        // encolhido com "scale", como a barra de cima).
        const g = grupo.getBoundingClientRect()
        const a = alvo.getBoundingClientRect()
        const escala = grupo.offsetWidth ? g.width / grupo.offsetWidth || 1 : 1
        x = (a.left - g.left) / escala - grupo.clientLeft + grupo.scrollLeft
        y = (a.top - g.top) / escala - grupo.clientTop + grupo.scrollTop
      }
      if (!animar) ind.style.transition = 'none'
      ind.style.opacity = '1'
      ind.style.width = `${alvo.offsetWidth}px`
      if (vertical) ind.style.height = `${alvo.offsetHeight}px`
      ind.style.transform = vertical ? `translate(${x}px, ${y}px)` : `translateX(${x}px)`
      if (!animar) {
        void ind.offsetWidth
        ind.style.transition = ''
      }
    }

    grupo.classList.add('com-indicador')
    por(ativo(), false)

    const aoTocar = (e: Event) => {
      if (!alvoToque) return
      const item = (e.target as Element | null)?.closest(alvoToque)
      if (item && grupo.contains(item) && !item.hasAttribute('disabled')) por(item, true)
    }
    const mudou = new MutationObserver(() => por(ativo(), true))
    mudou.observe(grupo, { subtree: true, attributes: true, attributeFilter: ['aria-current', 'aria-pressed', 'class', 'data-ativo', 'data-pilula'] })
    const tamanho = new ResizeObserver(() => por(ativo(), false))
    tamanho.observe(grupo)
    grupo.addEventListener('click', aoTocar)
    return () => {
      grupo.removeEventListener('click', aoTocar)
      mudou.disconnect()
      tamanho.disconnect()
      grupo.classList.remove('com-indicador')
    }
  }, [seletor, alvoToque, vertical])

  return <span ref={ref} aria-hidden className={classe} style={{ opacity: 0 }} />
}
