'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

// Curva das folhas do iOS: arranca depressa e assenta devagar.
const CURVA = 'cubic-bezier(0.32, 0.72, 0, 1)'
const SAIDA_MS = 320
// Antes de começar a arrastar, o dedo tem de andar isto (assim um toque num
// botão da folha continua a ser só um toque).
const LIMIAR = 10

// Folha que sobe do fundo do ecrã (confirmações e pequenos formulários),
// em vez das janelas de aviso do browser. Vai direta para o fim da página,
// para não herdar a cor nem o movimento do cartão onde está o botão.
// Como no iPhone: segue o dedo para baixo (1:1), resiste se puxada para
// cima, fecha se for largada a meio caminho ou com um gesto rápido, e sai
// pelo mesmo caminho por onde entrou.
export default function Folha({ titulo, aberta, aoFechar, children }: { titulo: string; aberta: boolean; aoFechar: () => void; children: React.ReactNode }) {
  const [montada, setMontada] = useState(aberta)
  const [aSair, setASair] = useState(false)
  // Abrir de novo durante a saída, ou fechar: muda o estado já neste render.
  if (aberta && (!montada || aSair)) {
    setMontada(true)
    setASair(false)
  }
  if (!aberta && montada && !aSair) setASair(true)

  const painel = useRef<HTMLDivElement>(null)
  const fundo = useRef<HTMLButtonElement>(null)
  const corpo = useRef<HTMLDivElement>(null)
  const caixa = useRef<HTMLDivElement>(null)
  // Conteúdo mais alto do que o ecrã (iPhone pequeno, teclado aberto): desliza
  // por dentro e a folha só se arrasta pela pega e pelo título.
  const [rola, setRola] = useState(false)
  const arrasto = useRef<{ id: number; y0: number; y: number; t: number; v: number; ativo: boolean; arrastou: boolean } | null>(null)

  useEffect(() => {
    if (!aberta) return
    const aoTeclar = (e: KeyboardEvent) => e.key === 'Escape' && aoFechar()
    document.addEventListener('keydown', aoTeclar)
    const anterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', aoTeclar)
      document.body.style.overflow = anterior
    }
  }, [aberta, aoFechar])

  // O foco entra na folha ao abrir e volta ao botão que a abriu ao fechar.
  useEffect(() => {
    if (!montada) return
    const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null
    painel.current?.focus({ preventScroll: true })
    return () => {
      if (antes?.isConnected) antes.focus({ preventScroll: true })
    }
  }, [montada])

  // Teclado aberto no iPhone: o "100dvh" não encolhe, só a área visível
  // (visualViewport). A folha sobe acima do teclado e fica com a altura que
  // sobra; se não couber, passa a deslizar por dentro.
  useEffect(() => {
    const vv = window.visualViewport
    const c = caixa.current
    if (!montada || !vv || !c) return
    const medir = () => {
      c.style.setProperty('--vv-altura', `${vv.height}px`)
      c.style.setProperty('--teclado', `${Math.max(0, window.innerHeight - vv.height - vv.offsetTop)}px`)
    }
    medir()
    vv.addEventListener('resize', medir)
    vv.addEventListener('scroll', medir)
    return () => {
      vv.removeEventListener('resize', medir)
      vv.removeEventListener('scroll', medir)
    }
  }, [montada])

  useEffect(() => {
    const c = corpo.current
    if (!montada || !c) return
    const medir = () => setRola(c.scrollHeight > c.clientHeight + 1)
    medir()
    const r = new ResizeObserver(medir)
    r.observe(c)
    if (c.firstElementChild) r.observe(c.firstElementChild)
    return () => r.disconnect()
  }, [montada])

  // Reaberta a meio da saída: volta a subir a partir de onde está.
  useEffect(() => {
    if (!aberta) return
    const p = painel.current
    const f = fundo.current
    if (!p || !f || !p.style.transform) return
    p.style.transition = `transform 0.5s ${CURVA}`
    p.style.transform = ''
    f.style.transition = 'opacity 0.35s'
    f.style.opacity = ''
  }, [aberta])

  // Fechar: desce pelo mesmo caminho e só depois sai da página.
  useEffect(() => {
    if (!aSair) return
    const p = painel.current
    const f = fundo.current
    if (p && f) {
      p.style.transition = `transform ${SAIDA_MS}ms ${CURVA}`
      p.style.transform = 'translateY(100%)'
      f.style.transition = `opacity ${SAIDA_MS}ms`
      f.style.opacity = '0'
    }
    const t = setTimeout(() => setMontada(false), SAIDA_MS)
    return () => clearTimeout(t)
  }, [aSair])

  function mover(y: number) {
    const p = painel.current
    const f = fundo.current
    if (!p || !f) return
    const altura = p.offsetHeight || 1
    // Para baixo segue o dedo; para cima resiste cada vez mais (como no iOS).
    const d = y >= 0 ? y : -((0.55 * -y * 120) / (120 + 0.55 * -y))
    p.style.transform = `translateY(${d}px)`
    f.style.opacity = String(Math.max(0, 1 - Math.max(0, d) / altura))
  }

  function aoPousar(e: React.PointerEvent) {
    if (e.button !== 0 || aSair) return
    if ((e.target as HTMLElement).closest('input, textarea, select, [contenteditable="true"]')) return
    // Com o conteúdo a deslizar por dentro, o arrasto só vale no topo dele.
    if (rola && corpo.current?.contains(e.target as Node) && corpo.current.scrollTop > 0) return
    arrasto.current = { id: e.pointerId, y0: e.clientY, y: e.clientY, t: e.timeStamp, v: 0, ativo: false, arrastou: false }
  }

  function aoMexer(e: React.PointerEvent) {
    const a = arrasto.current
    if (!a || a.id !== e.pointerId) return
    const dy = e.clientY - a.y0
    if (!a.ativo) {
      if (Math.abs(dy) < LIMIAR) return
      a.ativo = true
      a.arrastou = true
      a.y0 = e.clientY
      painel.current?.setPointerCapture(e.pointerId)
      if (painel.current) painel.current.style.transition = 'none'
      if (fundo.current) fundo.current.style.transition = 'none'
    }
    const dt = e.timeStamp - a.t
    if (dt > 0) a.v = 0.8 * ((e.clientY - a.y) / dt) + 0.2 * a.v
    a.y = e.clientY
    a.t = e.timeStamp
    mover(e.clientY - a.y0)
  }

  function aoLargar(e: React.PointerEvent) {
    const a = arrasto.current
    if (!a || a.id !== e.pointerId) return
    if (!a.ativo) {
      arrasto.current = null
      return
    }
    a.ativo = false
    const p = painel.current
    const f = fundo.current
    if (!p || !f) return
    const d = Math.max(0, e.clientY - a.y0)
    const altura = p.offsetHeight
    // Para onde a folha iria com o embalo do dedo (projeção de velocidade).
    const projetado = d + a.v * 250
    if (projetado > altura / 2 || a.v > 0.5) {
      const ms = Math.max(140, Math.min(SAIDA_MS, (altura - d) / Math.max(a.v, 1.2)))
      p.style.transition = `transform ${ms}ms ${CURVA}`
      p.style.transform = 'translateY(100%)'
      f.style.transition = `opacity ${ms}ms`
      f.style.opacity = '0'
      setTimeout(aoFechar, ms)
    } else {
      p.style.transition = `transform 0.45s ${CURVA}`
      p.style.transform = ''
      f.style.transition = 'opacity 0.3s'
      f.style.opacity = ''
    }
  }

  // Depois de um arrasto, o "toque" final não carrega no botão por baixo do dedo.
  function aoCarregar(e: React.MouseEvent) {
    if (arrasto.current?.arrastou) {
      e.preventDefault()
      e.stopPropagation()
    }
    arrasto.current = null
  }

  if (!montada) return null
  return createPortal(
    <div
      ref={caixa}
      className={`fixed inset-0 z-50 flex items-end justify-center pb-[var(--teclado,0px)] ${aSair ? 'pointer-events-none' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
    >
      <button ref={fundo} type="button" aria-label="Fechar" onClick={aoFechar} className="absolute inset-0 animate-aparecer bg-[rgba(20,12,6,0.42)]" />
      <div
        ref={painel}
        onPointerDown={aoPousar}
        onPointerMove={aoMexer}
        onPointerUp={aoLargar}
        onPointerCancel={aoLargar}
        onClickCapture={aoCarregar}
        tabIndex={-1}
        className={`vidro-folha relative flex max-h-[calc(var(--vv-altura,100dvh)-env(safe-area-inset-top)-12px)] w-full max-w-lg animate-subir flex-col outline-none will-change-transform ${rola ? '' : 'touch-none'}`}
      >
        <div className="shrink-0 touch-none px-5 pt-2">
          <div className="flex h-6 items-start justify-center" aria-hidden>
            <div className="mt-1 h-[5px] w-9 rounded-full bg-faint/70" />
          </div>
          <h2 className="text-[1.15rem] leading-snug font-semibold tracking-tight">{titulo}</h2>
        </div>
        <div ref={corpo} className={`min-h-0 overflow-y-auto overscroll-contain px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] ${rola ? 'touch-pan-y' : ''}`}>
          <div className="folha-conteudo">{children}</div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
