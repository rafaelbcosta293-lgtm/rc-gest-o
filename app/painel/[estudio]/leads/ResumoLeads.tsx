import NumeroBaixo from '@/components/painel/NumeroBaixo'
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

// Números do dia e custo por lead.
// Uma fila de números com o cartão baixo comum a todas as páginas
// (components/painel/NumeroBaixo). "destaquePrimeiro": o primeiro dourado.
export function FaixaNumeros({ titulo, itens, destaquePrimeiro = false }: { titulo: string; itens: ItemQuadro[]; destaquePrimeiro?: boolean }) {
  const colunas = itens.length >= 6 ? 'sm:grid-cols-6' : itens.length === 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'
  return (
    <section className="mt-5">
      <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">{titulo}</h2>
      <div className={`rc-cascata mt-1.5 grid grid-cols-3 gap-2 sm:gap-3 ${colunas}`}>
        {itens.map((i, n) => (
          <NumeroBaixo key={i.label} label={i.label} valor={i.valor} extra={i.detalhe} destaque={destaquePrimeiro && n === 0} />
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
      <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-card">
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
                  <div className={`rc-cresce-x h-full rounded ${etapa === 'Ganha' ? 'bg-brand' : 'bg-brand/60'}`} style={{ width: `${largura}%` }} />
                </div>
                <span className="text-right tabular-nums text-muted">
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

      <div className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-card">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted">Agora</h2>
          <span className="text-[11px] text-muted">
            <b className="tabular-nums text-foreground">{emAberto}</b> em aberto
          </span>
        </div>
        {/* Uma linha por estado, com uma barra do tamanho de quantas lá estão. */}
        <ul className="mt-2.5 flex flex-col gap-1 text-xs">
          {ordem.map((e) => {
            const n = agora[e] ?? 0
            const fechada = e === 'Ganha' || e === 'Perdida'
            const cor = e === 'Falhou a experimental' ? 'bg-erro-cheio/70' : fechada ? 'bg-foreground/20' : 'bg-brand/60'
            return (
              <li key={e} className="grid grid-cols-[6.5rem_1fr_2rem] items-center gap-2">
                <span className={`truncate ${fechada ? 'text-muted' : 'text-foreground'}`}>{nomeCurtoEstado(e)}</span>
                <div className="h-2 rounded-full bg-foreground/[0.04]">
                  <div className={`rc-cresce-x h-full rounded-full ${cor}`} style={{ width: `${maximo > 0 ? Math.min(100, Math.max((n / maximo) * 100, n > 0 ? 3 : 0)) : 0}%` }} />
                </div>
                <span className="text-right tabular-nums text-foreground">{n}</span>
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
