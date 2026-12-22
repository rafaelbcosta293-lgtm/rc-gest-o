import Link from '@/components/LinkRapido'
import { ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react'
import type { ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { getEstudios, filtrarPorEstudio } from '@/lib/data/estudios'
import { areaBloqueada } from '@/lib/data/gate'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { corEstudio } from '@/lib/data/constantes'
import { mrrAtual } from '@/lib/data/financeiro'
import { carregarReceitas } from '@/lib/data/receita'
import { carregarDadosRelatorioComercial } from '@/lib/data/relatorioComercialDados'
import {
  VISTAS,
  deslocarDia,
  intervaloAnterior,
  intervaloDoPeriodo,
  lerDia,
  lerPeriodo,
  lerVista,
  tituloDoPeriodo,
  variacao,
  type Periodo,
  type Vista,
} from '@/lib/data/analise'
import { Barra, BarraOpcoes, BarraPeriodo, BarraSeparador } from '@/components/Barra'
import PortaSenha from '@/components/PortaSenha'
import RelatorioComercial from '@/components/RelatorioComercial'
import ImprimirButton from '@/components/ImprimirButton'
import TituloSeccao from '@/components/TituloSeccao'
import { desbloquearAdmin } from '../actions'

export const metadata = { title: 'Análise' }

const ROTA = '/painel/admin/analise'

type SP = { estudio?: string; periodo?: string; dia?: string; ver?: string; erroSenha?: string }
type Est = { id: number; slug: string; nome: string }

// Análise: uma só página com a situação do negócio (pedido do Rafael,
// 22 de dezembro de 2026). Junta o que estava em "Este mês", "Agora",
// "Relatório" e "Relatório comercial", sem repetir números. Em cima, os
// filtros: estúdio, período (dia, mês, ano) e o que ver (tudo, clientes,
// leads, financeiro, treinos). Cada número mostra a divisão por estúdio
// quando se veem os dois, e a comparação com o período anterior.
export default async function AnalisePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams
  const supabase = await createClient()

  if (await areaBloqueada(supabase, 'admin')) {
    return <PortaSenha titulo="Administração — Análise" destino={ROTA} action={desbloquearAdmin} erro={sp.erroSenha} />
  }

  const todos = (await getEstudios(supabase)) as Est[]
  const estudios = filtrarPorEstudio(todos, sp.estudio) as Est[]
  const umSo = estudios.length === 1 ? estudios[0].slug : undefined
  const hoje = hojeEmLisboa()
  const periodo = lerPeriodo(sp.periodo)
  const dia = lerDia(sp.dia, hoje)
  const vista = lerVista(sp.ver)
  const atual = intervaloDoPeriodo(periodo, dia)
  const anterior = intervaloAnterior(periodo, dia, hoje)

  const link = (o: { estudio?: string; periodo?: Periodo; dia?: string; ver?: Vista }) => {
    const p = new URLSearchParams()
    const est = 'estudio' in o ? o.estudio : umSo
    const per = o.periodo ?? periodo
    const d = 'dia' in o ? o.dia : dia
    const v = o.ver ?? vista
    if (est) p.set('estudio', est)
    if (per !== 'mes') p.set('periodo', per)
    if (d && d !== hoje) p.set('dia', d)
    if (v !== 'tudo') p.set('ver', v)
    const qs = p.toString()
    return qs ? `${ROTA}?${qs}` : ROTA
  }

  const ver = (s: Vista) => vista === 'tudo' || vista === s
  const dados = await carregarDados(supabase, estudios, hoje, atual, anterior)
  const seguinte = deslocarDia(periodo, dia, 1)

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 print:py-0">
      <div className="flex items-center justify-between print:hidden">
        <Link href="/painel/admin" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Resumo
        </Link>
        <ImprimirButton />
      </div>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground">Análise</h1>

      <div className="mt-3 flex flex-col gap-2">
        <Barra rotulo="Estúdio e período" className="w-fit max-w-full">
          <BarraOpcoes
            segmentado
            opcoes={[
              { href: link({ estudio: undefined }), rotulo: 'Os dois', ativo: !umSo },
              ...todos.map((e) => ({ href: link({ estudio: e.slug }), rotulo: e.nome, ativo: umSo === e.slug })),
            ]}
          />
          <BarraSeparador />
          <BarraOpcoes
            segmentado
            opcoes={(['dia', 'mes', 'ano'] as Periodo[]).map((p) => ({
              href: link({ periodo: p }),
              rotulo: p === 'dia' ? 'Dia' : p === 'mes' ? 'Mês' : 'Ano',
              ativo: periodo === p,
            }))}
          />
          <BarraSeparador className="sempre max-sm:hidden" />
          <BarraPeriodo
            className="max-sm:w-full"
            anterior={link({ dia: deslocarDia(periodo, dia, -1) })}
            seguinte={intervaloDoPeriodo(periodo, seguinte).inicio <= hoje ? link({ dia: seguinte > hoje ? hoje : seguinte }) : null}
            titulo={tituloDoPeriodo(periodo, dia)}
            largura="15ch"
            hoje={link({ dia: undefined })}
            noPeriodoDeHoje={intervaloDoPeriodo(periodo, hoje).inicio === atual.inicio}
          />
        </Barra>
        <Barra rotulo="O que ver" className="w-fit max-w-full">
          <BarraOpcoes opcoes={VISTAS.map((v) => ({ href: link({ ver: v.chave }), rotulo: v.rotulo, ativo: vista === v.chave }))} />
        </Barra>
      </div>

      {ver('clientes') && (
        <>
          <TituloSeccao cor="teal">Agora</TituloSeccao>
          <Grelha>
            <Indicador rotulo="Clientes ativos" v={dados.agora.ativos} estudios={estudios} />
            <Indicador rotulo="Pendentes" v={dados.agora.pendentes} estudios={estudios} />
            <Indicador rotulo="Suspensos" v={dados.agora.suspensos} estudios={estudios} />
            {vista === 'clientes' && <Indicador rotulo="Inativos" v={dados.agora.inativos} estudios={estudios} />}
            <Indicador rotulo="Experimentais marcadas" v={dados.agora.experimentais} estudios={estudios} />
            <Indicador rotulo="Alertas críticos" v={dados.agora.criticos} estudios={estudios} alerta />
          </Grelha>

          <TituloSeccao cor="azul">Clientes · {tituloDoPeriodo(periodo, dia)}</TituloSeccao>
          <Grelha>
            <Indicador rotulo="Novos clientes" v={dados.periodo.novos} antes={dados.antes.novos} estudios={estudios} />
            <Indicador rotulo="Cancelamentos" v={dados.periodo.cancelados} antes={dados.antes.cancelados} estudios={estudios} descerEBom />
            <Indicador
              rotulo="Saídas (churn)"
              texto={`${pct(soma(dados.periodo.cancelados), soma(dados.agora.ativos))}%`}
              formula="Cancelamentos do período a dividir pelos clientes ativos agora."
              estudios={estudios}
            />
          </Grelha>
        </>
      )}

      {ver('comercial') && (
        <>
          <TituloSeccao cor="laranja">Leads e vendas · {tituloDoPeriodo(periodo, dia)}</TituloSeccao>
          <Grelha>
            <Indicador rotulo="Leads novas" v={dados.periodo.leads} antes={dados.antes.leads} estudios={estudios} />
            <Indicador rotulo="Vendas" v={dados.periodo.vendas} antes={dados.antes.vendas} estudios={estudios} />
            <Indicador
              rotulo="Conversão"
              texto={`${pct(soma(dados.periodo.vendas), soma(dados.periodo.leads))}%`}
              formula="Leads ganhas no período a dividir pelas leads que entraram no período."
              estudios={estudios}
            />
          </Grelha>
          {vista === 'comercial' && (
            <div className="mt-4">
              <RelatorioComercial
                dados={await carregarDadosRelatorioComercial(supabase, estudios.map((e) => e.id), `${dia.slice(0, 4)}-01-01`)}
                dia={fimOuHoje(atual.fimExclusivo, hoje)}
                hoje={hoje}
              />
            </div>
          )}
        </>
      )}

      {ver('financeiro') && (
        <>
          <TituloSeccao cor="ambar">Financeiro · {tituloDoPeriodo(periodo, dia)}</TituloSeccao>
          <Grelha>
            <Indicador rotulo="Faturação" v={dados.periodo.receita} antes={dados.antes.receita} estudios={estudios} euros />
            <Indicador rotulo="Despesas" v={dados.periodo.despesas} antes={dados.antes.despesas} estudios={estudios} euros descerEBom />
            <Indicador
              rotulo="Lucro"
              v={dados.periodo.receita.map((r, i) => r - dados.periodo.despesas[i])}
              antes={dados.antes.receita.map((r, i) => r - dados.antes.despesas[i])}
              estudios={estudios}
              euros
              formula="Faturação menos despesas registadas no período."
            />
            <Indicador
              rotulo="Mensalidades por mês (MRR)"
              v={dados.agora.mrr}
              estudios={estudios}
              euros
              formula="Soma das mensalidades em vigor hoje, convertidas para valor por mês."
            />
          </Grelha>
          <Link
            href={`/painel/admin/financeiro${umSo ? `?estudio=${umSo}` : ''}`}
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#7a5f14] hover:underline dark:text-brand print:hidden"
          >
            Análise financeira completa <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </>
      )}

      {ver('treinos') && (
        <>
          <TituloSeccao cor="roxo">Treinos · {tituloDoPeriodo(periodo, dia)}</TituloSeccao>
          <Grelha>
            <Indicador rotulo="Treinos realizados" v={dados.periodo.treinos} antes={dados.antes.treinos} estudios={estudios} />
            <Indicador rotulo="Faltas avisadas" v={dados.periodo.faltas} antes={dados.antes.faltas} estudios={estudios} descerEBom />
            <Indicador
              rotulo="Treinos por cliente ativo"
              texto={soma(dados.agora.ativos) ? (soma(dados.periodo.treinos) / soma(dados.agora.ativos)).toFixed(1).replace('.', ',') : '—'}
              formula="Treinos realizados no período a dividir pelos clientes ativos agora."
              estudios={estudios}
            />
          </Grelha>
        </>
      )}
    </div>
  )
}

function fimOuHoje(fimExclusivo: string, hoje: string): string {
  const d = new Date(`${fimExclusivo}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  const ultimo = d.toISOString().slice(0, 10)
  return ultimo > hoje ? hoje : ultimo
}

const soma = (v: number[]) => v.reduce((s, x) => s + x, 0)
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)
const euros = (n: number) => `€${Math.round(n).toLocaleString('pt-PT')}`

function Grelha({ children }: { children: ReactNode }) {
  return <div className="rc-cascata mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">{children}</div>
}

// Um número: o total, a divisão por estúdio (quando se veem os dois) e a
// variação face ao período anterior.
function Indicador({
  rotulo,
  v,
  antes,
  texto,
  estudios,
  euros: emEuros = false,
  descerEBom = false,
  alerta = false,
  formula,
}: {
  rotulo: string
  v?: number[]
  antes?: number[]
  texto?: string
  estudios: Est[]
  euros?: boolean
  descerEBom?: boolean
  alerta?: boolean
  formula?: string
}) {
  const total = v ? soma(v) : 0
  const fmt = (n: number) => (emEuros ? euros(n) : n.toLocaleString('pt-PT'))
  const delta = v && antes ? variacao(total, soma(antes)) : null
  const bom = delta === null ? null : descerEBom ? delta < 0 : delta > 0
  return (
    <div className="rounded-2xl border border-border-subtle bg-surface px-3.5 py-3 shadow-card" title={formula}>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{rotulo}</p>
      <div className="mt-1 flex items-baseline gap-2">
        <span className={`text-2xl font-light tabular-nums tracking-tight ${alerta && total > 0 ? 'text-red-600 dark:text-red-400' : 'text-foreground'}`}>
          {texto ?? fmt(total)}
        </span>
        {delta !== null && delta !== 0 && (
          <span
            className={`inline-flex items-center text-xs font-semibold ${bom ? 'text-accent' : 'text-red-600 dark:text-red-400'}`}
            title="Comparado com o período anterior (até ao mesmo dia, se este ainda decorre)"
          >
            {delta > 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
            {Math.abs(delta)}%
          </span>
        )}
      </div>
      {v && estudios.length > 1 && (
        <p className="mt-1 flex flex-wrap gap-x-2.5 text-xs text-muted">
          {estudios.map((e, i) => (
            <span key={e.id} className="inline-flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: corEstudio(e.slug).cor }} />
              {e.nome} {fmt(v[i])}
            </span>
          ))}
        </p>
      )}
    </div>
  )
}

type Intervalo = { inicio: string; fimExclusivo: string }

// Tudo o que a página mostra, por estúdio (cada lista vem na ordem de
// `estudios`). "agora" é o estado de hoje; "periodo" e "antes" são o
// período escolhido e o anterior, para a comparação.
async function carregarDados(supabase: SupabaseClient, estudios: Est[], hoje: string, atual: Intervalo, anterior: Intervalo) {
  const ids = estudios.map((e) => e.id)
  const idx = (estudioId: number) => ids.indexOf(estudioId)
  const zeros = () => ids.map(() => 0)

  const [
    { data: clientes, error: e1 },
    { data: leads, error: e2 },
    { data: alertas, error: e3 },
    { data: cancelamentos, error: e4 },
    { data: despesas, error: e5 },
    { data: pagamentos, error: e6 },
    receitas,
    presencas,
  ] = await Promise.all([
    supabase.from('clientes').select('id, estudio_id, estado, inicio_contrato').in('estudio_id', ids).eq('cliente_pt', true).eq('teste', false),
    supabase.from('leads').select('estudio_id, estado, entrada, fecho_em, visita_data').in('estudio_id', ids),
    supabase.from('alerts').select('estudio_id, severidade').in('estudio_id', ids).neq('estado', 'Resolvido'),
    supabase
      .from('activities')
      .select('estudio_id, criado_em')
      .in('estudio_id', ids)
      .eq('tipo', 'Cancelamento')
      .gte('criado_em', anterior.inicio)
      .lt('criado_em', atual.fimExclusivo),
    supabase
      .from('despesas')
      .select('estudio_id, data, valor')
      .in('estudio_id', ids)
      .is('anulado_em', null)
      .gte('data', anterior.inicio)
      .lt('data', atual.fimExclusivo),
    supabase
      .from('pagamentos_ativos')
      .select('cliente_id, valor, valor_mensalidade, valido_ate, mensalidade, data_pagamento')
      .eq('mensalidade', true)
      .gte('valido_ate', hoje)
      .order('data_pagamento', { ascending: false }),
    carregarReceitas(supabase, { de: anterior.inicio, ateExclusivo: atual.fimExclusivo, estudioIds: ids }),
    contarPresencas(supabase, ids, atual, anterior),
  ])
  for (const e of [e1, e2, e3, e4, e5, e6]) if (e) throw new Error(e.message)

  const dentro = (d: string | null | undefined, i: Intervalo) => !!d && d.slice(0, 10) >= i.inicio && d.slice(0, 10) < i.fimExclusivo

  const agora = { ativos: zeros(), pendentes: zeros(), suspensos: zeros(), inativos: zeros(), experimentais: zeros(), criticos: zeros(), mrr: zeros() }
  const periodo = { novos: zeros(), cancelados: zeros(), leads: zeros(), vendas: zeros(), receita: zeros(), despesas: zeros(), treinos: presencas.atual.presentes, faltas: presencas.atual.faltas }
  const antes = { novos: zeros(), cancelados: zeros(), leads: zeros(), vendas: zeros(), receita: zeros(), despesas: zeros(), treinos: presencas.anterior.presentes, faltas: presencas.anterior.faltas }

  const estudioDoCliente = new Map<string, number>()
  for (const c of clientes ?? []) {
    const i = idx(c.estudio_id)
    estudioDoCliente.set(c.id, c.estudio_id)
    if (c.estado === 'Ativo') agora.ativos[i]++
    else if (c.estado === 'Pendente') agora.pendentes[i]++
    else if (c.estado === 'Suspenso') agora.suspensos[i]++
    else if (c.estado === 'Inativo') agora.inativos[i]++
    if (dentro(c.inicio_contrato, atual)) periodo.novos[i]++
    if (dentro(c.inicio_contrato, anterior)) antes.novos[i]++
  }
  for (const l of leads ?? []) {
    const i = idx(l.estudio_id)
    if (l.visita_data && l.visita_data >= hoje && l.estado !== 'Perdida' && l.estado !== 'Ganha') agora.experimentais[i]++
    if (dentro(l.entrada, atual)) periodo.leads[i]++
    if (dentro(l.entrada, anterior)) antes.leads[i]++
    if (l.estado === 'Ganha' && dentro(l.fecho_em, atual)) periodo.vendas[i]++
    if (l.estado === 'Ganha' && dentro(l.fecho_em, anterior)) antes.vendas[i]++
  }
  for (const a of alertas ?? []) if (a.severidade === 'Crítico') agora.criticos[idx(a.estudio_id)]++
  for (const c of cancelamentos ?? []) {
    if (dentro(c.criado_em, atual)) periodo.cancelados[idx(c.estudio_id)]++
    else if (dentro(c.criado_em, anterior)) antes.cancelados[idx(c.estudio_id)]++
  }
  for (const d of despesas ?? []) {
    if (dentro(d.data, atual)) periodo.despesas[idx(d.estudio_id)] += Number(d.valor)
    else if (dentro(d.data, anterior)) antes.despesas[idx(d.estudio_id)] += Number(d.valor)
  }
  for (const r of receitas) {
    if (dentro(r.data, atual)) periodo.receita[idx(r.estudioId)] += r.valor
    else if (dentro(r.data, anterior)) antes.receita[idx(r.estudioId)] += r.valor
  }
  // MRR: a mensalidade mais recente de cada cliente, ainda em vigor.
  const vistos = new Set<string>()
  const porEstudio = ids.map(() => [] as { valor: number; valido_ate: string }[])
  for (const p of pagamentos ?? []) {
    const est = estudioDoCliente.get(p.cliente_id)
    if (est === undefined || vistos.has(p.cliente_id)) continue
    vistos.add(p.cliente_id)
    porEstudio[idx(est)].push({ valor: Number(p.valor_mensalidade ?? p.valor), valido_ate: p.valido_ate })
  }
  agora.mrr = porEstudio.map((lista) => mrrAtual(lista, hoje))

  return { agora, periodo, antes }
}

// Contagens (não linhas: num ano passam das mil) de presenças e faltas
// avisadas, por estúdio, no período e no anterior.
async function contarPresencas(supabase: SupabaseClient, ids: number[], atual: Intervalo, anterior: Intervalo) {
  const contar = async (estudioId: number, i: Intervalo, estado: string) => {
    const { count, error } = await supabase
      .from('presencas')
      .select('id, clientes!inner(estudio_id)', { count: 'exact', head: true })
      .eq('clientes.estudio_id', estudioId)
      .eq('estado', estado)
      .gte('data', i.inicio)
      .lt('data', i.fimExclusivo)
    if (error) throw new Error(error.message)
    return count ?? 0
  }
  const por = (i: Intervalo, estado: string) => Promise.all(ids.map((id) => contar(id, i, estado)))
  const [ap, af, bp, bf] = await Promise.all([
    por(atual, 'Presente'),
    por(atual, 'Faltou (avisou)'),
    por(anterior, 'Presente'),
    por(anterior, 'Faltou (avisou)'),
  ])
  return { atual: { presentes: ap, faltas: af }, anterior: { presentes: bp, faltas: bf } }
}
