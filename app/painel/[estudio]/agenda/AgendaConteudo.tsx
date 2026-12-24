import Link from '@/components/LinkRapido'
import { Barra, BarraEspaco, BarraOpcoes, BarraPeriodo, BarraSeparador } from '@/components/Barra'
import { ArrowLeft, CalendarOff, ClipboardX, UserX } from 'lucide-react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { getSessaoAtual, papeisDaSessao } from '@/lib/data/sessao'
import { ehContaFixa } from '@/lib/data/acessos'
import { getEquipaDoEstudio, obterOutroEstudioEClientes } from '@/lib/data/estudios'
import { fmt, MESES, DIAS_SEMANA, diasDoMes, offsetPrimeiroDia, intervaloCurto, diaCurto } from '@/lib/data/presencas'
import { diasDaSemana, inicioDaSemana, somarDias } from '@/lib/data/horarios'
import { corTipoEvento } from '@/lib/data/agenda'
import { feriadosDoEstudio } from '@/lib/data/assiduidade'
import { carregarDiasFechados } from '@/lib/data/diasFechados'
import FecharDia from './FecharDia'
import AgendaInterativa from './AgendaInterativa'
import BotaoNovoEvento from './BotaoNovoEvento'
import BuscaAgenda from './BuscaAgenda'
import BotaoAulasAgenda from './BotaoAulasAgenda'
import { COOKIE_AULAS_AGENDA, carregarAulasNaAgenda } from '@/lib/data/aulasNaAgenda'
import { cookies } from 'next/headers'
import FiltroInstrutor from './FiltroInstrutor'
import TreinosAMais from './TreinosAMais'
import AlertaContactosAgendados from '@/components/AlertaContactosAgendados'
import { listarContactosAgendados } from '@/lib/data/contactosAgendados'
import { carregarTreinosAMais, mesesDoPeriodo } from '@/lib/data/treinosAMais'
import type { LeadOpcao } from '@/components/CamposSessaoExperimental'
import type { EventoAgenda, Estudio } from '@/lib/supabase/database.types'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { segurosPorPagar } from '@/lib/data/clientes'
import { estadoDoPlano, faltaInstrutor, precisaDePlano } from '@/lib/data/controloInstrutores'

const VISTAS = ['dia', 'semana', 'mes'] as const
type Vista = (typeof VISTAS)[number]
const LABEL_VISTA: Record<Vista, string> = { dia: 'Dia', semana: 'Semana', mes: 'Mês' }

function ehVista(v: string | undefined): v is Vista {
  return VISTAS.includes(v as Vista)
}

function construirQuery(
  base: { vista?: string; pt?: string; data?: string },
  overrides: Record<string, string | undefined>
) {
  const combinado = { ...base, ...overrides }
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(combinado)) {
    if (v) params.set(k, v)
  }
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}

type EventoComNomes = EventoAgenda & {
  cliente: {
    id: string
    nome: string
    nome_preferido: string | null
    estudio_id: number
    numero_socio: string | null
    estado: string
    alerta: string
    inicio_contrato?: string | null
    // Renovação anual do seguro por pagar (ver segurosPorPagar).
    seguro_em_divida?: boolean
    // Para a velinha no dia de anos (23 dez 2026).
    nascimento?: string | null
  } | null
  pt: { id: string; nome: string } | null
  checkin_em?: string | null
  plano?: { id: string; exercicios: number } | null
}

async function buscarEventos(
  supabase: SupabaseClient,
  estudioId: number,
  inicio: string,
  fimExclusivo: string,
  ptFiltro?: string,
  // Ir buscar também o plano de treino ligado a cada treino?
  comPlanos = false
) {
  let query = supabase
    .from('agenda_eventos')
    .select(
      '*, cliente:clientes(id, nome, nome_preferido, estudio_id, numero_socio, estado, alerta, inicio_contrato, nascimento), pt:perfis!pt_id(id, nome)'
    )
    .eq('estudio_id', estudioId)
    .gte('data', inicio)
    .lt('data', fimExclusivo)
    .order('data')
    .order('hora_inicio')
  if (ptFiltro) query = query.eq('pt_id', ptFiltro)

  // Hora do check-in no tablet (presenças com origem "checkin") — mostrada
  // no bloco do treino, para o instrutor ver quem já chegou.
  // Planos de treino ligados aos treinos do período: para o sinal "sem
  // plano" de cada evento e para abrir o plano a partir do treino.
  const [{ data, error }, { data: checkins }, { data: planos, error: erroPlanos }] = await Promise.all([
    query,
    supabase
      .from('presencas')
      .select('agenda_evento_id, checkin_em')
      .eq('origem', 'checkin')
      .not('agenda_evento_id', 'is', null)
      .gte('data', inicio)
      .lt('data', fimExclusivo),
    comPlanos
      ? supabase
          .from('sessoes')
          .select('id, agenda_evento_id, sessao_exercicios(count)')
          .not('agenda_evento_id', 'is', null)
          .gte('data', inicio)
          .lt('data', fimExclusivo)
      : Promise.resolve({ data: [], error: null }),
  ])
  if (error) throw new Error(error.message)
  if (erroPlanos) throw new Error(erroPlanos.message)
  const horaCheckin = new Map(
    ((checkins ?? []) as { agenda_evento_id: string; checkin_em: string | null }[]).map((c) => [c.agenda_evento_id, c.checkin_em])
  )
  const planoDoEvento = new Map(
    ((planos ?? []) as unknown as { id: string; agenda_evento_id: string; sessao_exercicios: { count: number }[] }[]).map((p) => [
      p.agenda_evento_id,
      { id: p.id, exercicios: p.sessao_exercicios?.[0]?.count ?? 0 },
    ])
  )
  const eventos = (data ?? []) as unknown as EventoComNomes[]
  const comSeguroEmDivida = await clientesComSeguroEmDivida(supabase, eventos)
  return eventos.map((e) => ({
    ...e,
    ...(e.cliente ? { cliente: { ...e.cliente, seguro_em_divida: comSeguroEmDivida.has(e.cliente.id) } } : {}),
    ...(horaCheckin.has(e.id) ? { checkin_em: horaCheckin.get(e.id) ?? null } : {}),
    plano: planoDoEvento.get(e.id) ?? null,
  }))
}

// Clientes destes eventos com a renovação anual do seguro por pagar — a
// mesma conta da página de Pagamentos (segurosPorPagar). Os Inativos não
// entram, como lá. Se a consulta falhar, a Agenda abre na mesma, só sem
// este sinal.
async function clientesComSeguroEmDivida(supabase: SupabaseClient, eventos: EventoComNomes[]): Promise<Set<string>> {
  const clientes = new Map<string, { id: string; inicio_contrato: string | null }>()
  for (const e of eventos) {
    if (e.cliente && e.cliente.estado !== 'Inativo' && e.cliente.inicio_contrato) {
      clientes.set(e.cliente.id, { id: e.cliente.id, inicio_contrato: e.cliente.inicio_contrato })
    }
  }
  if (clientes.size === 0) return new Set()
  const ids = [...clientes.keys()]
  const [{ data: seguros, error: e1 }, { data: reativacoes, error: e2 }] = await Promise.all([
    supabase.from('pagamentos_ativos').select('cliente_id, data_pagamento').in('cliente_id', ids).eq('inclui_seguro', true),
    supabase.from('pagamentos_ativos').select('cliente_id, data_pagamento').in('cliente_id', ids).eq('inclui_reativacao', true),
  ])
  if (e1 || e2) return new Set()
  return new Set(segurosPorPagar([...clientes.values()], new Date(), seguros ?? [], reativacoes ?? []).map((c) => c.id))
}

function PontosDia({ eventos }: { eventos: EventoComNomes[] }) {
  const ativos = eventos.filter((e) => e.estado !== 'Cancelado')
  if (ativos.length === 0) return null
  return (
    <div className="flex flex-wrap items-center justify-center gap-0.5">
      {ativos.slice(0, 4).map((e) => (
        <span key={e.id} className="h-1.5 w-1.5 rounded-full" style={{ background: corTipoEvento(e.tipo).tx }} />
      ))}
      {ativos.length > 4 && <span className="text-[9px] text-muted">+{ativos.length - 4}</span>}
    </div>
  )
}

function CalendarioMes({
  dias,
  offset,
  eventos,
  basePath,
  hoje,
  qsExtra,
  diasFechados,
}: {
  dias: string[]
  offset: number
  eventos: EventoComNomes[]
  basePath: string
  hoje: string
  qsExtra: string
  diasFechados: Record<string, string>
}) {
  const porDia = new Map<string, EventoComNomes[]>()
  for (const e of eventos) {
    const lista = porDia.get(e.data) ?? []
    lista.push(e)
    porDia.set(e.data, lista)
  }

  return (
    <div className="mt-4 rounded-2xl border border-border-subtle bg-surface p-4 shadow-card">
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold tracking-[0.08em] text-muted uppercase">
        {DIAS_SEMANA.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: offset }).map((_, i) => (
          <div key={`pad-${i}`} />
        ))}
        {dias.map((dia) => {
          const numero = Number(dia.slice(8, 10))
          return (
            <Link
              key={dia}
              href={`${basePath}?vista=dia&data=${dia}${qsExtra}`}
              title={diasFechados[dia] ? `Estúdio fechado — ${diasFechados[dia]}` : undefined}
              className={`flex aspect-square flex-col items-center justify-center gap-0.5 rounded-xl hover:bg-brand/[.06] ${
                diasFechados[dia] ? 'bg-[#fef3c6]/70 dark:bg-[#461901]/60' : ''
              }`}
            >
              {/* Hoje: o número dentro de um círculo, como no Calendário do iPhone. */}
              <span
                className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[13px] leading-none tabular-nums ${
                  dia === hoje ? 'bg-brand font-semibold text-black' : 'text-foreground'
                }`}
              >
                {numero}
              </span>
              {diasFechados[dia] && <span className="text-[9px] font-bold text-[#973c00] dark:text-[#ffd230]">Fechado</span>}
              <PontosDia eventos={porDia.get(dia) ?? []} />
            </Link>
          )
        })}
      </div>
    </div>
  )
}

// Corpo da Agenda, partilhado entre a página dedicada
// (/painel/[estudio]/agenda) e a página principal dos estúdios Fátima e
// Leiria (onde a Agenda passa a ser a página de entrada) — basePath
// aponta os links internos (vista/período) para o sítio certo em cada
// caso, e mostrarVoltar esconde o "← Voltar" quando já se está na
// página principal.
export default async function AgendaConteudo({
  estudio,
  searchParams,
  basePath,
  mostrarVoltar,
  extras,
  avisos,
}: {
  estudio: Pick<Estudio, 'id' | 'slug' | 'nome'>
  searchParams: { vista?: string; data?: string; pt?: string; error?: string; novo?: string; evento?: string }
  basePath: string
  mostrarVoltar: boolean
  // Botões de quem embute a Agenda (o Início do estúdio põe aqui
  // "Relatório mensal" e "Equipa"): ficam no espaço livre da barra,
  // antes do zoom.
  extras?: React.ReactNode
  // Avisos de quem embute a Agenda (o Início põe aqui "clientes sem
  // treinos marcados"): entram na mesma linha dos outros avisos.
  avisos?: React.ReactNode | Promise<React.ReactNode>
}) {
  const slug = estudio.slug
  const { vista: vistaParam, data: dataParam, pt: ptFiltro, error } = searchParams
  const vista: Vista = ehVista(vistaParam) ? vistaParam : 'semana'
  const hoje = hojeEmLisboa()
  const dataSel = dataParam ?? hoje

  const supabase = await createClient()

  // O período (inicio/fimExclusivo) só depende de vista/dataSel, já
  // conhecidos — calcula-se já aqui para buscarEventos poder correr na
  // mesma leva que o resto, em vez de ser um 5º pedido só depois deles.
  let inicio: string
  let fimExclusivo: string
  let anterior: string
  let seguinte: string
  let tituloPeriodo: string
  let diasSemana: string[] = []
  let diasMes: string[] = []
  let offsetMes = 0

  if (vista === 'dia') {
    inicio = dataSel
    fimExclusivo = somarDias(dataSel, 1)
    anterior = somarDias(dataSel, -1)
    seguinte = somarDias(dataSel, 1)
    tituloPeriodo = diaCurto(dataSel)
  } else if (vista === 'semana') {
    inicio = inicioDaSemana(dataSel)
    diasSemana = diasDaSemana(inicio)
    fimExclusivo = somarDias(inicio, 7)
    anterior = somarDias(inicio, -7)
    seguinte = somarDias(inicio, 7)
    tituloPeriodo = intervaloCurto(diasSemana[0], diasSemana[6])
  } else {
    const ano = Number(dataSel.slice(0, 4))
    const mes = Number(dataSel.slice(5, 7))
    diasMes = diasDoMes(ano, mes)
    offsetMes = offsetPrimeiroDia(ano, mes)
    inicio = diasMes[0]
    fimExclusivo = somarDias(diasMes[diasMes.length - 1], 1)
    const anoAnt = mes === 1 ? ano - 1 : ano
    const mesAnt = mes === 1 ? 12 : mes - 1
    const anoSeg = mes === 12 ? ano + 1 : ano
    const mesSeg = mes === 12 ? 1 : mes + 1
    anterior = `${anoAnt}-${String(mesAnt).padStart(2, '0')}-01`
    seguinte = `${anoSeg}-${String(mesSeg).padStart(2, '0')}-01`
    tituloPeriodo = `${MESES[mes - 1]} ${ano}`
  }

  // Mostrar as aulas de grupo na grelha? (botão "Aulas"; escolha guardada
  // num cookie deste browser — por omissão, mostra.)
  const verAulas = (await cookies()).get(COOKIE_AULAS_AGENDA)?.value !== '0'

  // O plano de treino cobra-se até ao dia seguinte (ver controloInstrutores).
  const amanha = somarDias(hoje, 1)

  // O período que se está a ver inclui o dia de hoje?
  const periodoTemHoje = hoje >= inicio && hoje < fimExclusivo

  // Conta pessoal (fora das 4 contas fixas do negócio — ver ehContaFixa)
  // só pode VER a Agenda: sem botão de criar, sem arrastar para criar/
  // mover/redimensionar (ver AgendaInterativa.tsx) — a escrita já fica
  // bloqueada nas próprias ações (actions.ts), isto é só para a UI
  // deixar de sugerir algo que ia ser recusado. Também não abre a janela
  // do evento, por isso não recebe as listas de clientes e leads (nem os
  // clientes do outro estúdio): menos dados e nada dos outros.
  const sessao = await getSessaoAtual()
  const somenteLeitura = !ehContaFixa(sessao.email) && !sessao.agendaEscrita
  const semListas = { data: [] as never[], error: null }

  const [
    pts,
    { data: clientesData, error: erroClientes },
    { data: leadsData, error: erroLeads },
    { outroEstudio, clientesOutroEstudio },
    eventos,
    diasFechados,
    aulasNaAgenda,
    treinosAMais,
    contactosAgendados,
  ] = await Promise.all([
    getEquipaDoEstudio(supabase, estudio.id),
    somenteLeitura ? semListas : supabase.from('clientes').select('id, nome').eq('estudio_id', estudio.id).order('nome'),
    somenteLeitura
      ? semListas
      : supabase.from('leads').select('id, nome, telefone').eq('estudio_id', estudio.id).neq('estado', 'Perdida').order('nome'),
    somenteLeitura ? Promise.resolve({ outroEstudio: null, clientesOutroEstudio: [] }) : obterOutroEstudioEClientes(supabase, estudio.id),
    buscarEventos(supabase, estudio.id, inicio, fimExclusivo, ptFiltro, vista !== 'mes'),
    carregarDiasFechados(supabase, estudio.id, inicio, fimExclusivo),
    // Aulas de grupo na grelha (a sala é a mesma), salvo se escondidas.
    verAulas && vista !== 'mes'
      ? carregarAulasNaAgenda(supabase, estudio.id, slug, inicio, fimExclusivo, ptFiltro)
      : Promise.resolve([]),
    // Clientes com mais treinos marcados no mês do que o pack pago.
    carregarTreinosAMais(supabase, estudio.id, mesesDoPeriodo(inicio, fimExclusivo)),
    // Leads que pediram contacto a uma hora: o alerta vermelho fica na
    // linha dos avisos em vez de uma faixa no topo.
    listarContactosAgendados(supabase),
  ])
  const avisosDoInicio = await avisos
  if (erroClientes) {
    throw new Error(erroClientes.message)
  }
  if (erroLeads) {
    throw new Error(erroLeads.message)
  }
  // Controlo dos instrutores: treinos do período sem instrutor e sem
  // plano de treino (os mesmos que levam o sinal no evento).
  // (um treino em simultâneo conta uma vez; o plano é por cliente)
  const semInstrutor = new Set(eventos.filter(faltaInstrutor).map((e) => e.grupo_id ?? e.id)).size
  const semPlano = eventos.filter((e) => precisaDePlano(e, amanha) && estadoDoPlano(e.plano) !== 'feito').length
  const clientes = (clientesData ?? []) as { id: string; nome: string }[]
  const leads = (leadsData ?? []) as LeadOpcao[]
  const qsExtra = ptFiltro ? `&pt=${ptFiltro}` : ''
  // Feriados do estúdio (nacionais + o municipal de cada concelho) e os
  // dias que a gestão fechou no período — um dia fechado que não seja
  // feriado também aparece, para se poder reabrir.
  const anos = [...new Set([Number(inicio.slice(0, 4)), Number(fimExclusivo.slice(0, 4))])]
  const feriados = anos
    .flatMap((a) => feriadosDoEstudio(slug, a))
    .filter((f) => f.data >= inicio && f.data < fimExclusivo)
  const nomesFeriado = new Map(feriados.map((f) => [f.data, f.nome]))
  const diasAvisados = [...new Set([...feriados.map((f) => f.data), ...Object.keys(diasFechados)])].sort()
  const podeFechar = !somenteLeitura && papeisDaSessao(sessao).ehGestao
  // Treinos ainda marcados num dia fechado — ficam como estão; avisa-se.
  const marcadosNoDia = (data: string) => eventos.filter((e) => e.data === data && e.estado !== 'Cancelado').length

  return (
    <div>
      {/* Todos os comandos da Agenda numa só barra, com o mesmo formato
          (pedido do dono: nada de botões soltos, cada um à sua maneira).
          No computador cabe numa linha; no telemóvel a barra parte-se em
          linhas arrumadas (a ordem de cada peça está em "max-sm:order-*"):
          título + vistas · período · Aulas/instrutor/+ Evento · pesquisa
          + zoom. */}
      <Barra rotulo="Comandos da Agenda">
        <div className="flex min-w-0 shrink-0 items-center max-sm:order-1">
          {mostrarVoltar && (
            <Link href={`/painel/${slug}`} aria-label="Voltar" title="Voltar" className="barra-item barra-icone">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          )}
          <h1 className="barra-titulo truncate">
            Agenda <span className="font-normal text-muted max-2xl:hidden">· {estudio.nome}</span>
          </h1>
        </div>

        <BarraSeparador />
        <BarraOpcoes
          segmentado
          className="max-sm:order-2 max-sm:ml-auto"
          opcoes={VISTAS.map((v) => ({
            href: `${basePath}${construirQuery({ pt: ptFiltro }, { vista: v })}`,
            rotulo: LABEL_VISTA[v],
            ativo: vista === v,
          }))}
        />

        <BarraSeparador />
        {/* "Hoje" volta ao período de hoje sem mudar a vista nem o filtro
            de instrutor; só se destaca quando se está a ver outro período. */}
        <BarraPeriodo
          className="max-sm:order-3 max-sm:w-full"
          anterior={`${basePath}${construirQuery({ vista, pt: ptFiltro }, { data: anterior })}`}
          seguinte={`${basePath}${construirQuery({ vista, pt: ptFiltro }, { data: seguinte })}`}
          titulo={tituloPeriodo}
          largura="17ch"
          hoje={`${basePath}${construirQuery({ vista, pt: ptFiltro }, {})}`}
          noPeriodoDeHoje={periodoTemHoje}
        />

        {(vista !== 'mes' || pts.length > 0) && <BarraSeparador />}
        {vista !== 'mes' && (
          <span className="flex max-sm:order-4">
            <BotaoAulasAgenda ativo={verAulas} />
          </span>
        )}
        {pts.length > 0 && (
          <div className="flex min-w-0 max-sm:order-5 max-sm:min-w-[9rem] max-sm:flex-1">
            <FiltroInstrutor
              valor={ptFiltro ?? ''}
              opcoes={[
                { id: '', nome: 'Todos', href: `${basePath}${construirQuery({ vista, data: dataParam }, { pt: undefined })}` },
                ...pts.map((p) => ({ id: p.id, nome: p.nome, href: `${basePath}${construirQuery({ vista, data: dataParam }, { pt: p.id })}` })),
              ]}
            />
          </div>
        )}

        <BarraEspaco className="max-sm:hidden" />
        {/* Ajuda e zoom da grelha (vêm de AgendaInterativa), pesquisa e
            "+ Evento", encostados à direita. */}
        {extras && <div className="flex items-center gap-0.5 max-sm:order-8">{extras}</div>}
        <div id="agenda-ferramentas" className="flex items-center gap-0.5 max-sm:order-8" />
        {/* Pesquisa e "+ Evento" andam juntos e encostados à direita: se a
            barra não couber numa linha, descem os dois para a segunda,
            alinhados com as ferramentas de cima — nunca um sozinho. */}
        <div className="flex min-w-0 items-center gap-0.5 max-sm:contents sm:min-w-[14.5rem] sm:flex-1 sm:justify-end">
          <div className="flex min-w-0 max-sm:order-7 max-sm:min-w-[7rem] max-sm:flex-1 sm:w-full sm:max-w-xs">
            <BuscaAgenda estudioId={estudio.id} basePath={basePath} somenteLeitura={somenteLeitura} />
          </div>
          {!somenteLeitura && (
            <BotaoNovoEvento
              data={dataSel}
              hrefSemGrelha={vista === 'mes' ? `/painel/${slug}/agenda?vista=semana&data=${dataSel}${ptFiltro ? `&pt=${ptFiltro}` : ''}&novo=1` : undefined}
            />
          )}
        </div>
      </Barra>

      {diasAvisados.length > 0 && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          {diasAvisados.map((data) => {
            const nome = nomesFeriado.get(data)
            const fechado = data in diasFechados
            const marcados = fechado ? marcadosNoDia(data) : 0
            return (
              <span key={data} className="inline-flex flex-wrap items-center gap-1.5">
                {/* Ícone e texto juntos: no telemóvel o texto não cabia ao
                    lado e o ícone ficava sozinho numa linha. */}
                <span className="inline-flex max-w-full min-w-0 items-start gap-1.5">
                  <CalendarOff className="mt-0.5 h-3 w-3 shrink-0" />
                  <span className="min-w-0">
                    {nome ? 'Feriado' : 'Dia fechado'}
                    {vista !== 'dia' ? ` · ${fmt(data)}` : ''}: {nome ?? diasFechados[data]}
                    {fechado && <strong> · Estúdio fechado</strong>}
                  </span>
                </span>
                {podeFechar && (
                  <FecharDia
                    estudioSlug={slug}
                    estudioId={estudio.id}
                    data={data}
                    motivo={nome ?? diasFechados[data] ?? 'Estúdio fechado'}
                    fechado={fechado}
                  />
                )}
                {marcados > 0 && (
                  <span className="font-semibold text-red-700 dark:text-red-300">
                    {marcados === 1 ? 'Ainda há 1 treino marcado' : `Ainda há ${marcados} treinos marcados`} neste dia — desmarca-os se for
                    preciso.
                  </span>
                )}
              </span>
            )
          })}
        </div>
      )}

      {/* Todos os avisos numa só linha (pedido do dono, 21 dez 2026: a página
          mais limpa). Cada um abre a sua lista por cima da página. */}
      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold empty:hidden">
        {avisosDoInicio}
        <AlertaContactosAgendados contactosIniciais={contactosAgendados} apenasEstudio={slug} modo="linha" />
        {vista !== 'mes' && semInstrutor > 0 && (
          <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-300">
            <UserX className="h-3.5 w-3.5 shrink-0" />
            {semInstrutor === 1 ? '1 treino sem instrutor' : `${semInstrutor} treinos sem instrutor`}
          </span>
        )}
        {vista !== 'mes' && semPlano > 0 && (
          <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-300">
            <ClipboardX className="h-3.5 w-3.5 shrink-0" />
            {semPlano === 1 ? '1 treino sem plano de treino' : `${semPlano} treinos sem plano de treino`} (até amanhã)
          </span>
        )}
        <TreinosAMais grupos={treinosAMais} slug={slug} />
      </div>

      {error && (
        <p className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {decodeURIComponent(error)}
        </p>
      )}

      {(vista === 'dia' || vista === 'semana') && (
        <AgendaInterativa
          slug={slug}
          estudioId={estudio.id}
          dias={vista === 'dia' ? [dataSel] : diasSemana}
          eventos={eventos}
          clientes={clientes}
          outroEstudio={outroEstudio}
          clientesOutroEstudio={clientesOutroEstudio}
          leads={leads}
          pts={pts}
          somenteLeitura={somenteLeitura}
          diasFechados={diasFechados}
          aulas={aulasNaAgenda}
          abrirNovoEm={searchParams.novo ? dataSel : null}
          abrirEventoId={searchParams.evento ?? null}
        />
      )}
      {vista === 'mes' && (
        <CalendarioMes
          dias={diasMes}
          offset={offsetMes}
          eventos={eventos}
          basePath={basePath}
          hoje={hoje}
          qsExtra={qsExtra}
          diasFechados={diasFechados}
        />
      )}
    </div>
  )
}
