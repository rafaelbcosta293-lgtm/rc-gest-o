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
        <nav aria-label="Dias" className="vidro sem-barra sticky top-[var(--topo)] z-20 -mx-4 mt-1 flex gap-2 overflow-x-auto px-4 pt-2 pb-3">
          {dias.map(({ dia: d, reservada }) => (
            <a
              key={d}
              href={`#dia-${d}`}
              className={`relative flex h-14 w-[3.25rem] shrink-0 flex-col items-center justify-center rounded-2xl transition-transform active:scale-95 ${d === hoje ? 'bg-ink text-on-ink' : 'cartao text-foreground'}`}
            >
              <span className={`text-[0.7rem] leading-none font-semibold tracking-wide uppercase ${d === hoje ? 'text-on-ink/70' : 'text-muted'}`}>{d === hoje ? 'hoje' : diaSemanaCurto(d)}</span>
              <span className="mt-1 text-lg leading-none font-semibold tabular-nums">{diaDoMes(d)}</span>
              {reservada && (
                <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-ok">
                  <span className="sr-only">tem uma aula reservada</span>
                </span>
              )}
            </a>
          ))}
        </nav>
      )}

      {dias.map(({ dia, ids }) => (
        <section key={dia} id={`dia-${dia}`} className="ancora-com-dias pt-5">
          <h3 className="mb-2 px-1 text-[0.8rem] font-semibold tracking-[0.1em] text-label uppercase">{tituloDia(dia, hoje)}</h3>
          <ul className="cartao divide-y divide-border/60 overflow-hidden rounded-[18px]">{ids.map((id) => cartoes[id])}</ul>
        </section>
      ))}
    </>
  )
}
