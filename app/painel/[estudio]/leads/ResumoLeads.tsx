import { ESTADOS_LEAD } from '@/lib/data/constantes'
import type { MetricasFunil } from '@/lib/data/funil'

type Estado = keyof typeof ESTADOS_LEAD

// O caminho de uma lead, por ordem. "Falhou a experimental" e "Perdida"
// não são passos do caminho: aparecem à parte, por baixo do funil.
const CAMINHO: Estado[] = [
  'Nova',
  'Contactada',
  'Qualificada',
  'Experimental agendada',
  'Experimental realizada',
  'Proposta / Em decisão',
  'Ganha',
]
const CURTO: Partial<Record<Estado, string>> = {
  'Experimental agendada': 'Exp. agendada',
  'Experimental realizada': 'Exp. realizada',
  'Falhou a experimental': 'Falhou a exp.',
  'Proposta / Em decisão': 'Proposta',
}
export const nomeCurtoEstado = (e: string) => CURTO[e as Estado] ?? e

export type ItemQuadro = { label: string; valor: number | string; detalhe?: string }

// Faixa compacta de números (quadro do dia, custo por lead): uma linha
// com divisórias no computador, três por linha no telemóvel.
export function FaixaNumeros({ titulo, itens }: { titulo: string; itens: ItemQuadro[] }) {
  return (
    <section className="mt-5">
      <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">{titulo}</h2>
      <div className="mt-1.5 grid grid-cols-3 overflow-hidden rounded-xl border border-border-subtle bg-surface sm:flex sm:divide-x sm:divide-border-subtle">
        {itens.map((i) => (
          <div key={i.label} className="min-w-0 flex-1 px-3 py-2 max-sm:border-b max-sm:border-border-subtle" title={i.detalhe}>
            <p className="font-mono text-lg font-semibold leading-tight tabular-nums text-foreground">{i.valor}</p>
            <p className="truncate text-[11px] text-muted">{i.label}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

// Funil dos últimos 90 dias (quantas leads passaram por cada etapa), em
// forma de funil, e ao lado quantas estão hoje em cada estado.
export function FunilVisual({
  funil,
  dias,
  agora,
}: {
  funil: MetricasFunil
  dias: number
  agora: Record<string, number>
}) {
  const total = funil.total
  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0)
  const emAberto = Object.entries(agora)
    .filter(([e]) => e !== 'Ganha' && e !== 'Perdida')
    .reduce((s, [, n]) => s + n, 0)
  const ordem = Object.keys(ESTADOS_LEAD) as Estado[]
  // A escala é a dos estados em aberto; ganhas e perdidas (que se
  // acumulam) ficam no máximo com a barra cheia.
  const maximo = Math.max(0, ...ordem.filter((e) => e !== 'Ganha' && e !== 'Perdida').map((e) => agora[e] ?? 0))

  return (
    <section className="mt-5 grid gap-3 lg:grid-cols-[3fr_2fr]">
      <div className="rounded-xl border border-border-subtle bg-surface p-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">Funil · últimos {dias} dias</h2>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            <Pilula titulo={`Leads que chegaram a "Ganha" ÷ total de leads no período.`}>
              Conversão <b>{Math.round(funil.taxaConversao * 100)}%</b>
            </Pilula>
            <Pilula titulo={`"Experimental realizada" ÷ (agendadas + falhadas + realizadas).`}>
              Vieram à exp. <b>{funil.taxaComparecimento != null ? `${Math.round(funil.taxaComparecimento * 100)}%` : '—'}</b>
            </Pilula>
            <Pilula titulo={`Horas entre a criação da lead e a 1ª mudança a partir de "Nova".`}>
              1º contacto <b>{funil.horasMediasPrimeiroContacto != null ? `${Math.round(funil.horasMediasPrimeiroContacto)} h` : '—'}</b>
            </Pilula>
          </div>
        </div>

        <div className="mt-2.5 flex flex-col gap-1">
          {CAMINHO.map((etapa) => {
            // "Nova" é a entrada: todas as leads do período começam aí.
            const n = etapa === 'Nova' ? total : (funil.porEtapa[etapa] ?? 0)
            const largura = Math.max(total > 0 ? (n / total) * 100 : 0, n > 0 ? 4 : 0)
            return (
              <div key={etapa} className="grid grid-cols-[6.5rem_1fr_4.5rem] items-center gap-2 text-xs">
                <span className="truncate text-foreground">{etapa === 'Nova' ? 'Entraram' : nomeCurtoEstado(etapa)}</span>
                <div className="flex h-4 justify-center rounded bg-foreground/[0.04]">
                  <div className={`h-full rounded ${etapa === 'Ganha' ? 'bg-brand' : 'bg-brand/60'}`} style={{ width: `${largura}%` }} />
                </div>
                <span className="text-right font-mono tabular-nums text-muted">
                  <b className="text-foreground">{n}</b> · {pct(n)}%
                </span>
              </div>
            )
          })}
        </div>
        <p className="mt-2 text-[11px] text-muted">
          Ficaram pelo caminho: falhou a experimental <b className="text-foreground">{funil.porEtapa['Falhou a experimental'] ?? 0}</b> ·
          perdidas <b className="text-foreground">{funil.porEtapa['Perdida'] ?? 0}</b>
        </p>
      </div>

      <div className="rounded-xl border border-border-subtle bg-surface p-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">Agora</h2>
          <span className="text-[11px] text-muted">
            <b className="font-mono text-foreground">{emAberto}</b> em aberto
          </span>
        </div>
        {/* Uma linha por estado, com uma barra do tamanho de quantas lá estão. */}
        <ul className="mt-2.5 flex flex-col gap-1 text-xs">
          {ordem.map((e) => {
            const n = agora[e] ?? 0
            const fechada = e === 'Ganha' || e === 'Perdida'
            const cor = e === 'Falhou a experimental' ? 'bg-red-500/70' : fechada ? 'bg-foreground/20' : 'bg-brand/60'
            return (
              <li key={e} className="grid grid-cols-[6.5rem_1fr_2rem] items-center gap-2">
                <span className={`truncate ${fechada ? 'text-muted' : 'text-foreground'}`}>{nomeCurtoEstado(e)}</span>
                <div className="h-2 rounded-full bg-foreground/[0.04]">
                  <div className={`h-full rounded-full ${cor}`} style={{ width: `${maximo > 0 ? Math.min(100, Math.max((n / maximo) * 100, n > 0 ? 3 : 0)) : 0}%` }} />
                </div>
                <span className="text-right font-mono tabular-nums text-foreground">{n}</span>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

function Pilula({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <span title={titulo} className="rounded-full bg-foreground/[0.05] px-2 py-0.5 text-muted [&_b]:font-semibold [&_b]:text-foreground">
      {children}
    </span>
  )
}
