'use client'

import { useState } from 'react'
import { formatarValor } from '@/lib/data/analiseFinanceira'
import { COR } from '@/lib/data/coresGrafico'

// Receita (barras a ouro, para cima) e despesas (barras a nogueira, para
// baixo) dos últimos 12 meses, com o saldo numa linha. Uma só escala para
// cima e para baixo: 1 000 € de despesa tem a mesma altura que 1 000 € de
// receita (antes as despesas tinham escala própria e pareciam maiores). Ao passar o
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
  const arredonda = (v: number) => Math.ceil(v / ordem) * ordem
  const teto = arredonda(Math.max(1, ...receita))
  const maxDesp = Math.max(...despesa, 0)
  // O zero fica onde a proporção entre o que entra e o que sai o põe; a
  // mesma escala serve as duas metades.
  const tetoBaixo = maxDesp > 0 ? arredonda(maxDesp) : 0
  const util = A - topo - baixo
  const esc = util / (teto + tetoBaixo || 1)
  const zero = topo + teto * esc
  const passo = (L - esq) / meses.length
  const bw = Math.min(26, passo * 0.5)
  const cx = (i: number) => esq + i * passo + passo / 2
  const saldo = receita.map((r, i) => r - despesa[i])
  const ySaldo = (v: number) => (v >= 0 ? zero - v * esc : zero - v * esc)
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
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: COR.ouro }} /> Receita
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: COR.nogueira }} /> Despesas
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-[3px] w-3 rounded-full bg-foreground" /> Saldo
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
            <line x1={esq} x2={L} y1={zero - v * esc} y2={zero - v * esc} className="stroke-foreground/[.08]" />
            <text x={0} y={zero - v * esc + 4} className="fill-muted text-[10.5px]">
              {formatarValor(v, 'eur', true)}
            </text>
          </g>
        ))}
        <line x1={esq} x2={L} y1={zero} y2={zero} className="stroke-foreground/25" />
        {ativo !== null && <rect x={esq + ativo * passo} y={topo - 6} width={passo} height={A - topo - baixo + 10} rx={8} className="fill-foreground/[.05]" />}
        {meses.map((mes, i) => {
          const hr = receita[i] * esc
          const hd = despesa[i] * esc
          return (
            <g key={mes} className="rc-barra-grupo" opacity={ativo !== null && ativo !== i ? 0.45 : 1} style={{ ['--i' as string]: i }}>
              {hr > 0 && <rect className="rc-cresce" x={cx(i) - bw / 2} y={zero - hr} width={bw} height={Math.max(hr - 1, 1)} rx={5} fill={COR.ouro} fillOpacity={i === meses.length - 1 ? 0.7 : 1} />}
              {hd > 0 && <rect className="rc-cresce-baixo" fill={COR.nogueira} x={cx(i) - bw / 2} y={zero + 1} width={bw} height={hd} rx={5} />}
              <text x={cx(i)} y={A - 6} textAnchor="middle" className={`text-[11px] ${i === idx ? 'fill-foreground font-semibold' : 'fill-muted'}`}>
                {MESES[Number(mes.slice(5, 7)) - 1]}
              </text>
              {/* Zona de toque do mês inteiro (maior do que a barra). */}
              <rect x={esq + i * passo} y={0} width={passo} height={A} fill="transparent" onMouseEnter={() => setAtivo(i)} onClick={() => setAtivo(i)} />
            </g>
          )
        })}
        <path className="rc-revela pointer-events-none stroke-foreground" style={{ ['--atraso' as string]: '350ms' }} d={linha} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {comSaldo.map((i) => (
          <circle key={i} cx={cx(i)} cy={ySaldo(saldo[i])} r={i === idx ? 4.5 : 2.6} className="rc-ponto-r pointer-events-none fill-foreground stroke-surface" strokeWidth={i === idx ? 2 : 0} />
        ))}
      </svg>
    </div>
  )
}
