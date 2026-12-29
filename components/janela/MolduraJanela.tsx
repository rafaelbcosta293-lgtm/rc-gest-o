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
// "cabecalho": barra fixa no topo da caixa (ex.: Cancelar · título ·
// Guardar, na janela da Agenda), em vidro, com a barrinha de arrastar por
// cima no telemóvel. Um botão com "data-fechar" (ou com o rótulo "Fechar")
// fecha com a mesma saída. "semPonte": a janela fica fora da ponte global
// dos botões antigos (data-sem-ponte). "podeFechar": pergunta antes de
// fechar (ex.: alterações por guardar); se responder que não, a janela fica.
export default function MolduraJanela({
  titulo,
  largura = 'max-w-2xl',
  aoFechar,
  onSubmitCapture,
  cabecalho,
  semPonte = false,
  podeFechar,
  children,
}: {
  titulo: string
  largura?: string
  aoFechar: () => void
  onSubmitCapture?: React.FormEventHandler<HTMLDivElement>
  cabecalho?: React.ReactNode
  semPonte?: boolean
  podeFechar?: () => boolean | Promise<boolean>
  children: React.ReactNode
}) {
  const [aSair, setASair] = useState(false)
  const saida = useRef<ReturnType<typeof setTimeout> | null>(null)
  const aPerguntar = useRef(false)
  const pergunta = useRef(podeFechar)
  const voltarAoSitio = useRef<() => void>(() => {})
  useEffect(() => {
    pergunta.current = podeFechar
  }, [podeFechar])

  // Arrastar para baixo: se não puder fechar, a folha volta ao sítio.
  const { painel, fundo, pega, subir } = useArrastarParaFechar<HTMLDivElement, HTMLDivElement>(() => {
    const p = pergunta.current
    if (!p) return aoFechar()
    void Promise.resolve(p()).then((ok) => (ok ? aoFechar() : voltarAoSitio.current()))
  })
  useEffect(() => {
    voltarAoSitio.current = subir
  }, [subir])

  const fecharAnimado = useCallback(async () => {
    if (saida.current || aPerguntar.current) return
    const p = pergunta.current
    if (p) {
      aPerguntar.current = true
      const ok = await p()
      aPerguntar.current = false
      if (!ok) return
    }
    setASair(true)
    saida.current = setTimeout(aoFechar, SAIDA_MS)
  }, [aoFechar])

  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        // Um campo com "data-esc-proprio" usa o Esc para cancelar o que se
        // escreve; a janela só fecha com o Esc seguinte.
        if ((e.target as HTMLElement | null)?.closest?.('[data-esc-proprio]')) return
        // As janelas antigas também ouvem a tecla e fechavam na hora.
        e.stopImmediatePropagation()
        void fecharAnimado()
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
    const alvo = (e.target as HTMLElement).closest('button[aria-label="Fechar"], [data-fechar]')
    if (alvo && painel.current?.contains(alvo)) {
      e.preventDefault()
      e.stopPropagation()
      void fecharAnimado()
    }
  }

  return (
    <div
      ref={fundo}
      data-saindo={aSair ? '' : undefined}
      data-sem-ponte={semPonte ? '' : undefined}
      className="moldura-fundo fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      onClick={() => void fecharAnimado()}
    >
      <div
        ref={painel}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className={`moldura-caixa w-full ${largura} max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-3xl border border-border-subtle bg-surface px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-pop sm:max-h-[92vh] sm:rounded-2xl sm:pb-4 ${cabecalho ? '' : 'sm:pt-4'}`}
        onClick={(e) => e.stopPropagation()}
        onClickCapture={aoCarregar}
        onSubmitCapture={onSubmitCapture}
      >
        {cabecalho ? (
          <div className="vidro sticky top-0 z-20 -mx-4 mb-4 border-b">
            <div {...pega} className="flex h-4 touch-none items-end justify-center sm:hidden" aria-hidden>
              <div className="h-[5px] w-9 rounded-full bg-foreground/20" />
            </div>
            {cabecalho}
          </div>
        ) : (
          <div {...pega} className="sticky top-0 z-10 -mx-4 mb-1 flex h-6 touch-none items-end justify-center bg-surface sm:hidden" aria-hidden>
            <div className="h-[5px] w-9 rounded-full bg-foreground/20" />
          </div>
        )}
        {children}
      </div>
    </div>
  )
}
