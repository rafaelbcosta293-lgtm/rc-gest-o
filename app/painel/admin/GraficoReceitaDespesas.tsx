'use client'

import { useState } from 'react'
import { formatarValor } from '@/lib/data/analiseFinanceira'

// Receita (barras douradas, para cima) e despesas (barras cinzentas,
// para baixo) dos últimos 12 meses, com o saldo numa linha. Ao passar o
// rato (ou tocar) num mês aparecem os três valores. As barras crescem e
// a linha desenha-se quando o gráfico aparece (classes em globals.css).
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const eur = (v: number) => formatarValor(v, 'eur')

export default function GraficoReceitaDespesas({ meses, receita, despesa }: { meses: string[]; receita: number[]; despesa: number[] }) {
  const [ativo, setAtivo] = useState<number | null>(null)
  const L = 760
  const A = 250
  const esq = 40
  const topo = 14
  const baixo = 26
  const maximo = Math.max(1, ...receita, ...despesa)
  const ordem = Math.pow(10, Math.floor(Math.log10(maximo)))
  const teto = Math.ceil(maximo / ordem) * ordem
  // O zero fica a meio da altura útil, ajustado à proporção entre o que
  // entra e o que sai (as despesas raramente passam a receita).
  const maxDesp = Math.max(...despesa, 0)
  const fracCima = maxDesp > 0 ? Math.max(0.5, Math.min(0.75, Math.max(...receita, 1) / (Math.max(...receita, 1) + maxDesp))) : 0.9
  const util = A - topo - baixo
  const zero = topo + util * fracCima
  const esc = (util * fracCima) / teto
  const escBaixo = maxDesp > 0 ? (util * (1 - fracCima)) / Math.max(maxDesp, teto * (1 - fracCima) / fracCima) : 0
  const passo = (L - esq) / meses.length
  const bw = Math.min(26, passo * 0.5)
  const cx = (i: number) => esq + i * passo + passo / 2
  const saldo = receita.map((r, i) => r - despesa[i])
  const ySaldo = (v: number) => (v >= 0 ? zero - v * esc : zero - v * escBaixo)
  // O mês em curso (ainda a meio, com despesas por lançar) e os meses sem
  // despesas ficam fora da linha do saldo: o "saldo" seria quase a
  // receita toda. Os valores continuam no texto de cima.
  const comSaldo = saldo.map((_, i) => i).filter((i) => despesa[i] > 0 && i < meses.length - 1)
  const linha = comSaldo.map((i, k) => `${k ? 'L' : 'M'}${cx(i).toFixed(1)} ${ySaldo(saldo[i]).toFixed(1)}`).join(' ')
  const marcas = [teto, teto / 2]
  const idx = ativo ?? meses.length - 1
  const [a, m] = meses[idx].split('-').map(Number)

  return (
    <div className="relative">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] bg-brand" /> Receita
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px] bg-zinc-400/60" /> Despesas
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-[3px] w-3 rounded-full bg-zinc-800" /> Saldo
        </span>
        <span className="ml-auto font-medium text-foreground tabular-nums">
          {MESES_LONGOS[m - 1]}
          {a !== Number(meses[meses.length - 1].slice(0, 4)) ? ` ${a}` : ''}: {eur(receita[idx])}
          <span className="text-muted"> · </span>
          {despesa[idx] > 0 ? eur(despesa[idx]) : <span className="text-muted">despesas por lançar</span>}
          {despesa[idx] > 0 && <span> · saldo {eur(saldo[idx])}</span>}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${L} ${A}`}
        className="mt-2 block h-auto w-full touch-none select-none overflow-visible"
        role="img"
        aria-label="Receita e despesas nos últimos 12 meses"
        onMouseLeave={() => setAtivo(null)}
      >
        {marcas.map((v) => (
          <g key={v}>
            <line x1={esq} x2={L} y1={zero - v * esc} y2={zero - v * esc} className="stroke-zinc-900/[.07]" />
            <text x={0} y={zero - v * esc + 4} className="fill-zinc-500 text-[10.5px]">
              {formatarValor(v, 'eur', true)}
            </text>
          </g>
        ))}
        <line x1={esq} x2={L} y1={zero} y2={zero} className="stroke-zinc-900/25" />
        {ativo !== null && <rect x={esq + ativo * passo} y={topo - 6} width={passo} height={A - topo - baixo + 10} rx={8} className="fill-zinc-900/[.04]" />}
        {meses.map((mes, i) => {
          const hr = receita[i] * esc
          const hd = despesa[i] * escBaixo
          return (
            <g key={mes} style={{ ['--i' as string]: i }}>
              {hr > 0 && <rect className="rc-cresce" x={cx(i) - bw / 2} y={zero - hr} width={bw} height={Math.max(hr - 1, 1)} rx={5} fill={i === meses.length - 1 ? 'var(--brand-strong)' : 'var(--brand)'} />}
              {hd > 0 && <rect className="rc-cresce-baixo fill-zinc-400/50" x={cx(i) - bw / 2} y={zero + 1} width={bw} height={hd} rx={5} />}
              <text x={cx(i)} y={A - 6} textAnchor="middle" className={`text-[11px] ${i === idx ? 'fill-zinc-900 font-semibold' : 'fill-zinc-500'}`}>
                {MESES[Number(mes.slice(5, 7)) - 1]}
              </text>
              {/* Zona de toque do mês inteiro (maior do que a barra). */}
              <rect x={esq + i * passo} y={0} width={passo} height={A} fill="transparent" onMouseEnter={() => setAtivo(i)} onClick={() => setAtivo(i)} />
            </g>
          )
        })}
        <path className="rc-revela pointer-events-none stroke-zinc-800" style={{ ['--atraso' as string]: '350ms' }} d={linha} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {comSaldo.map((i) => (
          <circle key={i} cx={cx(i)} cy={ySaldo(saldo[i])} r={i === idx ? 4.5 : 2.6} className="pointer-events-none fill-zinc-800 stroke-white" strokeWidth={i === idx ? 2 : 0} />
        ))}
      </svg>
    </div>
  )
}
