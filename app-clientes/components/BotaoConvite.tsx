'use client'

import { useState } from 'react'
import { CircleAlert, CircleCheck, LoaderCircle, Share2 } from 'lucide-react'
import { linkConvite } from '@/app/(app)/eu/conviteActions'

const TEXTO = 'Convite para conhecer o RC Private Fitness Studio, onde eu treino. Deixe aqui o seu contacto e o estúdio liga-lhe:'

// Partilha o link de convite (WhatsApp, SMS…) ou, sem partilha no
// telemóvel, copia-o.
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
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand text-[0.95rem] font-bold text-zinc-900 active:bg-brand-strong disabled:opacity-70"
      >
        {fase === 'a_criar' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Share2 className="h-[1.1rem] w-[1.1rem]" />}
        Enviar convite
      </button>
      {fase === 'copiado' && (
        <p aria-live="polite" className="mt-2 flex items-center gap-1.5 text-sm font-medium text-emerald-800 dark:text-emerald-300">
          <CircleCheck className="h-4 w-4" /> Link copiado. Cole-o numa mensagem.
        </p>
      )}
      {fase === 'erro' && (
        <p role="alert" className="mt-2 flex items-center gap-1.5 text-sm text-red-800 dark:text-red-300">
          <CircleAlert className="h-4 w-4" /> Não foi possível criar o convite. Tente de novo.
        </p>
      )}
    </div>
  )
}
