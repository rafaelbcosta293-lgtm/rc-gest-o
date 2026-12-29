import { Clock } from 'lucide-react'
import CabecalhoPagina from '@/components/painel/CabecalhoPagina'
import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import { getEstudios } from '@/lib/data/estudios'
import { inicioDaSemana, somarDias } from '@/lib/data/horarios'
import { areaBloqueada } from '@/lib/data/gate'
import { desbloquearCoordenacao } from '../actions'
import { corEstudio } from '@/lib/data/constantes'
import PortaSenha from '@/components/PortaSenha'
import BarMeter from '@/components/BarMeter'
import type { Estudio } from '@/lib/supabase/database.types'
import { hojeEmLisboa } from '@/lib/data/hoje'

type RegistoSemana = { horas: number; pt: { nome: string } | null }

export default async function CoordenacaoHorasEquipaPage({
  searchParams,
}: {
  searchParams: Promise<{ erroSenha?: string }>
}) {
  const sp = await searchParams

  const supabase = await createClient()

  if (await areaBloqueada(supabase, 'coordenacao')) {
    return (
      <PortaSenha
        titulo="Coordenação — Horas da equipa"
        destino="/painel/coordenacao/horas-equipa"
        action={desbloquearCoordenacao}
        erro={sp.erroSenha}
      />
    )
  }

  const estudios = await getEstudios(supabase)

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <CabecalhoPagina titulo="Horas da equipa" voltar={{ href: '/painel/coordenacao', rotulo: 'Resumo' }} dados="Esta semana" />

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
              <HorasEstudio estudio={estudio} />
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

async function HorasEstudio({ estudio }: { estudio: Pick<Estudio, 'id'> }) {
  const hoje = hojeEmLisboa()
  const inicioSemana = inicioDaSemana(hoje)
  const fimSemanaExclusivo = somarDias(inicioSemana, 7)

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('registos_pt')
    .select('horas, pt:perfis!pt_id(nome)')
    .eq('estudio_id', estudio.id)
    .gte('data', inicioSemana)
    .lt('data', fimSemanaExclusivo)
  if (error) throw new Error(error.message)

  const registosSemana = (data ?? []) as unknown as RegistoSemana[]
  const horasPorPt = new Map<string, number>()
  for (const r of registosSemana) {
    const nome = r.pt?.nome ?? '—'
    horasPorPt.set(nome, (horasPorPt.get(nome) ?? 0) + r.horas)
  }
  const horasEquipa = [...horasPorPt.entries()]
    .map(([nome, horas]) => ({ nome, horas }))
    .sort((a, b) => b.horas - a.horas)

  return (
    <div className="cartao mt-3 flex flex-col gap-3">
      {horasEquipa.map((h) => (
        <BarMeter
          key={h.nome}
          label={h.nome}
          valor={h.horas}
          total={horasEquipa[0].horas}
          mostrarPct={false}
          cor="var(--serie-1)"
        />
      ))}
      {horasEquipa.length === 0 && (
        <p className="vazio py-3">
          <Clock aria-hidden />
          Sem registos de horas esta semana.
        </p>
      )}
    </div>
  )
}
