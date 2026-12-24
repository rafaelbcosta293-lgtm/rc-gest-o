import { redirect } from 'next/navigation'

// Criar um evento faz-se na janela da Agenda (pedido do Rafael, 24 dez
// 2026: um só formulário). Este endereço antigo abre a Agenda nesse dia
// com a janela de criar já aberta.
export default async function NovoEventoPage({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string }>
  searchParams: Promise<{ data?: string; error?: string }>
}) {
  const { estudio: slug } = await params
  const { data, error } = await searchParams
  const q = new URLSearchParams({ novo: '1' })
  if (data && /^\d{4}-\d{2}-\d{2}$/.test(data)) q.set('data', data)
  if (error) q.set('error', error)
  redirect(`/painel/${slug}/agenda?${q.toString()}`)
}
