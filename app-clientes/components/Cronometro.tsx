'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { Timer } from 'lucide-react'

const mmss = (ms: number) => {
  const s = Math.floor(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

const semSubscricao = () => () => {}

// Anel à volta do ícone: enche a cada minuto de descanso.
const RAIO = 10
const VOLTA = 2 * Math.PI * RAIO

// Cronómetro de descanso, no canto de baixo do ecrã do plano: toca-se
// para começar a contar e outra vez para parar. Vai direto para o fim da
// página (portal), por cima da barra de separadores: assim o movimento de
// entrada da página não o desloca. Parado é uma pílula de vidro; a contar
// fica escuro, com um anel que enche a cada 60 s e brilha a dourado ao
// fechar cada minuto. Os dígitos não animam.
export default function Cronometro() {
  const [inicio, setInicio] = useState<number | null>(null)
  const [agora, setAgora] = useState(0)
  // Só no browser (o portal precisa da página já montada).
  const noCorpo = useSyncExternalStore(semSubscricao, () => true, () => false)

  useEffect(() => {
    if (inicio == null) return
    const id = window.setInterval(() => setAgora(Date.now()), 250)
    return () => window.clearInterval(id)
  }, [inicio])

  const aContar = inicio != null
  const passou = aContar ? Math.max(0, agora - inicio) : 0
  const noMinuto = (passou % 60_000) / 60_000
  // Nos primeiros 400 ms de cada minuto novo (depois do primeiro), o anel brilha.
  const fechouMinuto = aContar && passou >= 60_000 && passou % 60_000 < 400
  if (!noCorpo) return null
  return createPortal(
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
      // Rótulo fixo: o tempo está no texto visível (assim o VoiceOver não o repete a cada instante).
      aria-label={aContar ? 'Parar o cronómetro' : 'Começar a contar o descanso'}
      className={`botao fixed right-[max(1rem,calc((100vw-32rem)/2+1rem))] bottom-[calc(var(--barra-espaco)+12px)] z-30 h-12 gap-2 px-4 font-bold ${
        aContar ? 'cronometro-a-contar' : 'vidro-pilula text-foreground'
      }`}
    >
      <span className="relative -ml-1 flex h-7 w-7 items-center justify-center">
        {aContar && (
          <svg viewBox="0 0 24 24" className="absolute inset-0 h-7 w-7 -rotate-90" aria-hidden>
            <circle cx="12" cy="12" r={RAIO} fill="none" stroke="currentColor" strokeOpacity={0.22} strokeWidth={2} />
            <circle
              cx="12"
              cy="12"
              r={RAIO}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeDasharray={VOLTA}
              strokeDashoffset={VOLTA * (1 - noMinuto)}
              className={`transition-[stroke-dashoffset,opacity] ease-linear ${noMinuto < 0.01 ? 'duration-0' : 'duration-[250ms]'} ${fechouMinuto ? 'opacity-100 drop-shadow-[0_0_4px_rgba(217,185,106,0.9)]' : 'opacity-90'}`}
            />
          </svg>
        )}
        <Timer className={aContar ? 'h-3.5 w-3.5' : 'h-5 w-5'} />
      </span>
      <span className="tabular-nums" aria-live="off">
        {aContar ? mmss(passou) : 'Descanso'}
      </span>
    </button>,
    document.body,
  )
}
