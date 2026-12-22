import { redirect } from 'next/navigation'

// "Este mês", "Agora", "Relatório" e "Relatório comercial" passaram a ser
// uma só página, a Análise (pedido do Rafael, 22 de dezembro de 2026).
// Este endereço fica só para os links antigos continuarem a funcionar.
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams
  const p = new URLSearchParams()
  if (sp.estudio) p.set('estudio', sp.estudio)
  if (sp.ano && sp.mes) p.set('dia', `${sp.ano}-${String(sp.mes).padStart(2, '0')}-01`)
  const qs = p.toString()
  redirect(`/painel/admin/analise${qs ? `?${qs}` : ''}`)
}
