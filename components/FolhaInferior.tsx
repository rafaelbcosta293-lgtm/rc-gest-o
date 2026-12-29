'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useArrastarParaFechar } from './useArrastarParaFechar'

const SAIDA_MS = 320

// Folha que sobe do fundo do ecrã — para menus e escolhas no telemóvel.
// Desenhada num portal para o body: as barras fixas usam desfoque
// (backdrop-filter), e um elemento "fixed" lá dentro ficava preso à barra
// em vez de ocupar o ecrã. `escuro` traz consigo o tema da Administração.
// Como no iPhone: tem a barrinha no topo, fecha a arrastar para baixo
// (pela barrinha ou pelo título) e desce pelo mesmo caminho ao fechar.
export default function FolhaInferior({
  aberta,
  aoFechar,
  titulo,
  escuro = false,
  vidro = false,
  children,
}: {
  aberta: boolean
  aoFechar: () => void
  titulo: string
  escuro?: boolean
  /** Folha de vidro (só para conteúdo leve, como os ícones do "Mais"):
   *  nada com posição fixa lá dentro, por causa do desfoque. */
  vidro?: boolean
  children: React.ReactNode
}) {
  const [montada, setMontada] = useState(aberta)
  const [aSair, setASair] = useState(false)
  // Abrir de novo durante a saída, ou fechar: muda o estado já neste render.
  if (aberta && (!montada || aSair)) {
    setMontada(true)
    setASair(false)
  }
  if (!aberta && montada && !aSair) setASair(true)

  const { painel, fundo, descer, subir, pega } = useArrastarParaFechar<HTMLDivElement, HTMLButtonElement>(aoFechar)

  useEffect(() => {
    if (!aberta) return
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && aoFechar()
    document.addEventListener('keydown', tecla)
    const anterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', tecla)
      document.body.style.overflow = anterior
    }
  }, [aberta, aoFechar])

  // Reaberta a meio da saída: volta a subir a partir de onde está.
  useEffect(() => {
    if (aberta) subir()
  }, [aberta, subir])

  // Fechar: desce pelo mesmo caminho e só depois sai da página.
  useEffect(() => {
    if (!aSair) return
    descer(SAIDA_MS)
    const t = setTimeout(() => setMontada(false), SAIDA_MS)
    return () => clearTimeout(t)
  }, [aSair, descer])

  // Só abre depois de um toque (no browser), por isso o body existe sempre.
  if (!montada) return null
  return createPortal(
    <div
      className={`fixed inset-0 z-[60] flex items-end justify-center ${escuro ? 'dark' : ''} ${aSair ? 'pointer-events-none' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
    >
      <button ref={fundo} type="button" aria-label="Fechar" onClick={aoFechar} className="animate-aparecer absolute inset-0 bg-black/50" />
      <div
        ref={painel}
        className={`animate-subir relative flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-3xl border-t text-foreground ${vidro ? 'vidro-espesso' : 'border-border-subtle bg-surface shadow-2xl'}`}
      >
        <div {...pega} className="shrink-0 touch-none select-none">
          <div className="flex h-5 items-end justify-center" aria-hidden>
            <div className="h-[5px] w-9 rounded-full bg-foreground/20" />
          </div>
          <div className="flex items-center justify-between gap-3 px-5 pt-1.5 pb-2">
            <h2 className="text-lg font-bold tracking-tight">{titulo}</h2>
            <button
              type="button"
              onClick={aoFechar}
              aria-label="Fechar"
              className="-mr-1.5 flex h-10 w-10 items-center justify-center rounded-full bg-foreground/[.06] text-muted hover:bg-foreground/[.1] hover:text-foreground"
            >
              <X className="h-5 w-5" strokeWidth={2.25} />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>,
    document.body
  )
}
