import type { LucideIcon } from 'lucide-react'
import { ArrowDownRight, ArrowUpRight, Info } from 'lucide-react'
import Sparkline from './Sparkline'
import NumeroQueConta from './NumeroQueConta'
import Link from './LinkRapido'
import { ChevronRight } from 'lucide-react'

type Tendencia = { valor: number; label?: string }

// Cartão de métrica com o aspeto da Visão geral da Administração (guia
// visual do dono, 21 dez 2026): título pequeno com o ícone, número grande
// e fino (algarismos tabulares, não dança quando muda), variação com seta
// e um traço de histórico opcional. "destaque" pinta-o a dourado, para o
// número principal de um painel. É a unidade repetida em todos os
// painéis (Administração, estúdios, Coordenação).
export default function StatCard({
  icone: Icone,
  destaque = false,
  label,
  valor,
  sufixo,
  tendencia,
  tendenciaInvertida = false,
  historico,
  aoVivo = false,
  formula,
  href,
}: {
  icone?: LucideIcon
  // Já não pinta o ícone (ficou do aspeto antigo); aceite para não
  // obrigar a mudar quem o passa.
  cor?: { bg: string; tx: string }
  destaque?: boolean
  label: string
  valor: string | number
  sufixo?: string
  tendencia?: Tendencia
  // Para métricas em que "descer" é bom (ex.: dias em atraso) — inverte
  // a cor da seta sem inverter o sinal mostrado.
  tendenciaInvertida?: boolean
  historico?: number[]
  aoVivo?: boolean
  // Fórmula exata do KPI (secção 7), para toda a gente ler o número da
  // mesma forma — title nativo, sem JS: funciona ao passar o rato e
  // também com toque longo na maioria dos browsers de tablet/telemóvel.
  formula?: string
  // Com endereço, o cartão inteiro abre a página com os dados dele.
  href?: string
}) {
  const subiu = tendencia ? tendencia.valor > 0 : null
  const bom = subiu === null ? null : (subiu && !tendenciaInvertida) || (!subiu && tendenciaInvertida)
  const corTendencia = destaque
    ? 'text-[color:var(--ouro-texto)]'
    : bom === null
      ? 'text-muted'
      : bom
        ? 'text-sucesso'
        : 'text-erro'
  const tom = destaque ? 'text-[color:var(--ouro-texto)]/70' : 'text-muted'
  const SetaTendencia = subiu ? ArrowUpRight : ArrowDownRight

  const conteudo = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className={`flex min-w-0 items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] ${tom}`}>
          {aoVivo && <span className="live-dot" aria-hidden />}
          {Icone && <Icone className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} />}
          <span className="min-w-0">{label}</span>
          {formula && (
            <span title={formula} aria-label={`Fórmula: ${formula}`} tabIndex={0} className="cursor-help">
              <Info className="h-3 w-3" strokeWidth={2} />
            </span>
          )}
        </span>
        {historico && historico.length > 1 && <Sparkline valores={historico} />}
      </div>

      <div className="mt-2 flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
        <span className={`text-[26px] leading-none font-medium tracking-[-0.025em] tabular-nums sm:text-[30px] ${destaque ? 'text-[color:var(--ouro-texto)]' : 'text-foreground'}`}>
          <NumeroQueConta valor={valor} />
        </span>
        {sufixo && <span className={`min-w-0 text-sm font-medium ${tom}`}>{sufixo}</span>}
      </div>

      {tendencia && (
        <p className={`mt-1.5 inline-flex items-center text-xs font-semibold ${corTendencia}`}>
          <SetaTendencia className="h-3.5 w-3.5" strokeWidth={2.5} />
          {Math.abs(tendencia.valor)}
          {tendencia.label ? ` ${tendencia.label}` : ' %'}
        </p>
      )}
    </>
  )

  const fundo = destaque
    ? 'ilha-clara rounded-2xl p-3.5 text-[color:var(--ouro-texto)] shadow-card sm:p-4'
    : 'rounded-2xl border border-border-subtle bg-surface p-3.5 shadow-card sm:p-4'
  const dourado = destaque ? { background: 'var(--ouro-cartao)' } : undefined

  if (href) {
    return (
      <Link
        href={href}
        title={`Abrir ${label.toLowerCase()}`}
        className={`cartao-ligacao group relative block transition-colors ${fundo} ${destaque ? '' : 'hover:border-brand/50'}`}
        style={dourado}
      >
        {conteudo}
        <ChevronRight className={`absolute right-3 bottom-3 h-4 w-4 transition-transform group-hover:translate-x-0.5 ${destaque ? 'text-[color:var(--ouro-texto)]/60' : 'text-muted group-hover:text-foreground'}`} />
      </Link>
    )
  }
  return (
    <div className={fundo} style={dourado}>
      {conteudo}
    </div>
  )
}
