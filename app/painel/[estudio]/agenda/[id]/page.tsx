import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

// A página própria de um evento deixou de existir (pedido do Rafael, 24 dez
// 2026: um só formulário). Os links antigos — e os avisos da app do cliente
// — abrem a Agenda na semana do evento, com a janela dele aberta. Um erro
// de uma ação antiga aparece por cima da Agenda.
export default async function EventoAgendaPage({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string; id: string }>
  searchParams: Promise<{ error?: string }>
}) {
  const { estudio: slug, id } = await params
  const { error } = await searchParams
  const supabase = await createClient()
  const { data: evento } = await supabase.from('agenda_eventos').select('data').eq('id', id).maybeSingle()
  const q = new URLSearchParams()
  if (evento?.data) {
    q.set('data', evento.data as string)
    q.set('evento', id)
  }
  if (error) q.set('error', error)
  const qs = q.toString()
  redirect(`/painel/${slug}/agenda${qs ? `?${qs}` : ''}`)
}
