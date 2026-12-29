import Link from 'next/link'
import { ChevronLeft, type LucideIcon } from 'lucide-react'

// Peças visuais partilhadas por todos os ecrãs (um só sistema: títulos,
// secções, cartões, etiquetas, blocos de data e o "voltar"). Cores só por
// tokens (app/globals.css): nada de cinzentos frios nem cores de fora da
// paleta.

export function TituloPagina({ titulo, subtitulo }: { titulo: string; subtitulo?: React.ReactNode }) {
  return (
    <header className="pt-3 pb-1">
      <h1 className="text-[1.7rem] leading-tight font-bold tracking-tight">{titulo}</h1>
      {subtitulo && <p className="mt-1 text-[0.95rem] leading-snug text-muted">{subtitulo}</p>}
    </header>
  )
}

export function Seccao({ titulo, acao, children, id }: { titulo: string; acao?: React.ReactNode; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="ancora mt-7">
      <div className="mb-2.5 flex items-baseline justify-between gap-3 px-1">
        <h2 className="text-[0.8rem] font-semibold tracking-[0.1em] text-label uppercase">{titulo}</h2>
        {acao}
      </div>
      {children}
    </section>
  )
}

export function Cartao({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`cartao rounded-[18px] ${className}`}>{children}</div>
}

// "‹ Voltar" no topo dos detalhes, na cor de acento (como no iPhone).
export function Voltar({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="-ml-1.5 inline-flex h-11 items-center gap-0.5 pt-1 text-[0.95rem] font-semibold text-brand-ink transition-opacity active:opacity-60">
      <ChevronLeft className="h-5 w-5" /> {children}
    </Link>
  )
}

const TONS = {
  neutro: 'bg-soft text-label',
  ok: 'bg-ok-fundo text-ok-texto',
  aviso: 'bg-aviso-fundo text-aviso-texto',
  erro: 'bg-erro-fundo text-erro-texto',
  info: 'bg-info-fundo text-info-texto',
  espera: 'bg-espera-fundo text-espera-texto',
  ouro: 'bg-brand/20 text-brand-ink',
} as const
export type Tom = keyof typeof TONS

export function Etiqueta({ tom = 'neutro', children }: { tom?: Tom; children: React.ReactNode }) {
  return <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${TONS[tom]}`}>{children}</span>
}

const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

// Quadrado com o dia da semana e o dia do mês ("seg" / "23").
export function BlocoData({ dia, destaque = false }: { dia: string; destaque?: boolean }) {
  const d = new Date(`${dia}T12:00:00Z`)
  return (
    <div
      className={`flex h-[3.25rem] w-12 shrink-0 flex-col items-center justify-center rounded-xl ${destaque ? 'bg-ink text-on-ink' : 'bg-soft text-foreground'}`}
      aria-hidden
    >
      <span className={`text-[0.7rem] leading-none font-semibold tracking-wide uppercase ${destaque ? 'text-on-ink/70' : 'text-muted'}`}>{DIAS_CURTOS[d.getUTCDay()]}</span>
      <span className="mt-1 text-lg leading-none font-bold tabular-nums">{d.getUTCDate()}</span>
    </div>
  )
}

export function Vazio({ Icone, titulo, children }: { Icone: LucideIcon; titulo: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-7 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand/15 text-brand-ink">
        <Icone className="h-6 w-6" strokeWidth={1.8} />
      </span>
      <p className="mt-3 text-[1.05rem] font-semibold">{titulo}</p>
      {children && <div className="mt-1 text-sm leading-snug text-muted">{children}</div>}
    </div>
  )
}

// Visto (✓) num círculo que se desenha ao aparecer (sucesso). O círculo
// surge com um pequeno salto e o traço do ✓ desenha-se logo a seguir. Com
// "Reduzir movimento" aparece já feito.
export function Visto({ className = 'h-[1.1rem] w-[1.1rem]', animar = true }: { className?: string; animar?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`${className} ${animar ? 'rc-confirma' : ''}`}>
      <circle cx="12" cy="12" r="10" />
      <path d="m8 12.5 2.8 2.8L16.2 9.5" pathLength={1} className={animar ? 'rc-traco' : ''} />
    </svg>
  )
}

// Cor de cada serviço, só da paleta da marca (28 dez 2026): Treino
// Personalizado ouro, Acompanhado nogueira, Pilates terracota, Nutrição
// salva, Aulas Virtuais petróleo; o resto areia. Devolve um var() de
// app/globals.css (muda sozinha no tema escuro).
export function corDoServico(servico: string): string {
  if (/pilates/i.test(servico)) return 'var(--terracota)'
  if (/personalizado/i.test(servico)) return 'var(--ouro)'
  if (/acompanhado/i.test(servico)) return 'var(--nogueira)'
  if (/nutri/i.test(servico)) return 'var(--salva)'
  if (/virtua/i.test(servico)) return 'var(--petroleo)'
  return 'var(--areia)'
}
