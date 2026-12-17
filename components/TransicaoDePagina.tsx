'use client'

import { useLayoutEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'

const profundidade = (caminho: string) => caminho.split('/').filter(Boolean).length

// Movimento entre páginas, como no iPhone: entrar num detalhe (por
// exemplo, de Clientes para a ficha de um cliente) desliza da direita;
// voltar desliza da esquerda; trocar de separador não mexe. A animação
// não fica aplicada no fim (ver a nota sobre "both"/"forwards" em
// app/globals.css): só dura enquanto corre.
export default function TransicaoDePagina({ children }: { children: React.ReactNode }) {
  const caminho = usePathname()
  const fora = useRef<HTMLDivElement>(null)
  const dentro = useRef<HTMLDivElement>(null)
  const anterior = useRef(caminho)

  useLayoutEffect(() => {
    const antes = anterior.current
    anterior.current = caminho
    if (antes === caminho || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const sentido = Math.sign(profundidade(caminho) - profundidade(antes))
    if (sentido === 0 || !dentro.current || !fora.current) return
    const caixa = fora.current
    // Durante o deslize, o que sai de lado não cria barra de deslizar.
    caixa.style.overflowX = 'clip'
    const animacao = dentro.current.animate(
      [
        { transform: `translateX(${sentido * 36}px)`, opacity: 0.35 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 380, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }
    )
    const limpar = () => {
      caixa.style.overflowX = ''
    }
    animacao.onfinish = limpar
    animacao.oncancel = limpar
  }, [caminho])

  return (
    <div ref={fora}>
      <div ref={dentro} className="pagina-entra">
        {children}
      </div>
    </div>
  )
}
