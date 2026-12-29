import Link from '@/components/LinkRapido'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug, getEquipaDoEstudio } from '@/lib/data/estudios'
import { getCatalogoExercicios } from '@/lib/data/catalogo'
import PlanoExperimentalForm from './PlanoExperimentalForm'
import type { LinhaExperimental } from './actions'

// Plano de treino de uma Sessão experimental: só se chega aqui pela janela
// do evento na Agenda, e o plano só existe ligado a esse evento.
export default async function PlanoExperimentalPage({
  params,
}: {
  params: Promise<{ estudio: string; eventoId: string }>
}) {
  const { estudio: slug, eventoId } = await params
  const supabase = await createClient()
  const [estudio, { data: evento }, { data: plano }, catalogo] = await Promise.all([
    getEstudioPorSlug(supabase, slug),
    supabase
      .from('agenda_eventos')
      .select('id, estudio_id, tipo, titulo, data, hora_inicio, pt_id')
      .eq('id', eventoId)
      .maybeSingle(),
    supabase
      .from('planos_experimentais')
      .select('pt_id, nota, exercicios')
      .eq('agenda_evento_id', eventoId)
      .maybeSingle(),
    getCatalogoExercicios(supabase),
  ])
  if (!estudio || !evento || evento.estudio_id !== estudio.id || evento.tipo !== 'Sessão experimental') notFound()

  const equipa = await getEquipaDoEstudio(supabase, estudio.id, plano?.pt_id ?? evento.pt_id)
  const dataLonga = new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(
    new Date(`${evento.data}T00:00:00Z`)
  )

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <Link
        href={`/painel/${slug}/agenda?data=${evento.data}`}
        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Agenda
      </Link>
      <div>
        <h1 className="text-xl font-semibold">Plano da sessão experimental</h1>
        <p className="text-sm text-muted">
          {evento.titulo || 'Sessão experimental'} · {dataLonga}
          {evento.hora_inicio ? ` · ${String(evento.hora_inicio).slice(0, 5)}` : ''}
        </p>
      </div>
      <PlanoExperimentalForm
        estudioSlug={slug}
        eventoId={evento.id}
        equipa={equipa.map((p) => ({ id: p.id, nome: p.nome }))}
        catalogo={catalogo}
        existe={!!plano}
        inicial={{
          ptId: plano?.pt_id ?? evento.pt_id ?? '',
          nota: plano?.nota ?? '',
          linhas: (plano?.exercicios as LinhaExperimental[] | undefined) ?? [],
        }}
      />
    </div>
  )
}
