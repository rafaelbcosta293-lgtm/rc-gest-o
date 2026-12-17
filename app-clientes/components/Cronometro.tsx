'use client'

import { useEffect, useState } from 'react'
import { Timer } from 'lucide-react'

const mmss = (ms: number) => {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// Cronómetro de descanso, no canto de baixo do ecrã do plano: toca-se
// para começar a contar e outra vez para parar.
export default function Cronometro() {
  const [inicio, setInicio] = useState<number | null>(null)
  const [agora, setAgora] = useState(0)

  useEffect(() => {
    if (inicio == null) return
    const id = window.setInterval(() => setAgora(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [inicio])

  const aContar = inicio != null
  const passou = aContar ? Math.max(0, agora - inicio) : 0
  return (
    <button
      type="button"
      onClick={() => {
        if (aContar) setInicio(null)
        else {
          const t = Date.now()
          setInicio(t)
          setAgora(t)
        }
      }}
      aria-label={aContar ? `Parar o cronómetro (${mmss(passou)})` : 'Começar a contar o descanso'}
      className={`fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-30 inline-flex h-12 items-center gap-2 rounded-full px-4 text-[0.95rem] font-bold shadow-lg ring-1 transition active:scale-95 ${
        aContar ? 'bg-zinc-900 text-brand ring-zinc-900 dark:bg-zinc-800 dark:ring-zinc-700' : 'bg-surface text-foreground ring-border'
      }`}
    >
      <Timer className="h-5 w-5" />
      <span className="tabular-nums" aria-live="off">
        {aContar ? mmss(passou) : 'Descanso'}
      </span>
    </button>
  )
}
