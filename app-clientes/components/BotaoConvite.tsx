'use client'

import { useState } from 'react'
import { ChevronRight, CircleAlert, CircleCheck, Gift, LoaderCircle } from 'lucide-react'
import { linkConvite } from '@/app/(app)/eu/conviteActions'

const TEXTO = 'Convite para conhecer o RC Private Fitness Studio, onde eu treino. Deixe aqui o seu contacto e o estúdio liga-lhe:'

// Partilha o link de convite (WhatsApp, SMS…) ou, sem partilha no
// telemóvel, copia-o. É uma linha (ícone, nome, seta), nunca dourada: o
// dourado do Hoje fica para a ação do momento.
export default function BotaoConvite() {
  const [fase, setFase] = useState<'parado' | 'a_criar' | 'copiado' | 'erro'>('parado')

  async function partilhar() {
    setFase('a_criar')
    const r = await linkConvite()
    if ('erro' in r) {
      setFase('erro')
      return
    }
    try {
      if (navigator.share) {
        await navigator.share({ title: 'RC Private Fitness Studio', text: TEXTO, url: r.url })
        setFase('parado')
        return
      }
    } catch (e) {
      // Cancelou a partilha: não é erro.
      if (e instanceof DOMException && e.name === 'AbortError') {
        setFase('parado')
        return
      }
    }
    try {
      await navigator.clipboard.writeText(`${TEXTO} ${r.url}`)
      setFase('copiado')
    } catch {
      setFase('erro')
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => void partilhar()}
        disabled={fase === 'a_criar'}
        aria-busy={fase === 'a_criar'}
        className="cartao flex h-14 w-full items-center gap-3 rounded-[18px] px-4 text-left transition-transform duration-300 active:scale-[.98] active:duration-100 disabled:opacity-60"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/18 text-brand-ink">
          {fase === 'a_criar' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Gift className="h-[1.1rem] w-[1.1rem]" />}
        </span>
        <span className="flex-1 font-semibold">Convidar um amigo</span>
        <ChevronRight className="h-5 w-5 text-faint" />
      </button>
      {fase === 'copiado' && (
        <p aria-live="polite" className="mt-2 flex items-center gap-1.5 px-1 text-sm font-medium text-ok-texto">
          <CircleCheck className="h-4 w-4" /> Link copiado. Cole-o numa mensagem.
        </p>
      )}
      {fase === 'erro' && (
        <p role="alert" className="mt-2 flex items-center gap-1.5 px-1 text-sm text-erro-texto">
          <CircleAlert className="h-4 w-4" /> Não foi possível criar o convite. Tente de novo.
        </p>
      )}
    </div>
  )
}
