import { useId } from 'react'
import { dataCurta } from '@/lib/datas'
import QuandoVisivel from './QuandoVisivel'

type Ponto = { data: string; valor: number }

const LARGURA = 320
const ALTURA = 132
const M = { cima: 22, baixo: 22, esq: 8, dir: 8 }

const fmt = (v: number, casas: number) => v.toLocaleString('pt-PT', { maximumFractionDigits: casas })

// Linha simples de uma medida ao longo do tempo (uma série, sem legenda:
// o título diz o que é). Os pontos ficam à distância certa no tempo; o
// primeiro e o último valor ficam escritos. A tabela "Histórico" tem
// todos os números. Quando entra no ecrã, a linha desenha-se, a área por
// baixo esbate-se, os pontos surgem um a um e o último valor aparece no fim.
export default function GraficoLinha({ titulo, pontos, unidade, hoje, casas = 1 }: { titulo: string; pontos: Ponto[]; unidade: string; hoje: string; casas?: number }) {
  // Id único do gradiente (dois gráficos com o mesmo título não se misturam).
  const id = useId()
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
  const baseY = ALTURA - M.baixo
  const area = `${caminho} L${x(ps[ps.length - 1].data).toFixed(1)},${baseY} L${x(ps[0].data).toFixed(1)},${baseY} Z`
  const idGradiente = `grafico-${id.replace(/[^A-Za-z0-9_-]/g, '')}`
  const primeiro = ps[0]
  const ultimo = ps[ps.length - 1]
  const u = unidade ? ` ${unidade}` : ''
  const descricao = `${titulo}: de ${fmt(primeiro.valor, casas)}${u} em ${dataCurta(primeiro.data, hoje)} para ${fmt(ultimo.valor, casas)}${u} em ${dataCurta(ultimo.data, hoje)}.`

  return (
    <figure className="cartao rounded-[18px] p-4">
      <figcaption className="text-[0.85rem] font-semibold text-label">
        {titulo}
        {unidade && <span className="font-normal"> ({unidade})</span>}
      </figcaption>
      <QuandoVisivel className="grafico">
      <svg viewBox={`0 0 ${LARGURA} ${ALTURA}`} className="mt-1 block h-auto w-full overflow-visible" role="img" aria-label={descricao}>
        <defs>
          <linearGradient id={idGradiente} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--brand)', stopOpacity: 0.28 }} />
            <stop offset="1" style={{ stopColor: 'var(--brand)', stopOpacity: 0 }} />
          </linearGradient>
        </defs>
        <line x1={M.esq} x2={LARGURA - M.dir} y1={baseY} y2={baseY} className="stroke-track" strokeWidth={1} />
        <path d={area} fill={`url(#${idGradiente})`} className="grafico-area" />
        <path d={caminho} pathLength={1} fill="none" className="grafico-linha stroke-brand-ink" strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" />
        {ps.map((p, i) => (
          <circle key={p.data} cx={x(p.data)} cy={y(p.valor)} r={4.5} className="grafico-ponto fill-brand-ink stroke-surface" strokeWidth={2} style={{ '--i': Math.min(i, 12) } as React.CSSProperties}>
            <title>{`${dataCurta(p.data, hoje)}: ${fmt(p.valor, casas)}${u}`}</title>
          </circle>
        ))}
        <text x={x(primeiro.data)} y={y(primeiro.valor) - 10} textAnchor="start" className="fill-label text-[13px] font-semibold tabular-nums">
          {fmt(primeiro.valor, casas)}
        </text>
        <text x={x(ultimo.data)} y={y(ultimo.valor) - 10} textAnchor="end" className="grafico-valor fill-foreground text-[14px] font-bold tabular-nums">
          {fmt(ultimo.valor, casas)}
        </text>
        <text x={M.esq} y={ALTURA - 4} textAnchor="start" className="fill-muted text-[12px]">
          {dataCurta(primeiro.data, hoje)}
        </text>
        <text x={LARGURA - M.dir} y={ALTURA - 4} textAnchor="end" className="fill-muted text-[12px]">
          {dataCurta(ultimo.data, hoje)}
        </text>
      </svg>
      </QuandoVisivel>
    </figure>
  )
}
