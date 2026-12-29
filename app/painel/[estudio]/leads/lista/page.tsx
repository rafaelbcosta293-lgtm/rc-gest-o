import Link from '@/components/LinkRapido'
import { ChevronLeft } from 'lucide-react'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug, getEquipaDoEstudio } from '@/lib/data/estudios'
import { CANAL_WALK_IN, canalDaOrigem } from '@/lib/data/relatorioComercial'
import TabelaLeads, { type LinhaLead } from './TabelaLeads'

export default async function ListaLeadsPage({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string }>
  searchParams: Promise<{ estado?: string }>
}) {
  const [{ estudio: slug }, { estado }] = await Promise.all([params, searchParams])
  const supabase = await createClient()
  const estudio = await getEstudioPorSlug(supabase, slug)
  if (!estudio) notFound()

  const [{ data, error }, pts] = await Promise.all([
    supabase
      .from('leads')
      .select(
        'id, nome, telefone, email, estado, origem, walk_in, campanha, temperatura, responsavel_id, entrada, objetivo, interesse, modalidade_interesse, disponibilidade, proximo_contacto, visita_data, visita_hora, valor_potencial, motivo_perda, nota, cliente_id, responsavel:perfis!responsavel_id(nome)'
      )
      .eq('estudio_id', estudio.id)
      .order('entrada', { ascending: false }),
    getEquipaDoEstudio(supabase, estudio.id),
  ])
  if (error) throw new Error(error.message)

  type Bruta = Omit<LinhaLead, 'canal' | 'responsavel' | 'tentativas' | 'ultimo_contacto' | 'ultimo_resultado'> & {
    walk_in: boolean
    origem: string | null
    responsavel: { nome: string } | null
  }
  const brutas = (data ?? []) as unknown as Bruta[]

  // Contactos de cada lead: quantos e o último (aos blocos, para não
  // passar do tamanho máximo de um pedido).
  const contactos = new Map<string, { n: number; data: string; resultado: string; criado: string }>()
  const ids = brutas.map((l) => l.id)
  for (let i = 0; i < ids.length; i += 200) {
    const { data: cs, error: e } = await supabase
      .from('lead_contactos')
      .select('lead_id, data, resultado, criado_em')
      .in('lead_id', ids.slice(i, i + 200))
    if (e) throw new Error(e.message)
    for (const c of cs ?? []) {
      const atual = contactos.get(c.lead_id)
      const maisRecente = !atual || c.data > atual.data || (c.data === atual.data && c.criado_em > atual.criado)
      contactos.set(c.lead_id, {
        n: (atual?.n ?? 0) + 1,
        data: maisRecente ? c.data : atual.data,
        resultado: maisRecente ? c.resultado : atual.resultado,
        criado: maisRecente ? c.criado_em : atual.criado,
      })
    }
  }

  const linhas: LinhaLead[] = brutas.map((l) => {
    const c = contactos.get(l.id)
    return {
      ...l,
      canal: l.walk_in ? CANAL_WALK_IN : l.origem ? canalDaOrigem(l.origem) : null,
      responsavel: l.responsavel?.nome ?? null,
      tentativas: c?.n ?? 0,
      ultimo_contacto: c?.data ?? null,
      ultimo_resultado: c?.resultado ?? null,
    }
  })

  return (
    <div className="mx-auto max-w-[1800px] px-4 py-8">
      <Link href={`/painel/${slug}/leads`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
        <ChevronLeft className="h-4 w-4" /> Leads
      </Link>
      <h1 className="mt-1 text-[26px] font-semibold tracking-[-0.022em] sm:text-[28px] text-foreground">Lista de leads</h1>
      <p className="mt-1 text-sm text-muted">
        {estudio.nome} · {linhas.length} {linhas.length === 1 ? 'lead' : 'leads'}
      </p>
      <TabelaLeads slug={slug} linhas={linhas} pts={pts.map((p) => ({ id: p.id, nome: p.nome }))} estadoInicial={estado ?? ''} />
    </div>
  )
}
