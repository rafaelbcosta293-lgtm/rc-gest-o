'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useArrastarParaFechar } from '../useArrastarParaFechar'

const SAIDA_MS = 260

// O fundo escurecido e a caixa de todas as janelas de editar (clientes,
// leads, tarefas, aulas…). No computador é uma caixa ao centro; no
// telemóvel é uma folha que sobe do fundo, com a barrinha no topo para a
// fechar a arrastar para baixo, como no iPhone. Ao fechar (fundo, cruz
// "Fechar", tecla Esc ou arrastar) sai com movimento em vez de
// desaparecer de repente.
export default function MolduraJanela({
  titulo,
  largura = 'max-w-2xl',
  aoFechar,
  onSubmitCapture,
  children,
}: {
  titulo: string
  largura?: string
  aoFechar: () => void
  onSubmitCapture?: React.FormEventHandler<HTMLDivElement>
  children: React.ReactNode
}) {
  const [aSair, setASair] = useState(false)
  const saida = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { painel, fundo, pega } = useArrastarParaFechar<HTMLDivElement, HTMLDivElement>(aoFechar)

  const fecharAnimado = useCallback(() => {
    if (saida.current) return
    setASair(true)
    saida.current = setTimeout(aoFechar, SAIDA_MS)
  }, [aoFechar])

  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        // As janelas antigas também ouvem a tecla e fechavam na hora.
        e.stopImmediatePropagation()
        fecharAnimado()
      }
    }
    document.addEventListener('keydown', tecla, true)
    return () => document.removeEventListener('keydown', tecla, true)
  }, [fecharAnimado])

  useEffect(
    () => () => {
      if (saida.current) clearTimeout(saida.current)
    },
    []
  )

  // A cruz "Fechar" de cada janela também passa pela saída com movimento.
  function aoCarregar(e: React.MouseEvent<HTMLDivElement>) {
    const alvo = (e.target as HTMLElement).closest('button[aria-label="Fechar"]')
    if (alvo && painel.current?.contains(alvo)) {
      e.preventDefault()
      e.stopPropagation()
      fecharAnimado()
    }
  }

  return (
    <div
      ref={fundo}
      data-saindo={aSair ? '' : undefined}
      className="moldura-fundo fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      onClick={fecharAnimado}
    >
      <div
        ref={painel}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className={`moldura-caixa w-full ${largura} max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-3xl border border-border-subtle bg-surface px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-pop sm:max-h-[92vh] sm:rounded-2xl sm:pt-4 sm:pb-4`}
        onClick={(e) => e.stopPropagation()}
        onClickCapture={aoCarregar}
        onSubmitCapture={onSubmitCapture}
      >
        <div {...pega} className="sticky top-0 z-10 -mx-4 mb-1 flex h-6 touch-none items-end justify-center bg-surface sm:hidden" aria-hidden>
          <div className="h-[5px] w-9 rounded-full bg-foreground/20" />
        </div>
        {children}
      </div>
    </div>
  )
}
