import { Banknote, CreditCard, Smartphone } from 'lucide-react'
import type { GrupoEntradas, GrupoMetodo } from '@/lib/data/fechoCaixa'

const euros = (v: number) => `${v.toFixed(2).replace('.', ',')} €`

const ANCORA: Record<GrupoMetodo, string> = {
  'Numerário': 'numerario',
  'MB Way': 'mbway',
  'TPA / Transferências': 'tpa',
}

const ICONE: Record<GrupoMetodo, typeof Banknote> = {
  'Numerário': Banknote,
  'MB Way': Smartphone,
  'TPA / Transferências': CreditCard,
}

// Os pagamentos do dia como no fecho em Excel: um bloco por método, e
// em cada bloco os pagamentos juntos por tipo, com o total de cada um.
// Serve para quem fecha a caixa conferir linha a linha.
// Os instrutores só veem os totais do numerário (pedido do dono, 18 dez
// 2026): é o que precisam para a gaveta. Os totais de MB Way, TPA e do
// dia ficam para a gestão. As linhas, com o valor de cada uma, aparecem
// a todos, para se poder conferir cada pagamento.
export default function EntradasPorMetodo({ grupos, verTotais }: { grupos: GrupoEntradas[]; verTotais: boolean }) {
  const mostraTotal = (g: GrupoEntradas) => verTotais || g.grupo === 'Numerário'
  const totalDia = grupos.reduce((s, g) => s + g.total, 0)
  const nLinhas = grupos.reduce((s, g) => s + g.linhas.length, 0)

  return (
    <section className="mt-8">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
          Pagamentos de hoje ({nLinhas})
        </h2>
        {verTotais && <span className="text-sm font-semibold text-foreground">{euros(totalDia)}</span>}
      </div>

      {/* Os três totais lado a lado: a primeira coisa a conferir. */}
      <div className="mt-2 grid grid-cols-3 gap-2">
        {grupos.map((g) => {
          const Icone = ICONE[g.grupo]
          return (
            <a
              key={g.grupo}
              href={`#${ANCORA[g.grupo]}`}
              className="rounded-2xl border border-border-subtle bg-surface shadow-card px-3 py-2.5 hover:bg-foreground/[.04]"
            >
              <span className="flex items-center gap-1.5 text-[12px] text-muted">
                <Icone className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span className="truncate">{g.grupo === 'TPA / Transferências' ? 'TPA' : g.grupo}</span>
              </span>
              {mostraTotal(g) && (
                <span className="mt-0.5 block text-base font-bold tabular-nums text-foreground">{euros(g.total)}</span>
              )}
              <span className="block text-[12px] text-muted">
                {g.linhas.length} {g.linhas.length === 1 ? 'pagamento' : 'pagamentos'}
              </span>
            </a>
          )
        })}
      </div>

      {grupos.map((g) => {
        const Icone = ICONE[g.grupo]
        // Total de cada tipo, para o subtítulo.
        const porTipo = new Map<string, number>()
        for (const l of g.linhas) porTipo.set(l.tipo, (porTipo.get(l.tipo) ?? 0) + l.valor)
        return (
          <div key={g.grupo} id={ANCORA[g.grupo]} className="mt-4 scroll-mt-20 overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-card">
            <div className="flex items-center justify-between gap-3 border-b border-border-subtle bg-border-subtle/40 px-4 py-2.5">
              <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Icone className="h-4 w-4 text-muted" aria-hidden />
                {g.grupo}
              </span>
              {mostraTotal(g) && <span className="text-sm font-bold tabular-nums text-foreground">{euros(g.total)}</span>}
            </div>
            {g.linhas.length === 0 ? (
              <p className="px-4 py-3 text-xs text-muted">Sem pagamentos.</p>
            ) : (
              <ul>
                {g.linhas.map((l, i) => {
                  const novoTipo = i === 0 || g.linhas[i - 1].tipo !== l.tipo
                  return (
                    <li key={i}>
                      {novoTipo && (
                        <div
                          className={`flex items-center justify-between px-4 pb-1 pt-2.5 text-[12px] font-semibold uppercase tracking-wide text-muted ${i === 0 ? '' : 'border-t border-border-subtle'}`}
                        >
                          <span>{l.tipo}</span>
                          {mostraTotal(g) && <span className="tabular-nums">{euros(porTipo.get(l.tipo) ?? 0)}</span>}
                        </div>
                      )}
                      <div className="flex items-start justify-between gap-3 px-4 py-1.5">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">{l.cliente}</p>
                          <p className="truncate text-[12px] text-muted">
                            {[l.descricao, l.metodo && g.grupo === 'TPA / Transferências' ? l.metodo : null, l.quem && `recebido por ${l.quem}`]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        </div>
                        <span className="shrink-0 text-sm font-semibold tabular-nums text-foreground">{euros(l.valor)}</span>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )
      })}
    </section>
  )
}
