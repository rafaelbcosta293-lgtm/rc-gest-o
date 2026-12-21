import Link from '@/components/LinkRapido'
import { ChevronDown, TriangleAlert } from 'lucide-react'
import { textoAviso, type AvisoTreinosAMais } from '@/lib/data/treinosAMais'

// Aviso da Agenda: clientes com mais treinos marcados no mês do que o pack
// pago permite (regra em lib/data/treinosAMais.ts). Um aviso na linha de
// avisos da Agenda (pedido do dono, 21 dez 2026: tudo na mesma linha);
// tocar abre a lista por cima da página, com o nome a levar à ficha.
export default function TreinosAMais({
  grupos,
  slug,
}: {
  grupos: { mes: string; avisos: AvisoTreinosAMais[] }[]
  slug: string
}) {
  if (grupos.length === 0) return null
  return (
    <>
      {grupos.map(({ mes, avisos }) => (
        <details key={mes} className="group relative">
          <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[#973c00] select-none dark:text-[#ffd230] [&::-webkit-details-marker]:hidden">
            <TriangleAlert className="h-3.5 w-3.5 shrink-0" />
            {avisos.length === 1 ? '1 cliente' : `${avisos.length} clientes`} com mais treinos do que o pack em {avisos[0].mes}
            <ChevronDown className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180" />
          </summary>
          <ul className="absolute top-full left-0 z-40 mt-1.5 w-[min(92vw,34rem)] divide-y divide-[#fee685] rounded-xl border border-[#fee685] bg-[#fffbeb]/80 px-3 font-normal text-[#7b3306] shadow-xl backdrop-blur-xl backdrop-saturate-150 dark:divide-[#7b3306] dark:border-[#7b3306] dark:bg-[#461901]/80 dark:text-[#fee685]">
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
    </>
  )
}
