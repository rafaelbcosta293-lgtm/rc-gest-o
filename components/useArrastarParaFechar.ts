'use client'

import { useCallback, useRef } from 'react'

// Curva das folhas do iOS: arranca depressa e assenta devagar.
export const CURVA_IOS = 'cubic-bezier(0.32, 0.72, 0, 1)'
// Antes de começar a arrastar, o dedo tem de andar isto (assim um toque
// num botão continua a ser só um toque).
const LIMIAR = 10

// Arrastar uma folha para baixo para a fechar, como no iPhone: segue o
// dedo (1:1), resiste se puxada para cima, fecha se for largada a meio
// caminho ou com um gesto rápido, e volta ao sítio se não. Os eventos vão
// na pega da folha (a barrinha e o título); o conteúdo continua a deslizar
// normalmente. Devolve as referências a pôr na folha (painel) e no fundo
// escurecido, e os eventos a pôr na pega.
export function useArrastarParaFechar<P extends HTMLElement, F extends HTMLElement>(aoFechar: () => void) {
  const painel = useRef<P>(null)
  const fundo = useRef<F>(null)
  const arrasto = useRef<{ id: number; y0: number; y: number; t: number; v: number; ativo: boolean; arrastou: boolean } | null>(null)

  function mover(y: number) {
    const p = painel.current
    if (!p) return
    const altura = p.offsetHeight || 1
    const d = y >= 0 ? y : -((0.55 * -y * 120) / (120 + 0.55 * -y))
    p.style.transform = `translateY(${d}px)`
    if (fundo.current) fundo.current.style.opacity = String(Math.max(0, 1 - Math.max(0, d) / altura))
  }

  function onPointerDown(e: React.PointerEvent) {
    if (e.button !== 0) return
    if ((e.target as HTMLElement).closest('input, textarea, select')) return
    arrasto.current = { id: e.pointerId, y0: e.clientY, y: e.clientY, t: e.timeStamp, v: 0, ativo: false, arrastou: false }
  }

  function onPointerMove(e: React.PointerEvent) {
    const a = arrasto.current
    if (!a || a.id !== e.pointerId) return
    if (!a.ativo) {
      if (Math.abs(e.clientY - a.y0) < LIMIAR) return
      a.ativo = true
      a.arrastou = true
      a.y0 = e.clientY
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      if (painel.current) painel.current.style.transition = 'none'
      if (fundo.current) fundo.current.style.transition = 'none'
    }
    const dt = e.timeStamp - a.t
    if (dt > 0) a.v = 0.8 * ((e.clientY - a.y) / dt) + 0.2 * a.v
    a.y = e.clientY
    a.t = e.timeStamp
    mover(e.clientY - a.y0)
  }

  function onPointerUp(e: React.PointerEvent) {
    const a = arrasto.current
    if (!a || a.id !== e.pointerId) return
    if (!a.ativo) {
      arrasto.current = null
      return
    }
    a.ativo = false
    const p = painel.current
    const f = fundo.current
    if (!p) return
    const d = Math.max(0, e.clientY - a.y0)
    const altura = p.offsetHeight
    // Para onde a folha iria com o embalo do dedo.
    const projetado = d + a.v * 250
    if (projetado > altura / 2 || a.v > 0.5) {
      const ms = Math.max(140, Math.min(320, (altura - d) / Math.max(a.v, 1.2)))
      p.style.transition = `transform ${ms}ms ${CURVA_IOS}`
      p.style.transform = 'translateY(100%)'
      if (f) {
        f.style.transition = `opacity ${ms}ms`
        f.style.opacity = '0'
      }
      setTimeout(aoFechar, ms)
    } else {
      // Volta ao sítio com uma mola viva (um quase nada de ressalto), como
      // uma folha largada a meio no iPhone; sem a mola, a curva do iOS.
      p.style.transition = `transform 0.45s var(--mola-viva, ${CURVA_IOS})`
      p.style.transform = ''
      if (f) {
        f.style.transition = 'opacity 0.3s'
        f.style.opacity = ''
      }
    }
  }

  // Para quem abre e fecha a folha por botão: desce (sai) ou volta a subir.
  const descer = useCallback((ms: number) => {
    const p = painel.current
    const f = fundo.current
    if (p) {
      p.style.transition = `transform ${ms}ms ${CURVA_IOS}`
      p.style.transform = 'translateY(100%)'
    }
    if (f) {
      f.style.transition = `opacity ${ms}ms`
      f.style.opacity = '0'
    }
  }, [])
  const subir = useCallback(() => {
    const p = painel.current
    const f = fundo.current
    if (!p || !p.style.transform) return
    p.style.transition = `transform 0.5s ${CURVA_IOS}`
    p.style.transform = ''
    if (f) {
      f.style.transition = 'opacity 0.35s'
      f.style.opacity = ''
    }
  }, [])

  // Depois de um arrasto, o "clique" final não carrega no botão por baixo do dedo.
  function onClickCapture(e: React.MouseEvent) {
    if (arrasto.current?.arrastou) {
      e.preventDefault()
      e.stopPropagation()
    }
    arrasto.current = null
  }

  return { painel, fundo, descer, subir, pega: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onClickCapture } }
}
