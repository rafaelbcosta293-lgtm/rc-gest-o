import Link from '@/components/LinkRapido'
import { Barra, BarraPeriodo } from '@/components/Barra'
import { CalendarCheck2 } from 'lucide-react'
import CabecalhoPagina from '@/components/painel/CabecalhoPagina'
import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import { getEstudios } from '@/lib/data/estudios'
import { diaCurto } from '@/lib/data/presencas'
import { somarDias } from '@/lib/data/horarios'
import { areaBloqueada } from '@/lib/data/gate'
import { desbloquearCoordenacao } from '../actions'
import { corEstudio, ESTADOS_LEAD } from '@/lib/data/constantes'
import PortaSenha from '@/components/PortaSenha'
import type { Estudio, Lead } from '@/lib/supabase/database.types'
import { hojeEmLisboa } from '@/lib/data/hoje'

type LeadDoDia = Pick<Lead, 'id' | 'nome' | 'visita_hora' | 'estado'>
type SP = Record<string, string | undefined>

// Cada estúdio navega o seu próprio dia nesta página combinada, sem
// pisar o do outro — a chave de cada parâmetro leva o slug à frente
// ("fatima_dia", "leiria_dia") e comQuery preserva tudo o resto.
function comQuery(sp: SP, overrides: Record<string, string | undefined>) {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(sp)) {
    if (v !== undefined) params.set(k, v)
  }
  for (const [k, v] of Object.entries(overrides)) {
    if (v === undefined) params.delete(k)
    else params.set(k, v)
  }
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

export default async function CoordenacaoSessoesExperimentaisPage({
  searchParams,
}: {
  searchParams: Promise<SP & { erroSenha?: string }>
}) {
  const sp = await searchParams

  const supabase = await createClient()

  if (await areaBloqueada(supabase, 'coordenacao')) {
    return (
      <PortaSenha
        titulo="Coordenação — Sessões experimentais"
        destino="/painel/coordenacao/sessoes-experimentais"
        action={desbloquearCoordenacao}
        erro={sp.erroSenha}
      />
    )
  }

  const estudios = await getEstudios(supabase)

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <CabecalhoPagina titulo="Sessões experimentais" voltar={{ href: '/painel/coordenacao', rotulo: 'Resumo' }} />

      <div className="mt-6 grid grid-cols-1 gap-x-6 gap-y-8 lg:grid-cols-2">
        {estudios.map((estudio) => (
          <section key={estudio.id}>
            <div className="flex flex-wrap items-center gap-2 [&>*]:whitespace-nowrap">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ background: corEstudio(estudio.slug).cor }}
              />
              <h2 className="text-[17px] font-semibold tracking-tight text-foreground">{estudio.nome}</h2>
            </div>
            <Suspense fallback={<EsqueletoEstudio />}>
              <SessoesEstudio estudio={estudio} sp={sp} />
            </Suspense>
          </section>
        ))}
      </div>
    </div>
  )
}

function EsqueletoEstudio() {
  return <div className="esqueleto mt-3 h-24 rounded-2xl" />
}

async function SessoesEstudio({ estudio, sp }: { estudio: Pick<Estudio, 'id' | 'slug'>; sp: SP }) {
  const slug = estudio.slug
  const pk = (nome: string) => `${slug}_${nome}`
  const hoje = hojeEmLisboa()

  const diaSessoes = sp[pk('dia')] || hoje
  const diaSessoesEhHoje = diaSessoes === hoje
  const diaSessoesAnterior = somarDias(diaSessoes, -1)
  const diaSessoesSeguinte = somarDias(diaSessoes, 1)

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('leads')
    .select('id, nome, visita_hora, estado')
    .eq('estudio_id', estudio.id)
    .eq('visita_data', diaSessoes)
    .order('visita_hora', { ascending: true, nullsFirst: false })
  if (error) throw new Error(error.message)

  const sessoesDoDia = (data ?? []) as LeadDoDia[]

  return (
    <>
      <Barra rotulo="Dia" className="mt-2 w-fit max-w-full">
        <BarraPeriodo
          anterior={`/painel/coordenacao/sessoes-experimentais${comQuery(sp, { [pk('dia')]: diaSessoesAnterior })}`}
          seguinte={`/painel/coordenacao/sessoes-experimentais${comQuery(sp, { [pk('dia')]: diaSessoesSeguinte })}`}
          titulo={diaCurto(diaSessoes)}
          largura="17ch"
          hoje={`/painel/coordenacao/sessoes-experimentais${comQuery(sp, { [pk('dia')]: undefined })}`}
          noPeriodoDeHoje={diaSessoesEhHoje}
        />
      </Barra>
      <div className="cartao mt-3 p-1.5 sm:p-1.5">
        {sessoesDoDia.map((l) => {
          const cor = ESTADOS_LEAD[l.estado as keyof typeof ESTADOS_LEAD]
          return (
            <Link
              key={l.id}
              href={`/painel/${slug}/leads/${l.id}`}
              className="linha-lista flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm"
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className="w-11 shrink-0 font-semibold tabular-nums text-foreground">{l.visita_hora ? l.visita_hora.slice(0, 5) : '—'}</span>
                <span className="truncate font-medium text-foreground">{l.nome}</span>
              </span>
              <span className="pilula" style={{ background: cor.bg, color: cor.tx }}>
                {l.estado}
              </span>
            </Link>
          )
        })}
        {sessoesDoDia.length === 0 && (
          <p className="vazio">
            <CalendarCheck2 aria-hidden />
            Nenhuma sessão experimental agendada para este dia.
          </p>
        )}
      </div>
    </>
  )
}
