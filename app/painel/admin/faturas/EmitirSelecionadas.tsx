'use client'

import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import SubmitButton from '@/components/SubmitButton'
import { confirmarEnvio } from '@/components/confirmar'
import { MAXIMO_EMITIR_SELECIONADAS } from '@/lib/data/faturas'

// Emitir várias faturas de uma vez (pedido do Rafael, 23 dez 2026): cada
// pedido tem uma caixa; as escolhidas saem pela ordem da lista.
export const FORM_SELECAO = 'emitir-selecionadas'
const FORM = FORM_SELECAO

export function CaixaSelecao({ id, nome }: { id: string; nome: string }) {
  return (
    <input
      type="checkbox"
      name="ids"
      value={id}
      form={FORM}
      aria-label={`Selecionar a fatura de ${nome}`}
      className="h-4 w-4 shrink-0 cursor-pointer accent-brand"
    />
  )
}

const escolhidas = () => Array.from(document.querySelectorAll<HTMLInputElement>(`input[form="${FORM}"]:checked`))

export default function EmitirSelecionadas({
  action,
  rejeitarAction,
}: {
  action: (formData: FormData) => void
  rejeitarAction: (formData: FormData) => void
}) {
  const [n, setN] = useState(0)
  // Depois de emitir, volta-se à lista com os mesmos filtros.
  const sp = useSearchParams()
  useEffect(() => {
    const contar = () => setN(escolhidas().length)
    contar()
    document.addEventListener('change', contar)
    return () => document.removeEventListener('change', contar)
  }, [])
  const demais = n > MAXIMO_EMITIR_SELECIONADAS

  return (
    <form
      id={FORM}
      action={action}
      onSubmit={(e) => {
        const botao = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
        const qtd = n === 1 ? '1 fatura' : `${n} faturas`
        if (botao?.name === 'rejeitar') {
          confirmarEnvio(e, `Rejeitar ${qtd}? Não é emitida nenhuma fatura; a equipa vê o motivo, se o escrever.`, { botao: 'Rejeitar', perigo: true })
        } else {
          confirmarEnvio(e, `Emitir ${qtd} no ZS Go, pela ordem da lista? Sai o que está guardado em cada uma.`)
        }
      }}
      className={
        n
          ? 'sticky bottom-24 z-20 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border-subtle bg-surface/95 px-4 py-2.5 shadow-card backdrop-blur sm:bottom-4'
          : 'hidden'
      }
    >
      <input type="hidden" name="filtros" value={sp.toString()} />
      <span className="text-sm font-semibold">
        {n === 1 ? '1 selecionada' : `${n} selecionadas`}
        {demais && (
          <span className="ml-2 text-xs font-normal text-red-700 dark:text-red-400">
            Máximo {MAXIMO_EMITIR_SELECIONADAS} de cada vez
          </span>
        )}
      </span>
      <span className="flex flex-wrap items-center gap-2">
        <input
          name="motivo"
          placeholder="Motivo (se rejeitar)"
          aria-label="Motivo da rejeição"
          className="w-44 rounded-full border border-border-subtle bg-surface px-3 py-1 text-xs outline-none focus:border-brand"
        />
        <button
          type="submit"
          name="rejeitar"
          formAction={rejeitarAction}
          className="rounded-full border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
        >
          Rejeitar selecionadas
        </button>
        <button
          type="button"
          onClick={() => {
            escolhidas().forEach((c) => (c.checked = false))
            setN(0)
          }}
          className="rounded-full px-3 py-1.5 text-xs font-semibold text-muted hover:text-foreground"
        >
          Limpar
        </button>
        <SubmitButton
          disabled={demais}
          pendingText="A emitir…"
          className="rounded-full bg-brand px-4 py-1.5 text-sm font-semibold text-black disabled:opacity-50"
        >
          Emitir selecionadas
        </SubmitButton>
      </span>
    </form>
  )
}
