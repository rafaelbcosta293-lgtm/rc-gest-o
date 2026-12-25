import type { ReactNode } from 'react'
import { saudacao } from '@/lib/data/visaoGeral'

// O topo das páginas iniciais (Administração, estúdios, Coordenação): a
// data por extenso e a saudação, como na Visão geral (guia visual do
// dono, 21 dez 2026). À direita, opcional, os seletores da página.

export function horaEmLisboa(): number {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', hour: '2-digit', hourCycle: 'h23' }).format(new Date()))
}

export function dataPorExtenso(hoje: string): string {
  const d = new Date(`${hoje}T12:00:00Z`)
  const txt = new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(d)
  return txt.charAt(0).toUpperCase() + txt.slice(1)
}

export default function CabecalhoDoDia({
  hoje,
  nome,
  contexto,
  compacto = false,
  children,
}: {
  hoje: string
  // Primeiro nome de quem entrou (nada nas contas partilhadas).
  nome?: string | null
  // Ao lado da data, ex.: "Fátima" ou "Fátima e Leiria".
  contexto?: ReactNode
  // Mais baixo, para a Agenda começar mais acima.
  compacto?: boolean
  children?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted">
          {dataPorExtenso(hoje)}
          {contexto && <span aria-hidden>·</span>}
          {contexto}
        </p>
        <h1 className={`mt-0.5 font-normal tracking-tight text-foreground ${compacto ? 'text-2xl' : 'text-[34px] leading-tight'}`}>
          {saudacao(horaEmLisboa())}
          {nome ? `, ${nome}` : ''}
        </h1>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}
