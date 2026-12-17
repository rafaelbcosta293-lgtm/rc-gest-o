import type { SupabaseClient } from '@supabase/supabase-js'
import { Smartphone } from 'lucide-react'
import Link from '@/components/LinkRapido'
import { nomeCurto } from '@/lib/data/clientes'
import { marcarRegistosVistos, recusarPedidoApp } from '@/app/painel/pedidosAppActions'
import { lerPedidoVoucher, resumoPedidoVoucher } from '@/lib/appClientes/pedidos'

type ClienteNome = { nome: string; nome_preferido: string | null } | null

// Faixa no topo das páginas do estúdio, com o que chega da app do
// cliente e pede a atenção da equipa:
// - pedidos de desmarcação de treinos (a equipa desmarca na Agenda — o
//   pedido fecha-se sozinho — ou recusa aqui);
// - vouchers de oferta pedidos na app (a equipa combina com o cliente e
//   regista a venda em Pagamentos → Vouchers, já preenchida; o cliente
//   recebe o código na app);
// - treinos concluídos na app com notas para os PTs verem.
export default async function AvisoPedidosApp({ supabase, estudioId, slug }: { supabase: SupabaseClient; estudioId: number; slug: string }) {
  const [{ data: pedidosData }, { data: registosData }] = await Promise.all([
    supabase
      .from('app_clientes_pedidos')
      .select('id, tipo, alvo, nota, criado_em, cliente:clientes(nome, nome_preferido)')
      .eq('estudio_id', estudioId)
      .eq('estado', 'em_analise')
      .order('criado_em')
      .limit(20),
    supabase
      .from('planos_registos_cliente')
      .select('id, cliente_id, sessao_id, data, notas, nota_final, cliente:clientes(nome, nome_preferido)')
      .eq('estudio_id', estudioId)
      .is('visto_em', null)
      .not('concluido_em', 'is', null)
      .order('recebido_em', { ascending: false })
      .limit(10),
  ])
  const pedidos = (pedidosData ?? []).filter((p) => p.tipo !== 'voucher')
  const vouchers = (pedidosData ?? []).filter((p) => p.tipo === 'voucher')
  const registos = registosData ?? []
  if (pedidos.length === 0 && vouchers.length === 0 && registos.length === 0) return null
  const { data: eventos } = await supabase.from('agenda_eventos').select('id, data, hora_inicio').in('id', pedidos.map((p) => p.alvo))
  const ev = new Map((eventos ?? []).map((e) => [e.id as string, e]))
  const quando = (id: string) => {
    const e = ev.get(id)
    if (!e) return 'treino'
    const [, m, d] = (e.data as string).split('-')
    return `treino de ${d}/${m} às ${(e.hora_inicio as string).slice(0, 5)}`
  }

  return (
    <div role="status" className="bg-violet-100 px-4 py-2 text-sm text-violet-950 dark:bg-violet-950 dark:text-violet-100">
      <div className="flex items-start gap-3">
        <Smartphone className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="min-w-0 flex-1 space-y-1">
          {pedidos.length > 0 && <p className="font-semibold">Pedidos de desmarcação na app do cliente</p>}
          {pedidos.map((p) => {
            const c = p.cliente as unknown as ClienteNome
            return (
              <div key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  <strong>{c ? nomeCurto(c.nome, c.nome_preferido) : 'Cliente'}</strong> quer desmarcar o {quando(p.alvo)}
                  {p.nota && <span className="opacity-80"> — “{p.nota}”</span>}
                </span>
                <Link href={`/painel/${slug}/agenda/${p.alvo}`} className="font-medium underline underline-offset-2">
                  Desmarcar na agenda
                </Link>
                <form action={recusarPedidoApp} className="flex items-center gap-1">
                  <input type="hidden" name="id" value={p.id} />
                  <input
                    name="resposta"
                    placeholder="Motivo (opcional)"
                    maxLength={200}
                    className="h-7 w-44 rounded border border-violet-300 bg-white/70 px-2 text-xs text-violet-950 dark:bg-violet-900/50 dark:text-violet-100"
                  />
                  <button className="h-7 rounded border border-violet-400 px-2 text-xs font-semibold hover:bg-violet-200 dark:hover:bg-violet-900">Recusar</button>
                </form>
              </div>
            )
          })}
          {vouchers.length > 0 && <p className={`font-semibold ${pedidos.length ? 'pt-1' : ''}`}>Vouchers de oferta pedidos na app</p>}
          {vouchers.map((p) => {
            const c = p.cliente as unknown as ClienteNome
            const v = lerPedidoVoucher(p.nota as string | null)
            return (
              <div key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  <strong>{c ? nomeCurto(c.nome, c.nome_preferido) : 'Cliente'}</strong> quer oferecer {v ? resumoPedidoVoucher(v) : 'um voucher'}
                  {v?.mensagem && <span className="opacity-80"> — “{v.mensagem}”</span>}
                </span>
                <Link href={`/painel/${slug}/pagamentos?pedidoVoucher=${p.id}#registar`} className="font-medium underline underline-offset-2">
                  Registar a venda
                </Link>
                <form action={recusarPedidoApp} className="flex items-center gap-1">
                  <input type="hidden" name="id" value={p.id} />
                  <input
                    name="resposta"
                    placeholder="Motivo (opcional)"
                    maxLength={200}
                    className="h-7 w-44 rounded border border-violet-300 bg-white/70 px-2 text-xs text-violet-950 dark:bg-violet-900/50 dark:text-violet-100"
                  />
                  <button className="h-7 rounded border border-violet-400 px-2 text-xs font-semibold hover:bg-violet-200 dark:hover:bg-violet-900">Recusar</button>
                </form>
              </div>
            )
          })}
          {registos.length > 0 && <p className={`font-semibold ${pedidos.length || vouchers.length ? 'pt-1' : ''}`}>Treinos registados na app</p>}
          {registos.map((r) => {
            const c = r.cliente as unknown as ClienteNome
            const n = Array.isArray(r.notas) ? r.notas.length : 0
            const [, m, d] = (r.data as string).split('-')
            const detalhe = [n ? `${n} nota${n === 1 ? '' : 's'}` : null, r.nota_final ? 'nota final' : null].filter(Boolean).join(' · ')
            const href = r.sessao_id ? `/painel/${slug}/treinos/${r.cliente_id}/treino/${r.sessao_id}` : `/painel/${slug}/treinos/${r.cliente_id}`
            return (
              <div key={r.id as string} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                  <strong>{c ? nomeCurto(c.nome, c.nome_preferido) : 'Cliente'}</strong> concluiu o treino de {d}/{m}
                  {detalhe && <span className="opacity-80"> ({detalhe})</span>}
                </span>
                <Link href={href} className="font-medium underline underline-offset-2">
                  Ver
                </Link>
                <form action={marcarRegistosVistos}>
                  <input type="hidden" name="ids" value={r.id as string} />
                  <button className="h-7 rounded border border-violet-400 px-2 text-xs font-semibold hover:bg-violet-200 dark:hover:bg-violet-900">Visto</button>
                </form>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}