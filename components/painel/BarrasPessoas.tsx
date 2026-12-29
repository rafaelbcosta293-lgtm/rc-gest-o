import { COR } from '@/lib/data/coresGrafico'

// Barras horizontais, uma por pessoa (ou por item): o valor em ouro, uma
// parte dele em nogueira (ex.: treinos com plano; ouro e nogueira
// distinguem-se também para daltónicos) e, se houver, uma marca da meta
// (ex.: horas do mês). Sem estado: serve a partir do servidor. As barras
// crescem quando aparecem (rc-cresce-x); com o rato numa linha, as
// outras esbatem.
export type LinhaBarra = { id: string; rotulo: string; detalhe?: string; valor: number; parte?: number; meta?: number; texto: string; alerta?: boolean }

export default function BarrasPessoas({ linhas, legenda }: { linhas: LinhaBarra[]; legenda?: { valor: string; parte?: string; meta?: string } }) {
  if (linhas.length === 0) return <p className="mt-4 text-sm text-muted">Sem dados neste período.</p>
  const maximo = Math.max(1, ...linhas.map((l) => Math.max(l.valor, l.meta ?? 0)))
  const largura = (v: number) => `${Math.max(v > 0 ? 1.5 : 0, (v / maximo) * 100)}%`
  return (
    <>
      {legenda && (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: COR.ouro }} /> {legenda.valor}
          </span>
          {legenda.parte && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: COR.nogueira }} /> {legenda.parte}
            </span>
          )}
          {legenda.meta && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-[2px] rounded-full bg-foreground" /> {legenda.meta}
            </span>
          )}
        </div>
      )}
      <ul className="group/barras mt-4 space-y-3">
        {linhas.map((l, i) => (
          <li key={l.id} className="rc-barra-grupo [@media(hover:hover)]:group-hover/barras:opacity-45 [@media(hover:hover)]:hover:!opacity-100">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate text-foreground">
                {l.rotulo}
                {l.detalhe && <span className="ml-1.5 text-xs text-muted">{l.detalhe}</span>}
              </span>
              <span className={`shrink-0 font-semibold tabular-nums ${l.alerta ? 'text-erro' : 'text-foreground'}`}>{l.texto}</span>
            </div>
            <div className="relative mt-1 h-2.5 rounded-full" style={{ background: COR.calha }}>
              <div className="rc-cresce-x absolute inset-y-0 left-0 overflow-hidden rounded-full" style={{ width: largura(l.valor), background: COR.ouro, ['--i' as string]: i }}>
                {l.parte !== undefined && l.valor > 0 && (
                  <div className="h-full rounded-full" style={{ width: `${(Math.min(l.parte, l.valor) / l.valor) * 100}%`, background: COR.nogueira }} />
                )}
              </div>
              {l.meta !== undefined && l.meta > 0 && (
                <span className="absolute -inset-y-0.5 w-[2px] rounded-full bg-foreground" style={{ left: `calc(${(l.meta / maximo) * 100}% - 1px)` }} title={`Meta: ${l.meta}`} />
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
