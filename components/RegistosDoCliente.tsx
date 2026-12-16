import type { SupabaseClient } from '@supabase/supabase-js'
import { Smartphone } from 'lucide-react'
import SubmitButton from '@/components/SubmitButton'
import { marcarRegistosVistos } from '@/app/painel/pedidosAppActions'

type NotaExercicio = { i: number; exercicio: string; nota: string }
type Registo = {
  id: string
  data: string
  notas: NotaExercicio[] | null
  nota_final: string | null
  concluido_em: string | null
  visto_em: string | null
}

const dataCurta = (iso: string) => {
  const [, m, d] = iso.split('-')
  return `${d}/${m}`
}

// O que o cliente registou na app ao seguir este plano: notas livres por
// exercício (cargas, como correu) e a nota final do treino.
export default async function RegistosDoCliente({ supabase, sessaoId }: { supabase: SupabaseClient; sessaoId: string }) {
  const { data } = await supabase
    .from('planos_registos_cliente')
    .select('id, data, notas, nota_final, concluido_em, visto_em')
    .eq('sessao_id', sessaoId)
    .order('data', { ascending: false })
    .limit(12)
  const registos = ((data ?? []) as Registo[]).filter((r) => (r.notas?.length ?? 0) > 0 || r.nota_final || r.concluido_em)
  if (registos.length === 0) return null
  const porVer = registos.filter((r) => !r.visto_em).map((r) => r.id)

  return (
    <section className="mt-4 rounded-xl border border-violet-300 bg-violet-50/60 p-3 dark:border-violet-800 dark:bg-violet-950/40">
      <div className="flex flex-wrap items-center gap-2">
        <Smartphone className="h-4 w-4 text-violet-700 dark:text-violet-300" />
        <h2 className="text-sm font-bold text-foreground">O que o cliente registou na app</h2>
        {porVer.length > 0 && (
          <form action={marcarRegistosVistos} className="ml-auto">
            <input type="hidden" name="ids" value={porVer.join(',')} />
            <SubmitButton
              pendingText="A marcar…"
              className="rounded-full border border-violet-400 bg-surface px-3 py-1 text-xs font-bold text-violet-900 hover:bg-violet-100 dark:text-violet-100 dark:hover:bg-violet-900"
            >
              Marcar como visto
            </SubmitButton>
          </form>
        )}
      </div>
      <ul className="mt-2 flex flex-col gap-3">
        {registos.map((r) => (
          <li key={r.id} className="text-sm">
            <p className="font-semibold text-foreground">
              {dataCurta(r.data)}
              <span className="ml-2 text-xs font-normal text-muted">{r.concluido_em ? 'treino concluído' : 'em curso'}</span>
              {!r.visto_em && <span className="ml-2 rounded-full bg-violet-600 px-1.5 py-0.5 text-[11px] font-semibold text-white">Novo</span>}
            </p>
            {(r.notas ?? []).length > 0 && (
              <ul className="mt-1 space-y-0.5">
                {(r.notas ?? []).map((n) => (
                  <li key={n.i} className="text-foreground">
                    <span className="text-muted">{n.exercicio || `Exercício ${n.i + 1}`}:</span> {n.nota}
                  </li>
                ))}
              </ul>
            )}
            {r.nota_final && <p className="mt-1 rounded-lg bg-surface px-2 py-1 text-foreground">“{r.nota_final}”</p>}
          </li>
        ))}
      </ul>
    </section>
  )
}
