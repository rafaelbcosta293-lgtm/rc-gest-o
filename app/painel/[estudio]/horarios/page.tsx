import { Barra, BarraPeriodo } from '@/components/Barra'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug, getEstudios, getEquipaDoEstudio } from '@/lib/data/estudios'
import { getSessaoAtual, papeisDaSessao } from '@/lib/data/sessao'
import { ehContaFixa, podeAcederEstudio } from '@/lib/data/acessos'
import { intervaloCurto } from '@/lib/data/presencas'
import { diasDaSemana, inicioDaSemana, somarDias, chaveSlot } from '@/lib/data/horarios'
import { coresInstrutores, corEstudio } from '@/lib/data/constantes'
import GrelhaHorarios, { type SlotPt, type CorPt } from '@/components/GrelhaHorarios'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { ehContaPartilhada } from '@/lib/data/acessos'
import ConfirmarHorario, { type EstadoConfirmacao } from '@/components/ConfirmarHorario'

export default async function HorariosPage({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string }>
  searchParams: Promise<{ semana?: string; error?: string; erro_horario?: string }>
}) {
  const { estudio: slug } = await params
  const { semana: semanaParam, error, erro_horario } = await searchParams
  const hoje = hojeEmLisboa()
  const inicio = inicioDaSemana(semanaParam ?? hoje)
  const dias = diasDaSemana(inicio)
  const fimExclusivo = somarDias(inicio, 7)
  const semanaAnterior = somarDias(inicio, -7)
  const semanaSeguinte = somarDias(inicio, 7)

  const supabase = await createClient()
  const [estudio, sessao, todosEstudios] = await Promise.all([
    getEstudioPorSlug(supabase, slug),
    getSessaoAtual(),
    getEstudios(supabase),
  ])
  if (!estudio) {
    notFound()
  }

  // Horário comum: além do estúdio aberto, mostram-se os outros estúdios
  // a que esta conta tem acesso — quem trabalha em Fátima e em Leiria vê
  // as duas escalas na mesma página, tal como a Coordenação. Uma conta
  // de estúdio (RC Fátima, RC Leiria) continua a ver só o seu.
  const { data: ligacoes } = sessao.userId
    ? await supabase.from('perfis_estudios').select('estudio_id').eq('perfil_id', sessao.userId)
    : { data: [] as { estudio_id: number }[] }
  const ligados = new Set((ligacoes ?? []).map((l) => l.estudio_id))
  const estudios = [
    estudio,
    ...todosEstudios.filter((e) => e.id !== estudio.id && (podeAcederEstudio(sessao.email, e.slug) || ligados.has(e.id))),
  ]

  // Conta pessoal de um instrutor: só a sua escala, nada dos colegas
  // (pedido do Rafael, 23/12/2026). A conta do estúdio e a gestão veem todos.
  const soAPropria = !ehContaFixa(sessao.email) && !papeisDaSessao(sessao).ehGestao && !!sessao.userId
  let consultaTurnos = supabase
    .from('escalas')
    .select('estudio_id, data, hora, minuto, pt:perfis!pt_id(id, nome)')
    .in(
      'estudio_id',
      estudios.map((e) => e.id)
    )
    .gte('data', inicio)
    .lt('data', fimExclusivo)
  if (soAPropria) consultaTurnos = consultaTurnos.eq('pt_id', sessao.userId!)
  // Horário novo desta semana à espera da confirmação desta pessoa (ou já
  // confirmado / com erro indicado). As contas partilhadas não confirmam.
  const pessoal = !!sessao.userId && !ehContaPartilhada(sessao.email)
  const [{ data: turnosData, error: erroTurnos }, { data: avisosSemana }, ...equipas] = await Promise.all([
    consultaTurnos.order('criado_em'),
    pessoal
      ? supabase
          .from('avisos_horario')
          .select('estudio_id, confirmado_em, problema')
          .eq('perfil_id', sessao.userId!)
          .eq('semana', inicio)
          .in('estudio_id', estudios.map((e) => e.id))
      : Promise.resolve({ data: [] as { estudio_id: number; confirmado_em: string | null; problema: string | null }[] }),
    ...estudios.map((e) => getEquipaDoEstudio(supabase, e.id)),
  ])
  const confirmacoes: EstadoConfirmacao[] = estudios.flatMap((e) => {
    const a = (avisosSemana ?? []).find((x) => x.estudio_id === e.id)
    return a
      ? [{ estudioId: e.id, slug: e.slug, semana: inicio, nomeEstudio: e.nome, confirmadoEm: a.confirmado_em, problema: a.problema }]
      : []
  })

  if (erroTurnos) {
    throw new Error(erroTurnos.message)
  }

  // Mesma cor por instrutor que aparece em Coordenação (ver
  // coresInstrutores), igual nos dois estúdios, para se reconhecer quem
  // é quem.
  const pessoas = [...new Map(equipas.flat().map((p) => [p.id, p])).values()].sort((a, b) => a.nome.localeCompare(b.nome))
  const cores = coresInstrutores(pessoas.map((p) => p.nome))
  const corPorPt: Record<string, CorPt> = Object.fromEntries(pessoas.map((p, i) => [p.id, cores[i]]))

  // Objeto simples (não Map) porque isto atravessa a fronteira
  // servidor → cliente como propriedade de GrelhaHorarios.
  const slotsPorEstudio = new Map<number, Record<string, SlotPt[]>>(estudios.map((e) => [e.id, {}]))
  for (const t of (turnosData ?? []) as unknown as {
    estudio_id: number
    data: string
    hora: number
    minuto: number
    pt: { id: string; nome: string } | null
  }[]) {
    const slots = slotsPorEstudio.get(t.estudio_id)
    if (!t.pt || !slots) continue
    const chave = chaveSlot(t.data, t.hora, t.minuto)
    const lista = slots[chave] ?? []
    lista.push({ pt_id: t.pt.id, nome: t.pt.nome })
    slots[chave] = lista
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">

      <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground">Horários</h1>
      <p className="mt-1 text-sm text-muted">{estudios.map((e) => e.nome).join(' e ')}</p>

      {error && (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}

      {confirmacoes.length > 0 && (
        <div id="confirmar-horario" className="mt-4 flex scroll-mt-24 flex-col gap-2">
          {confirmacoes.map((c) => (
            <ConfirmarHorario key={c.estudioId} c={c} abrirErro={erro_horario === '1'} />
          ))}
        </div>
      )}

      <Barra rotulo="Semana" className="mt-5 w-fit max-w-full">
        <BarraPeriodo
          anterior={`/painel/${slug}/horarios?semana=${semanaAnterior}`}
          seguinte={`/painel/${slug}/horarios?semana=${semanaSeguinte}`}
          titulo={intervaloCurto(dias[0], dias[6])}
          largura="17ch"
          hoje={`/painel/${slug}/horarios`}
          noPeriodoDeHoje={hoje >= dias[0] && hoje <= dias[6]}
        />
      </Barra>
      <p className="mt-2 text-xs text-muted">
        Só para consulta — a escala é planeada em Coordenação.
      </p>

      <div className="mt-4 flex flex-col gap-y-8">
        {estudios.map((e) => (
          <section key={e.id}>
            {estudios.length > 1 && (
              <div className="mb-2 flex items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: corEstudio(e.slug).cor }} />
                <h2 className="text-lg font-semibold text-foreground">{e.nome}</h2>
              </div>
            )}
            <GrelhaHorarios dias={dias} slots={slotsPorEstudio.get(e.id) ?? {}} corPorPt={corPorPt} />
          </section>
        ))}
      </div>
    </div>
  )
}
