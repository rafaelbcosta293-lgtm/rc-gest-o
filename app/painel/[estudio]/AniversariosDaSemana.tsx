import { Cake } from 'lucide-react'
import Link from '@/components/LinkRapido'
import type { AniversarioDaSemana } from '@/lib/data/aniversarios'

// Aniversários dos próximos 7 dias, no Início do estúdio (pedido de 23
// dez 2026): para quem está no estúdio saber a quem dar os parabéns em
// pessoa, e quando essa pessoa vem treinar.
const DIA = new Intl.DateTimeFormat('pt-PT', { weekday: 'short', day: 'numeric' })

function quando(a: AniversarioDaSemana) {
  if (a.dias === 0) return 'Hoje'
  if (a.dias === 1) return 'Amanhã'
  return DIA.format(a.data).replace('.', '')
}

function treinoDe(a: AniversarioDaSemana) {
  if (!a.treino) return 'sem treino marcado'
  if (a.noDia) return `treina às ${a.treino.hora}`
  const d = new Date(`${a.treino.data}T12:00:00`)
  return `treina ${DIA.format(d).replace('.', '')} às ${a.treino.hora}`
}

export default function AniversariosDaSemana({ slug, lista }: { slug: string; lista: AniversarioDaSemana[] }) {
  return (
    <div className="col-span-3 flex flex-col rounded-2xl border border-border-subtle bg-surface px-3 py-2.5 shadow-card sm:px-4 sm:py-3">
      <Link href={`/painel/${slug}/clientes/aniversarios`} className="flex items-center gap-1 text-[10px] leading-tight font-semibold tracking-wider text-muted uppercase hover:text-foreground sm:text-[11px]">
        <Cake className="h-3.5 w-3.5" strokeWidth={2.25} /> Aniversários da semana
      </Link>
      {lista.length === 0 ? (
        <p className="mt-1 text-sm text-muted">Ninguém faz anos nos próximos 7 dias.</p>
      ) : (
        <ul className="mt-1 max-h-28 space-y-0.5 overflow-y-auto text-sm">
          {lista.map((a) => (
            <li key={a.id} className="flex items-baseline gap-2">
              <span className={`w-14 shrink-0 text-xs font-semibold ${a.dias === 0 ? 'text-accent' : 'text-muted'}`}>{quando(a)}</span>
              <Link href={`/painel/${slug}/clientes/${a.id}`} className="min-w-0 truncate font-medium text-foreground hover:underline">
                {a.nome}
              </Link>
              <span className="shrink-0 text-xs text-muted">{a.idade} anos</span>
              <span className={`ml-auto shrink-0 text-xs ${a.treino ? 'text-muted' : 'text-amber-600'}`}>{treinoDe(a)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
