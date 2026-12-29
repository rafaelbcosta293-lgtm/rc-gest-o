'use client'

import { Suspense, useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { RAIZES, separadorDe } from './Navegacao'

// Profundidade de uma página: as raízes dos separadores contam 0; as outras
// contam os segmentos do caminho; um plano aberto (/plano?p=…) conta mais um.
function profundidade(caminho: string, comPlano: boolean) {
  const base = RAIZES.includes(caminho) ? 0 : caminho.split('/').filter(Boolean).length
  return base + (comPlano ? 1 : 0)
}

type Sitio = { caminho: string; fundo: number }

// Movimento entre páginas, como no iPhone (o mesmo da gestão): entrar num
// detalhe (um plano, um vídeo, a Nutrição) desliza da direita; voltar
// desliza da esquerda; trocar de separador não mexe. A animação não fica
// aplicada no fim (nunca "both" nem "forwards"): só dura enquanto corre.
// Com "Reduzir movimento", é só um esbater curto.
export default function TransicaoDePagina({ children }: { children: React.ReactNode }) {
  const fora = useRef<HTMLDivElement>(null)
  const dentro = useRef<HTMLDivElement>(null)

  // Espera pendente pela página verdadeira (ver abaixo); cancela-se na navegação seguinte.
  const espera = useRef<(() => void) | null>(null)

  // A cascata de entrada (.rc-cascata) só corre na primeira página da visita.
  useEffect(() => {
    const t = setTimeout(() => {
      document.documentElement.dataset.entrou = '1'
    }, 900)
    return () => clearTimeout(t)
  }, [])

  const animar = useCallback((sentido: number) => {
    const caixa = fora.current
    const pagina = dentro.current
    if (!caixa || !pagina) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      pagina.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' })
      return
    }
    // Durante o deslize, o que sai de lado não cria barra de deslizar.
    caixa.style.overflowX = 'clip'
    const animacao = pagina.animate(
      [
        { transform: `translateX(${sentido * 36}px)`, opacity: 0.35 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 380, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' },
    )
    const limpar = () => {
      caixa.style.overflowX = ''
    }
    animacao.onfinish = limpar
    animacao.oncancel = limpar
  }, [])

  const mudou = useCallback(
    (antes: Sitio, agora: Sitio) => {
      espera.current?.()
      espera.current = null
      const pagina = dentro.current
      if (!pagina) return
      const sentido = Math.sign(agora.fundo - antes.fundo)
      const outroSeparador = separadorDe(antes.caminho) !== separadorDe(agora.caminho)
      // Trocar de separador é imediato; entrar num detalhe vindo de outro separador desliza.
      if (sentido === 0 || (outroSeparador && sentido < 0)) return
      // As páginas leem dados no servidor: primeiro aparece o esqueleto
      // (loading.tsx) e só depois a página. O movimento espera pela página,
      // para não se gastar no esqueleto (desiste ao fim de 3 s).
      const aCarregar = () => !!pagina.querySelector('.esqueleto-pagina')
      if (!aCarregar()) {
        animar(sentido)
        return
      }
      const vigia = new MutationObserver(() => {
        if (aCarregar()) return
        parar()
        animar(sentido)
      })
      const limite = setTimeout(() => parar(), 3000)
      const parar = () => {
        vigia.disconnect()
        clearTimeout(limite)
        if (espera.current === parar) espera.current = null
      }
      vigia.observe(pagina, { childList: true, subtree: true })
      espera.current = parar
    },
    [animar],
  )

  return (
    <div ref={fora}>
      {/* Só o vigia espera pelos parâmetros do endereço; a página nunca. */}
      <Suspense fallback={null}>
        <Vigia aoMudar={mudou} />
      </Suspense>
      <div ref={dentro}>{children}</div>
    </div>
  )
}

// Repara em cada mudança de página, também quando só muda o "?p=" (o
// layout não volta a montar nesse caso).
function Vigia({ aoMudar }: { aoMudar: (antes: Sitio, agora: Sitio) => void }) {
  const caminho = usePathname()
  const comPlano = useSearchParams().has('p')
  const anterior = useRef<Sitio | null>(null)

  useLayoutEffect(() => {
    const agora = { caminho: `${caminho}${comPlano ? '?p' : ''}`, fundo: profundidade(caminho, comPlano) }
    const antes = anterior.current
    anterior.current = agora
    if (antes && antes.caminho !== agora.caminho) aoMudar({ ...antes, caminho: antes.caminho.replace('?p', '') }, { ...agora, caminho })
  }, [caminho, comPlano, aoMudar])

  return null
}
