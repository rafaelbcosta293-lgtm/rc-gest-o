import type { ReactNode } from 'react'
import { ArrowDownRight, ArrowUpRight, type LucideIcon } from 'lucide-react'
import NumeroQueConta from '@/components/NumeroQueConta'
import { corEstudio } from '@/lib/data/constantes'
import { variacao } from '@/lib/data/analise'
import Tendencia from './Tendencia'

const cartao = 'rounded-2xl border border-border-subtle bg-surface p-4 shadow-card sm:p-5 break-inside-avoid'

// Um cartão de número, ao jeito da Visão geral: o valor a contar, a
// variação face ao período anterior, a divisão por estúdio e a linha dos
// meses do gráfico. O "destaque" é o cartão dourado.
export default function CartaoNumero({
  icone: Icone,
  rotulo,
  valor,
  atual,
  anterior,
  descerEBom = false,
  emNumero = false,
  sufixo = '',
  rotuloAnterior = 'período anterior',
  serie,
  porEstudio,
  nota,
  destaque = false,
}: {
  icone: LucideIcon
  rotulo: string
  valor: string
  atual?: number
  anterior?: number | null
  descerEBom?: boolean
  emNumero?: boolean
  sufixo?: string
  rotuloAnterior?: string
  serie?: number[]
  porEstudio?: { slug: string; nome: string; texto: string }[]
  nota?: string
  destaque?: boolean
}) {
  const suave = destaque ? 'text-zinc-800/75' : 'text-muted'
  let variacaoTexto: ReactNode = null
  if (atual !== undefined && anterior !== undefined && anterior !== null) {
    const dif = atual - anterior
    const p = anterior > 0 ? variacao(atual, anterior) : null
    const texto = emNumero ? `${dif > 0 ? '+' : dif < 0 ? '−' : ''}${Math.abs(Math.round(dif))}${sufixo}` : p === null ? null : `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p)} %`
    if (texto !== null && dif !== 0) {
      const bom = descerEBom ? dif < 0 : dif > 0
      const Seta = dif > 0 ? ArrowUpRight : ArrowDownRight
      variacaoTexto = (
        <p className={`mt-1 flex flex-wrap items-center gap-x-1 text-xs ${suave}`} title="Comparado com o período anterior (até ao mesmo dia, se este ainda decorre)">
          <span className={`inline-flex items-center font-semibold ${bom ? (destaque ? 'text-zinc-900' : 'text-accent') : destaque ? 'text-zinc-800/80' : 'text-red-600 dark:text-red-400'}`}>
            <Seta className="h-3.5 w-3.5" strokeWidth={2.5} />
            {texto}
          </span>
          vs {rotuloAnterior}
        </p>
      )
    } else if (texto !== null) {
      variacaoTexto = <p className={`mt-1 text-xs ${suave}`}>igual ao {rotuloAnterior}</p>
    }
  }
  return (
    <div
      className={destaque ? 'relative overflow-hidden rounded-2xl p-4 text-zinc-900 shadow-card sm:p-5 break-inside-avoid' : cartao}
      style={destaque ? { background: 'linear-gradient(135deg, #ecd9a3 0%, var(--brand) 55%, #c9a858 100%)' } : undefined}
    >
      <div className={`flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider ${destaque ? 'text-zinc-900/70' : 'text-muted'}`}>
        <Icone className="h-3.5 w-3.5" strokeWidth={2.25} /> {rotulo}
      </div>
      <p className={`mt-2 text-[28px] font-light leading-none tracking-tight tabular-nums sm:text-4xl ${destaque ? '' : 'text-foreground'}`}>
        <NumeroQueConta valor={valor} />
      </p>
      {variacaoTexto}
      {porEstudio && (
        <p className={`mt-1.5 flex flex-wrap gap-x-2.5 text-xs ${suave}`}>
          {porEstudio.map((e) => (
            <span key={e.slug} className="inline-flex items-center gap-1 tabular-nums">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: destaque ? 'rgb(24 24 27 / .6)' : corEstudio(e.slug).cor }} />
              {e.nome} {e.texto}
            </span>
          ))}
        </p>
      )}
      {nota && <p className={`mt-1 text-xs ${suave}`}>{nota}</p>}
      {serie && <Tendencia valores={serie} escuro={destaque} />}
    </div>
  )
}

