'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { avisar, confirmar } from '@/components/confirmar'
import { apagarDocumento, apagarFalta } from './actions'

export default function BotaoApagar({
  perfilId,
  id,
  tipo,
  pergunta,
}: {
  perfilId: string
  id: string
  tipo: 'falta' | 'documento'
  pergunta: string
}) {
  const router = useRouter()
  const [aApagar, setAApagar] = useState(false)

  async function apagar() {
    if (!(await confirmar(pergunta, { botao: 'Apagar' }))) return
    setAApagar(true)
    const r = tipo === 'falta' ? await apagarFalta(perfilId, id) : await apagarDocumento(perfilId, id)
    setAApagar(false)
    if ('error' in r) await avisar(r.error)
    else router.refresh()
  }

  return (
    <button
      type="button"
      onClick={apagar}
      disabled={aApagar}
      aria-label={tipo === 'falta' ? 'Apagar a falta' : 'Apagar o documento'}
      className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
    >
      <Trash2 className="h-4 w-4" />
    </button>
  )
}
