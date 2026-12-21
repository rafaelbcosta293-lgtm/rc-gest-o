import { fmt } from '@/lib/data/presencas'

type Ponto = { data: string; valor: number }

const LARGURA = 320
const ALTURA = 104
const M = { cima: 10, baixo: 10, esq: 10, dir: 10 }

const numero = (v: number, casas: number) => v.toLocaleString('pt-PT', { maximumFractionDigits: casas })

// Evolução de uma medida da avaliação física (uma série por gráfico, sem
// legenda: o título diz o que é). Os pontos ficam à distância certa no
// tempo; o primeiro e o último valor ficam escritos por baixo, com a data
// (assim nunca tapam a linha), e cada ponto mostra o valor ao passar o rato. Igual ao gráfico do Progresso na app do cliente.
// O eixo não começa no zero: interessa ver a variação (ex.: 82 → 78 kg).
export default function GraficoAvaliacao({
  titulo,
  unidade,
  pontos,
  casas = 1,
  // "baixar" = descer é bom (peso, gordura); "subir" = subir é bom.
  melhor,
}: {
  titulo: string
  unidade: string
  pontos: Ponto[]
  casas?: number
  melhor?: 'baixar' | 'subir'
}) {
  const ps = [...pontos].sort((a, b) => a.data.localeCompare(b.data))
  if (ps.length < 2) return null
  const t = (d: string) => new Date(`${d}T12:00:00Z`).getTime()
  const t0 = t(ps[0].data)
  const t1 = t(ps[ps.length - 1].data)
  const vs = ps.map((p) => p.valor)
  let min = Math.min(...vs)
  let max = Math.max(...vs)
  if (max - min < 1) {
    const meio = (max + min) / 2
    min = meio - 0.5
    max = meio + 0.5
  }
  const folga = (max - min) * 0.15
  min -= folga
  max += folga
  const x = (d: string) => M.esq + ((t(d) - t0) / Math.max(1, t1 - t0)) * (LARGURA - M.esq - M.dir)
  const y = (v: number) => M.cima + (1 - (v - min) / (max - min)) * (ALTURA - M.cima - M.baixo)
  const caminho = ps.map((p, i) => `${i ? 'L' : 'M'}${x(p.data).toFixed(1)},${y(p.valor).toFixed(1)}`).join(' ')
  const primeiro = ps[0]
  const ultimo = ps[ps.length - 1]
  const dif = Math.round((ultimo.valor - primeiro.valor) * 10 ** casas) / 10 ** casas
  const bom = melhor && dif !== 0 ? (melhor === 'baixar' ? dif < 0 : dif > 0) : null
  const descricao = `${titulo}: de ${numero(primeiro.valor, casas)} ${unidade} a ${fmt(primeiro.data)} para ${numero(ultimo.valor, casas)} ${unidade} a ${fmt(ultimo.data)}.`

  return (
    <figure className="rounded-xl border border-border-subtle bg-surface p-3.5">
      <figcaption className="flex items-baseline justify-between gap-2 text-xs font-medium text-muted">
        <span>
          {titulo} {unidade && <span className="font-normal">({unidade})</span>}
        </span>
        {dif !== 0 && (
          <span
            className={`font-semibold tabular-nums ${
              bom === true ? 'text-green-700 dark:text-green-300' : bom === false ? 'text-red-700 dark:text-red-300' : 'text-foreground'
            }`}
          >
            {dif > 0 ? '+' : '−'}
            {numero(Math.abs(dif), casas)}
          </span>
        )}
      </figcaption>
      <svg viewBox={`0 0 ${LARGURA} ${ALTURA}`} className="rc-revela mt-1 block h-auto w-full overflow-visible text-foreground" role="img" aria-label={descricao}>
        <line x1={M.esq} x2={LARGURA - M.dir} y1={ALTURA - M.baixo} y2={ALTURA - M.baixo} className="stroke-border-subtle" strokeWidth={1} />
        <path d={caminho} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {ps.map((p) => (
          <g key={p.data}>
            {/* Zona de toque maior do que o ponto. */}
            <circle cx={x(p.data)} cy={y(p.valor)} r={12} fill="transparent">
              <title>{`${fmt(p.data)}: ${numero(p.valor, casas)} ${unidade}`}</title>
            </circle>
            <circle cx={x(p.data)} cy={y(p.valor)} r={4.5} fill="currentColor" className="stroke-surface" strokeWidth={2} pointerEvents="none" />
          </g>
        ))}
      </svg>
      <div className="mt-1 flex items-end justify-between gap-2 tabular-nums">
        <span className="text-xs leading-tight text-muted">
          <strong className="block text-xs font-semibold">{numero(primeiro.valor, casas)}</strong>
          {fmt(primeiro.data)}
        </span>
        <span className="text-right text-xs leading-tight text-muted">
          <strong className="block text-sm font-bold text-foreground">{numero(ultimo.valor, casas)}</strong>
          {fmt(ultimo.data)}
        </span>
      </div>
    </figure>
  )
}
