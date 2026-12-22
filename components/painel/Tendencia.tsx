// Mini linha de tendência, com área por baixo, para os cartões de números
// (Visão geral e Análise). Sem estado: serve a partir do servidor.
export default function Tendencia({ valores, escuro = false }: { valores: number[]; escuro?: boolean }) {
  if (valores.length < 2) return null
  const L = 120
  const A = 34
  const max = Math.max(...valores)
  const min = Math.min(...valores)
  const amp = max - min || 1
  const p = valores.map((v, i) => [(i / (valores.length - 1)) * L, A - 3 - ((v - min) / amp) * (A - 6)])
  const linha = p.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const cor = escuro ? 'rgb(24 24 27 / .75)' : 'var(--brand-strong)'
  return (
    <svg viewBox={`0 0 ${L} ${A}`} preserveAspectRatio="none" className="rc-revela mt-3 block h-9 w-full" aria-hidden>
      <path d={`${linha} L${L} ${A} L0 ${A} Z`} fill={cor} opacity={escuro ? 0.12 : 0.14} />
      <path d={linha} fill="none" stroke={cor} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
