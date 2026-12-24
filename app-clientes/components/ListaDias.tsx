import type { ReactNode } from 'react'
import { diaDoMes, diaSemanaCurto, tituloDia } from '@/lib/datas'

// As aulas dia a dia, com uma fila de dias presa ao topo. Recebe os
// cartões já feitos: serve à lista do servidor (ListaAulas) e à vista
// "Lista" das VistasAulas, sem enviar os cartões duas vezes.
export type DiaDeAulas = { dia: string; ids: string[]; reservada: boolean }

export default function ListaDias({ dias, hoje, cartoes }: { dias: DiaDeAulas[]; hoje: string; cartoes: Record<string, ReactNode> }) {
  return (
    <>
      {dias.length > 1 && (
        <nav aria-label="Dias" className="sem-barra sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 -mx-4 mt-1 flex gap-2 overflow-x-auto border-b border-border/70 bg-background px-4 pt-2 pb-3">
          {dias.map(({ dia: d, reservada }) => (
            <a
              key={d}
              href={`#dia-${d}`}
              className={`relative flex h-14 w-[3.25rem] shrink-0 flex-col items-center justify-center rounded-2xl ring-1 active:scale-95 ${d === hoje ? 'bg-ink text-on-ink ring-ink' : 'bg-surface text-foreground ring-border'}`}
            >
              <span className={`text-[0.65rem] leading-none font-semibold tracking-wide uppercase ${d === hoje ? 'text-brand dark:text-[#7a5f1a]' : 'text-muted'}`}>{d === hoje ? 'hoje' : diaSemanaCurto(d)}</span>
              <span className="mt-1 text-lg leading-none font-bold tabular-nums">{diaDoMes(d)}</span>
              {reservada && (
                <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500">
                  <span className="sr-only">tem uma aula reservada</span>
                </span>
              )}
            </a>
          ))}
        </nav>
      )}

      {dias.map(({ dia, ids }) => (
        <section key={dia} id={`dia-${dia}`} className="scroll-mt-36 pt-5">
          <h3 className="mb-2.5 px-1 text-[0.8rem] font-semibold tracking-[0.08em] text-muted uppercase">{tituloDia(dia, hoje)}</h3>
          <ul className="space-y-3">{ids.map((id) => cartoes[id])}</ul>
        </section>
      ))}
    </>
  )
}
