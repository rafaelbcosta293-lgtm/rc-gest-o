'use client'

import { useEffect, useRef, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { RotateCw } from 'lucide-react'

// Distância (já com o elástico) a partir da qual largar atualiza a página.
const LIMIAR = 70
// Elástico como no iOS: quanto mais se puxa, menos anda.
const elastico = (x: number, limite = 260) => (1 - 1 / ((x * 0.55) / limite + 1)) * limite
// Posição de repouso: logo abaixo do cabeçalho, sem passar por cima dele.
const ESCONDIDA = -12
// Enquanto atualiza, a página fica este tanto mais abaixo (a pílula fica no espaço).
const SEGURA = 60

// A página desce com o dedo, como no iPhone. O "transform" sai no fim
// (senão o <main> passava a prender os elementos "fixed" lá de dentro).
function moverPagina(y: number, animar: boolean) {
  const m = document.querySelector('main')
  if (!m) return
  if (!animar) {
    m.style.transition = 'none'
    m.style.transform = y > 0 ? `translateY(${y}px)` : ''
    return
  }
  m.style.transition = 'transform 320ms var(--mola)'
  m.style.transform = `translateY(${y}px)`
  if (y === 0) {
    const fim = () => {
      m.removeEventListener('transitionend', fim)
      if (m.style.transform === 'translateY(0px)') {
        m.style.transform = ''
        m.style.transition = ''
      }
    }
    m.addEventListener('transitionend', fim)
    setTimeout(fim, 400)
  }
}

// Puxar para atualizar, só na app instalada no ecrã principal (no browser
// já existe o do próprio browser; na app, o elástico da página está
// desligado em app/globals.css). Com a página no topo, puxar para baixo
// faz descer a página e, no espaço que abre, uma pílula de vidro com uma
// seta que roda conforme a distância; largada depois do limiar, a página atualiza e a seta gira
// até acabar. Não funciona com uma folha aberta, com o vídeo em ecrã
// inteiro, nem quando o sistema interrompe o toque.
export default function PuxarParaAtualizar() {
  const router = useRouter()
  const [aAtualizar, iniciar] = useTransition()
  const pilula = useRef<HTMLDivElement>(null)
  const icone = useRef<HTMLSpanElement>(null)
  const aAtualizarRef = useRef(false)

  useEffect(() => {
    aAtualizarRef.current = aAtualizar
    if (!aAtualizar) esconder(pilula.current)
  }, [aAtualizar])

  useEffect(() => {
    if (!window.matchMedia('(display-mode: standalone)').matches) return
    let y0: number | null = null
    let x0 = 0
    let d = 0
    let puxar = false
    let recurso: ReturnType<typeof setTimeout> | null = null

    const pos = (dist: number) => {
      const p = pilula.current
      const i = icone.current
      if (!p || !i) return
      p.style.transition = 'none'
      p.style.visibility = 'visible'
      p.style.transform = `translate(-50%, ${Math.max(ESCONDIDA, Math.min(dist, LIMIAR + 30) - 48)}px)`
      p.style.opacity = String(Math.min(1, dist / (LIMIAR * 0.6)))
      i.style.transform = `rotate(${(dist / LIMIAR) * 300}deg)`
      i.style.opacity = dist >= LIMIAR ? '1' : '0.6'
      moverPagina(dist, false)
    }

    // Algo à frente da página (folha, vídeo em ecrã inteiro) tranca o scroll.
    const bloqueado = (alvo: EventTarget | null) =>
      document.body.style.overflow === 'hidden' ||
      document.documentElement.style.overflow === 'hidden' ||
      (alvo instanceof Element && !!alvo.closest('[role="dialog"], [data-sem-puxar]'))

    const parar = () => {
      window.removeEventListener('touchmove', aoMexer)
      y0 = null
      puxar = false
    }

    const aoTocar = (e: TouchEvent) => {
      if (aAtualizarRef.current || window.scrollY > 0 || e.touches.length !== 1 || bloqueado(e.target)) return
      y0 = e.touches[0].clientY
      x0 = e.touches[0].clientX
      d = 0
      puxar = false
      // Só aqui se ouve o deslizar (não passivo), para não atrasar o scroll normal.
      window.addEventListener('touchmove', aoMexer, { passive: false })
    }
    const aoMexer = (e: TouchEvent) => {
      if (y0 == null) return
      const dy = e.touches[0].clientY - y0
      const dx = e.touches[0].clientX - x0
      if (!puxar) {
        // Só começa com um gesto claramente para baixo, com a página no topo.
        if (Math.abs(dy) < 8 && Math.abs(dx) < 8) return
        if (dy <= 0 || Math.abs(dx) > dy || window.scrollY > 0) {
          parar()
          return
        }
        puxar = true
      }
      if (e.cancelable) e.preventDefault()
      d = elastico(Math.max(0, dy))
      pos(d)
    }
    const aoLargar = () => {
      const puxava = puxar
      parar()
      if (!puxava) return
      if (d >= LIMIAR) {
        const p = pilula.current
        if (p) {
          p.style.transition = 'transform 300ms var(--mola), opacity 200ms'
          p.style.transform = `translate(-50%, ${SEGURA - 50}px)`
          p.style.opacity = '1'
        }
        moverPagina(SEGURA, true)
        if (icone.current) icone.current.style.transform = ''
        iniciar(() => router.refresh())
        // Se a atualização acabar sem nunca ficar "pendente", a pílula não fica presa.
        if (recurso) clearTimeout(recurso)
        recurso = setTimeout(() => {
          if (!aAtualizarRef.current) esconder(pilula.current)
        }, 600)
        return
      }
      esconder(pilula.current)
    }
    // Toque interrompido pelo sistema: desiste, nunca atualiza.
    const aoCancelar = () => {
      const puxava = puxar
      parar()
      if (puxava) esconder(pilula.current)
    }

    window.addEventListener('touchstart', aoTocar, { passive: true })
    window.addEventListener('touchend', aoLargar)
    window.addEventListener('touchcancel', aoCancelar)
    return () => {
      if (recurso) clearTimeout(recurso)
      window.removeEventListener('touchstart', aoTocar)
      window.removeEventListener('touchmove', aoMexer)
      window.removeEventListener('touchend', aoLargar)
      window.removeEventListener('touchcancel', aoCancelar)
    }
  }, [router])

  return (
    <div
      ref={pilula}
      role="status"
      className="vidro-pilula pointer-events-none fixed top-[calc(env(safe-area-inset-top)+3.5rem)] left-1/2 z-40 grid h-10 w-10 place-items-center rounded-full text-foreground"
      style={{ transform: `translate(-50%, ${ESCONDIDA}px)`, opacity: 0, visibility: 'hidden' }}
    >
      <span ref={icone} className="grid place-items-center">
        <RotateCw className={`h-[1.1rem] w-[1.1rem] ${aAtualizar ? 'animate-spin' : ''}`} strokeWidth={2.2} />
      </span>
      {aAtualizar && <span className="sr-only">A atualizar…</span>}
    </div>
  )
}

// Volta a subir e esbate-se; no fim fica escondida (sem custo de desfoque).
function esconder(p: HTMLDivElement | null) {
  if (!p || p.style.visibility === 'hidden') return
  moverPagina(0, true)
  p.style.transition = 'transform 300ms var(--mola), opacity 200ms, visibility 0s 300ms'
  p.style.transform = `translate(-50%, ${ESCONDIDA}px)`
  p.style.opacity = '0'
  p.style.visibility = 'hidden'
}
