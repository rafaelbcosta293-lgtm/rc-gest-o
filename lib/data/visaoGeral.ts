import type { SupabaseClient } from '@supabase/supabase-js'
import type { Estudio } from '@/lib/supabase/database.types'
import { carregarReceitas } from '@/lib/data/receita'
import { carregarDespesas } from '@/lib/data/cargaFinanceira'
import { ultimosMeses } from '@/lib/data/financeiro'
import { contarLeadsParaHoje, contarPagamentosEmAtraso } from '@/lib/data/contagensMenu'
import { contarTarefasUrgentes } from '@/lib/data/tarefas'
import { calcularMetricasFunil, type HistoricoEtapaLinha } from '@/lib/data/funil'

// Visão geral da Administração (pedido do dono, 21 dez 2026, a partir do
// seu guia visual): os números do estúdio escolhido comparados com o
// período anterior, a receita e as despesas de 12 meses, o que pede
// ação hoje, o funil das leads, a ocupação por hora e as mensalidades
// em dia. Um estúdio de cada vez — Fátima e Leiria nunca se somam.

export type Periodo = 'mes' | 'trimestre' | 'ano'
export const PERIODOS: { id: Periodo; rotulo: string }[] = [
  { id: 'mes', rotulo: 'Mês' },
  { id: 'trimestre', rotulo: 'Trimestre' },
  { id: 'ano', rotulo: 'Ano' },
]
export const lerPeriodo = (v: string | undefined): Periodo => (v === 'trimestre' || v === 'ano' ? v : 'mes')

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

const iso = (a: number, m: number, d: number) => `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const diasNoMes = (a: number, m: number) => new Date(Date.UTC(a, m, 0)).getUTCDate()

export type Intervalo = {
  de: string
  ate: string // inclusive
  deAnterior: string
  ateAnterior: string // inclusive
  rotulo: string // "dezembro", "4.º trimestre", "2026"
  rotuloAnterior: string // "novembro", "3.º trimestre", "2025"
}

// O período em curso até hoje, comparado com o mesmo pedaço do período
// anterior (dezembro até dia 21 contra novembro até dia 21): comparar
// meio mês com um mês inteiro daria sempre "a descer".
export function intervaloPeriodo(hoje: string, periodo: Periodo): Intervalo {
  const a = Number(hoje.slice(0, 4))
  const m = Number(hoje.slice(5, 7))
  const d = Number(hoje.slice(8, 10))
  if (periodo === 'ano') {
    const dAnt = Math.min(d, diasNoMes(a - 1, m))
    return { de: iso(a, 1, 1), ate: hoje, deAnterior: iso(a - 1, 1, 1), ateAnterior: iso(a - 1, m, dAnt), rotulo: String(a), rotuloAnterior: String(a - 1) }
  }
  if (periodo === 'trimestre') {
    const t = Math.floor((m - 1) / 3)
    const mesNoTrimestre = m - t * 3 // 1..3
    const tAnt = t === 0 ? 3 : t - 1
    const aAnt = t === 0 ? a - 1 : a
    const mAnt = tAnt * 3 + mesNoTrimestre
    return {
      de: iso(a, t * 3 + 1, 1),
      ate: hoje,
      deAnterior: iso(aAnt, tAnt * 3 + 1, 1),
      ateAnterior: iso(aAnt, mAnt, Math.min(d, diasNoMes(aAnt, mAnt))),
      rotulo: `${t + 1}.º trimestre`,
      rotuloAnterior: `${tAnt + 1}.º trimestre`,
    }
  }
  const aAnt = m === 1 ? a - 1 : a
  const mAnt = m === 1 ? 12 : m - 1
  return {
    de: iso(a, m, 1),
    ate: hoje,
    deAnterior: iso(aAnt, mAnt, 1),
    ateAnterior: iso(aAnt, mAnt, Math.min(d, diasNoMes(aAnt, mAnt))),
    rotulo: MESES[m - 1],
    rotuloAnterior: MESES[mAnt - 1],
  }
}

// Variação em percentagem (null quando antes era 0: "+∞ %" não diz nada).
export function variacaoPct(atual: number, anterior: number): number | null {
  if (anterior === 0) return null
  return Math.round(((atual - anterior) / anterior) * 100)
}

// Soma por mês ("YYYY-MM") de entradas com data.
export function somaPorMes(entradas: { data: string; valor: number }[], meses: string[]): number[] {
  const indice = new Map(meses.map((m, i) => [m, i]))
  const totais = meses.map(() => 0)
  for (const e of entradas) {
    const i = indice.get(e.data.slice(0, 7))
    if (i !== undefined) totais[i] += e.valor
  }
  return totais.map((v) => Math.round(v * 100) / 100)
}

export const HORA_INICIO = 6
export const HORA_FIM = 21 // última hora mostrada (21:00–21:59)
export const DIAS_SEMANA = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

// Grelha dia da semana (segunda primeiro) × hora, com o número de
// marcações a começar em cada hora.
export function grelhaOcupacao(marcacoes: { data: string; hora: string }[]): number[][] {
  const grelha = DIAS_SEMANA.map(() => Array.from({ length: HORA_FIM - HORA_INICIO + 1 }, () => 0))
  for (const m of marcacoes) {
    const h = Number(m.hora.slice(0, 2))
    if (h < HORA_INICIO || h > HORA_FIM) continue
    const [a, mes, d] = m.data.split('-').map(Number)
    const dia = (new Date(Date.UTC(a, mes - 1, d)).getUTCDay() + 6) % 7
    grelha[dia][h - HORA_INICIO] += 1
  }
  return grelha
}

export type EtapaFunil = { rotulo: string; total: number }
const CONTACTADA = ['Contactada', 'Qualificada', 'Experimental agendada', 'Experimental realizada', 'Falhou a experimental', 'Proposta', 'Ganha']
const EXPERIMENTAL = ['Experimental agendada', 'Experimental realizada', 'Falhou a experimental']

// Funil curto das leads que entraram na janela: quantas foram
// contactadas, quantas chegaram a uma experimental e quantas compraram
// (a partir do histórico de etapas, como o funil da página das Leads).
export function funilCurto(leadIds: string[], historico: HistoricoEtapaLinha[]): EtapaFunil[] {
  const escopo = new Set(leadIds)
  const etapas = new Map<string, Set<string>>()
  for (const h of historico) {
    if (!escopo.has(h.lead_id)) continue
    const s = etapas.get(h.lead_id) ?? new Set<string>()
    s.add(h.estado_novo)
    etapas.set(h.lead_id, s)
  }
  const chegou = (lista: string[]) => [...etapas.values()].filter((s) => lista.some((e) => s.has(e))).length
  return [
    { rotulo: 'Entraram', total: leadIds.length },
    { rotulo: 'Contactadas', total: chegou(CONTACTADA) },
    { rotulo: 'Experimentais', total: chegou(EXPERIMENTAL) },
    { rotulo: 'Vendas', total: chegou(['Ganha']) },
  ]
}

export function saudacao(horaLisboa: number): string {
  if (horaLisboa >= 5 && horaLisboa < 13) return 'Bom dia'
  if (horaLisboa >= 13 && horaLisboa < 20) return 'Boa tarde'
  return 'Boa noite'
}

export function somarDiasISO(dataISO: string, dias: number): string {
  const [a, m, d] = dataISO.split('-').map(Number)
  const t = new Date(Date.UTC(a, m - 1, d + dias))
  return t.toISOString().slice(0, 10)
}

// ---------- Carregar ----------

export type Kpi = { atual: number; anterior: number | null; serie: number[] }
export type ItemHoje = { id: string; rotulo: string; total: number; href: string; urgente?: boolean }

export type VisaoGeral = {
  intervalo: Intervalo
  receita: Kpi
  clientesAtivos: Kpi
  leads: Kpi
  emAtraso: number
  meses: string[]
  receitaMensal: number[]
  despesaMensal: number[]
  paraHoje: ItemHoje[]
  funil: EtapaFunil[]
  conversao: number | null
  horasPrimeiroContacto: number | null
  ocupacao: number[][]
  mensalidades: { emDia: number; total: number }
}

const JANELA_FUNIL = 90
const JANELA_OCUPACAO = 28

export async function carregarVisaoGeral(
  supabase: SupabaseClient,
  estudio: Pick<Estudio, 'id' | 'slug'>,
  periodo: Periodo,
  hoje: string
): Promise<VisaoGeral> {
  const intervalo = intervaloPeriodo(hoje, periodo)
  const meses = ultimosMeses(hoje, 12)
  const inicioDados = [intervalo.deAnterior, `${meses[0]}-01`].sort()[0]
  const amanha = somarDiasISO(hoje, 1)
  const inicioFunil = somarDiasISO(hoje, -JANELA_FUNIL)
  const inicioOcupacao = somarDiasISO(hoje, -JANELA_OCUPACAO)
  const id = estudio.id

  const [
    receitas,
    despesas,
    { count: ativosAgora },
    { data: fotos },
    { data: leadsData },
    emAtraso,
    leadsHoje,
    tarefas,
    { data: semInstrutorData },
    { data: alertasData },
    { data: eventosData },
    { data: aulasData },
    { count: naoInativos },
    { data: primeiraLeadData },
  ] = await Promise.all([
    carregarReceitas(supabase, { de: inicioDados, ateExclusivo: amanha, estudioIds: [id] }),
    carregarDespesas(supabase, new Set([id])),
    supabase.from('clientes').select('id', { count: 'exact', head: true }).eq('estudio_id', id).eq('estado', 'Ativo').eq('cliente_pt', true).eq('teste', false),
    // Clientes ativos dia a dia (fotografia gravada todas as noites desde
    // 31 out 2026): dá a linha e o valor no início do período.
    supabase.from('kpi_snapshots_daily').select('data, metricas').eq('estudio_id', id).gte('data', inicioDados).order('data'),
    supabase.from('leads').select('id, entrada').eq('estudio_id', id).gte('entrada', inicioDados),
    contarPagamentosEmAtraso(supabase, id),
    contarLeadsParaHoje(supabase, id, hoje),
    contarTarefasUrgentes(supabase, hoje, id),
    supabase.from('agenda_eventos').select('id, grupo_id').eq('estudio_id', id).eq('data', hoje).eq('tipo', 'Treino').neq('estado', 'Cancelado').is('pt_id', null),
    supabase.from('alerts').select('regra_chave, estado').eq('estudio_id', id).neq('estado', 'Resolvido').in('regra_chave', ['cliente_sem_treino_agendado', 'reavaliacao_atrasada', 'reavaliacao_proxima']),
    supabase
      .from('agenda_eventos')
      .select('id, grupo_id, data, hora_inicio')
      .eq('estudio_id', id)
      .in('tipo', ['Treino', 'Avaliação', 'Sessão experimental'])
      .neq('estado', 'Cancelado')
      .gte('data', inicioOcupacao)
      .lt('data', hoje)
      .limit(5000),
    supabase.from('aulas').select('data, hora_inicio').eq('estudio_id', id).neq('estado', 'Cancelada').gte('data', inicioOcupacao).lt('data', hoje),
    // Mesma base do contador de pagamentos em atraso: clientes que não
    // estão Inativos (os Pendentes com a mensalidade caducada contam).
    supabase.from('clientes').select('id', { count: 'exact', head: true }).eq('estudio_id', id).eq('cliente_pt', true).eq('teste', false).neq('estado', 'Inativo'),
    supabase.from('leads').select('entrada').eq('estudio_id', id).order('entrada').limit(1),
  ])

  const dentro = (d: string, de: string, ate: string) => d >= de && d <= ate
  const somaEntre = (de: string, ate: string) =>
    Math.round(receitas.filter((r) => dentro(r.data, de, ate)).reduce((s, r) => s + r.valor, 0) * 100) / 100
  const receitaMensal = somaPorMes(receitas, meses)
  const despesaMensal = somaPorMes(despesas, meses)

  // Clientes ativos: o valor de agora; para comparar, a fotografia do
  // primeiro dia do período anterior que existir até ao início do
  // período (sem fotografia nessa altura, não há comparação).
  const fotografias = ((fotos ?? []) as { data: string; metricas: { clientes_ativos?: number } }[])
    .filter((f) => typeof f.metricas?.clientes_ativos === 'number')
    .map((f) => ({ data: f.data, valor: f.metricas.clientes_ativos as number }))
  const noInicio = [...fotografias].reverse().find((f) => f.data <= intervalo.ateAnterior && f.data >= intervalo.deAnterior)
  const passo = Math.max(1, Math.ceil(fotografias.length / 40))
  const serieAtivos = fotografias.filter((_, i) => i % passo === 0 || i === fotografias.length - 1).map((f) => f.valor)

  const leads = (leadsData ?? []) as { id: string; entrada: string }[]
  const primeiraLead = ((primeiraLeadData ?? []) as { entrada: string }[])[0]?.entrada?.slice(0, 10) ?? null
  const leadsEntre = (de: string, ate: string) => leads.filter((l) => dentro(l.entrada.slice(0, 10), de, ate)).length
  const leadsPorMes = somaPorMes(leads.map((l) => ({ data: l.entrada, valor: 1 })), meses)
  const primeiroMesComLeads = leadsPorMes.findIndex((v) => v > 0)

  // Funil das leads dos últimos 90 dias.
  const idsFunil = leads.filter((l) => l.entrada.slice(0, 10) >= inicioFunil).map((l) => l.id)
  let historico: HistoricoEtapaLinha[] = []
  if (idsFunil.length > 0) {
    const { data } = await supabase.from('lead_stage_history').select('lead_id, estado_anterior, estado_novo, criado_em').in('lead_id', idsFunil)
    historico = (data ?? []) as HistoricoEtapaLinha[]
  }
  const metricas = calcularMetricasFunil(idsFunil, historico, [])
  const funil = funilCurto(idsFunil, historico)

  const alertas = (alertasData ?? []) as { regra_chave: string; estado: string }[]
  const semTreino = alertas.filter((a) => a.regra_chave === 'cliente_sem_treino_agendado' && a.estado !== 'Adiado').length
  const reavaliacoes = alertas.filter((a) => a.regra_chave.startsWith('reavaliacao')).length
  const semInstrutor = new Set(((semInstrutorData ?? []) as { id: string; grupo_id: string | null }[]).map((e) => e.grupo_id ?? e.id)).size

  const eventos = (eventosData ?? []) as { id: string; grupo_id: string | null; data: string; hora_inicio: string }[]
  const vistos = new Set<string>()
  const marcacoes: { data: string; hora: string }[] = []
  for (const e of eventos) {
    const chave = e.grupo_id ?? e.id
    if (vistos.has(chave)) continue
    vistos.add(chave)
    marcacoes.push({ data: e.data, hora: e.hora_inicio })
  }
  for (const a of (aulasData ?? []) as { data: string; hora_inicio: string }[]) marcacoes.push({ data: a.data, hora: a.hora_inicio })

  const slug = estudio.slug

  return {
    intervalo,
    receita: {
      atual: somaEntre(intervalo.de, intervalo.ate),
      anterior: somaEntre(intervalo.deAnterior, intervalo.ateAnterior),
      serie: receitaMensal,
    },
    clientesAtivos: { atual: ativosAgora ?? 0, anterior: noInicio?.valor ?? null, serie: serieAtivos },
    leads: {
      atual: leadsEntre(intervalo.de, intervalo.ate),
      // Antes da primeira lead registada na gestão não há com que comparar.
      anterior: primeiraLead && primeiraLead <= intervalo.deAnterior ? leadsEntre(intervalo.deAnterior, intervalo.ateAnterior) : null,
      serie: primeiroMesComLeads < 0 ? [] : leadsPorMes.slice(primeiroMesComLeads),
    },
    emAtraso,
    meses,
    receitaMensal,
    despesaMensal,
    paraHoje: [
      { id: 'pagamentos', rotulo: 'Pagamentos em atraso', total: emAtraso, href: `/painel/${slug}/pagamentos`, urgente: true },
      { id: 'leads', rotulo: 'Leads para contactar', total: leadsHoje, href: `/painel/${slug}/leads` },
      { id: 'instrutor', rotulo: 'Treinos de hoje sem instrutor', total: semInstrutor, href: `/painel/${slug}/agenda` },
      { id: 'tarefas', rotulo: 'Tarefas em atraso', total: tarefas, href: `/painel/${slug}/tarefas` },
      { id: 'reavaliacoes', rotulo: 'Reavaliações por marcar', total: reavaliacoes, href: `/painel/${slug}/alertas` },
      { id: 'sem-treino', rotulo: 'Clientes sem treino marcado', total: semTreino, href: `/painel/${slug}/alertas?tipo=cliente_sem_treino_agendado` },
    ],
    funil,
    conversao: idsFunil.length > 0 ? funil[funil.length - 1].total / idsFunil.length : null,
    horasPrimeiroContacto: metricas.horasMediasPrimeiroContacto,
    ocupacao: grelhaOcupacao(marcacoes),
    mensalidades: { emDia: Math.max(0, (naoInativos ?? 0) - emAtraso), total: naoInativos ?? 0 },
  }
}
