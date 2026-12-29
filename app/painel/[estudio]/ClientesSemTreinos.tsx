import Link from 'next/link'
import { CalendarX, ChevronDown } from 'lucide-react'

// Clientes sem treinos marcados: um aviso na linha dos avisos da Agenda;
// toca-se para ver os nomes (cada um abre a ficha do cliente). Some
// sozinho quando o treino fica marcado. A lista abre por cima da página,
// para não a empurrar para baixo.
export default function ClientesSemTreinos({
  clientes,
  slug,
}: {
  clientes: { id: string; nome: string }[]
  slug: string
}) {
  if (clientes.length === 0) return null
  return (
    <details className="group relative">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-atencao hover:underline [&::-webkit-details-marker]:hidden">
        <CalendarX className="h-3.5 w-3.5 shrink-0" />
        {clientes.length === 1 ? '1 cliente sem treinos marcados' : `${clientes.length} clientes sem treinos marcados`}
        <ChevronDown className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="vidro-popover menu-entra absolute top-full left-0 z-40 mt-1.5 flex w-[min(92vw,34rem)] flex-wrap items-center gap-1.5 rounded-xl p-2.5 ring-1 ring-border-subtle">
        {clientes.map((c) => (
          <Link
            key={c.id}
            href={`/painel/${slug}/clientes/${c.id}`}
            className="rounded-full bg-foreground/[.06] px-2.5 py-1 text-xs font-semibold text-foreground transition-colors hover:bg-foreground/[.11]"
          >
            {c.nome}
          </Link>
        ))}
        <Link
          href={`/painel/${slug}/alertas?tipo=cliente_sem_treino_agendado`}
          className="px-1.5 text-xs font-medium text-muted underline underline-offset-2 hover:text-foreground"
        >
          Ver nos alertas
        </Link>
      </div>
    </details>
  )
}
