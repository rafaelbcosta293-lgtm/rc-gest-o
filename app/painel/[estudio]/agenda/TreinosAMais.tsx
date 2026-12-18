import Link from '@/components/LinkRapido'
import { ChevronDown, TriangleAlert } from 'lucide-react'
import { textoAviso, type AvisoTreinosAMais } from '@/lib/data/treinosAMais'

// Aviso da Agenda: clientes com mais treinos marcados no mês do que o pack
// pago permite (regra em lib/data/treinosAMais.ts). Fechado por omissão;
// abre a lista, com o nome a levar à ficha do cliente.
export default function TreinosAMais({
  grupos,
  slug,
}: {
  grupos: { mes: string; avisos: AvisoTreinosAMais[] }[]
  slug: string
}) {
  if (grupos.length === 0) return null
  return (
    <div className="mt-1.5 space-y-1.5">
      {grupos.map(({ mes, avisos }) => (
        <details
          key={mes}
          className="group rounded-xl border border-[#fee685] bg-[#fffbeb] text-xs text-[#7b3306] dark:border-[#7b3306] dark:bg-[#461901]/60 dark:text-[#fee685]"
        >
          <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-2 font-semibold select-none [&::-webkit-details-marker]:hidden">
            <TriangleAlert className="h-3.5 w-3.5 shrink-0" />
            <span className="min-w-0 flex-1">
              {avisos.length === 1 ? '1 cliente' : `${avisos.length} clientes`} com mais treinos marcados do que o pack em{' '}
              {avisos[0].mes}
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180" />
          </summary>
          <ul className="divide-y divide-[#fee685] border-t border-[#fee685] px-3 dark:divide-[#7b3306] dark:border-[#7b3306]">
            {avisos.map((a) => (
              <li key={a.clienteId} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 py-1.5">
                <Link href={`/painel/${slug}/clientes/${a.clienteId}`} className="font-semibold underline-offset-2 hover:underline">
                  {a.nome}
                </Link>
                <span className="text-[#973c00] dark:text-[#ffd230]">{a.porSemana}×/semana</span>
                <span className="basis-full sm:basis-auto">{textoAviso(a)}</span>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  )
}
