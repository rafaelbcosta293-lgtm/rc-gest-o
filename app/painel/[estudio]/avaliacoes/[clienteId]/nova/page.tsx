import Link from '@/components/LinkRapido'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug, getEquipaDoEstudio } from '@/lib/data/estudios'
import { criarAvaliacao } from '../../actions'
import AvaliacaoForm from '../../AvaliacaoForm'
import { ArrowLeft } from 'lucide-react'
import { dadosQuemFez } from '@/lib/data/quemFez'

export default async function NovaAvaliacaoPage({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string; clienteId: string }>
  searchParams: Promise<{ error?: string; data?: string; pt?: string }>
}) {
  const { estudio: slug, clienteId } = await params
  const { error, data: dataDoEvento, pt: ptDoEvento } = await searchParams

  const supabase = await createClient()
  const [estudio, { data: cliente }, { data: ultima }] = await Promise.all([
    getEstudioPorSlug(supabase, slug),
    supabase.from('clientes').select('id, nome, estudio_id, nascimento').eq('id', clienteId).maybeSingle(),
    // A altura raramente muda — poupa-se sempre a reescrever a cada
    // avaliação nova, ao contrário do peso/composição corporal.
    supabase
      .from('avaliacoes')
      .select('altura_cm')
      .eq('cliente_id', clienteId)
      .order('data', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])

  if (!estudio || !cliente || cliente.estudio_id !== estudio.id) {
    notFound()
  }

  const [pts, { euId }] = await Promise.all([getEquipaDoEstudio(supabase, estudio.id), dadosQuemFez()])

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Link
        href={`/painel/${slug}/avaliacoes/${clienteId}`}
        className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> {cliente.nome}
      </Link>

      <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground">
        Nova avaliação
      </h1>
      <p className="mt-1 text-sm text-muted">{cliente.nome}</p>

      <AvaliacaoForm
        estudioSlug={slug}
        clienteId={clienteId}
        pts={pts}
        nascimento={cliente.nascimento ?? null}
        alturaSugerida={ultima?.altura_cm ?? null}
        dataSugerida={dataDoEvento && /^\d{4}-\d{2}-\d{2}$/.test(dataDoEvento) ? dataDoEvento : null}
        ptSugerido={ptDoEvento ?? euId}
        action={criarAvaliacao}
        error={error}
      />
    </div>
  )
}
