import Link from '@/components/LinkRapido'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug, getEquipaDoEstudio } from '@/lib/data/estudios'
import { criarLead } from '../actions'
import LeadForm from '../LeadForm'
import { ArrowLeft } from 'lucide-react'

export default async function NovoLeadPage({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string }>
  searchParams: Promise<{ error?: string }>
}) {
  const { estudio: slug } = await params
  const { error } = await searchParams

  const supabase = await createClient()
  const estudio = await getEstudioPorSlug(supabase, slug)
  if (!estudio) {
    notFound()
  }
  const pts = await getEquipaDoEstudio(supabase, estudio.id)

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8">
      <Link
        href={`/painel/${slug}/leads`}
        className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Leads
      </Link>

      <h1 className="mt-3 text-[26px] font-semibold tracking-[-0.022em] sm:text-[28px] text-foreground">Novo lead</h1>

      <LeadForm
        estudioSlug={slug}
        estudioId={estudio.id}
        pts={pts}
        action={criarLead}
        error={error}
      />
    </div>
  )
}
