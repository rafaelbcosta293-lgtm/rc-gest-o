import { DIAS_FERIAS_ANO } from '@/lib/data/equipaRH'

// Barra dos 22 dias de férias: aprovados a dourado, pendentes a
// dourado claro, o que falta marcar a cinzento.
export default function BarraFerias({ aprovados, pendentes }: { aprovados: number; pendentes: number }) {
  const total = Math.max(DIAS_FERIAS_ANO, aprovados + pendentes)
  const pc = (v: number) => `${(v / total) * 100}%`
  return (
    <div className="flex h-2 overflow-hidden rounded-full bg-[color:var(--calha)]" aria-hidden>
      <div className="rc-cresce-x h-full" style={{ width: pc(aprovados), background: 'var(--brand-strong)' }} />
      <div className="rc-cresce-x h-full" style={{ width: pc(pendentes), background: 'color-mix(in srgb, var(--brand) 45%, transparent)', ['--atraso' as string]: '300ms' }} />
    </div>
  )
}

