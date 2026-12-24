import { carregarCustoPorLead, custoPorLeadDoMes, explicarCustoPorLead } from '@/lib/data/custoPorLead'
import Link from '@/components/LinkRapido'
import { Upload, Plus, Table2 } from 'lucide-react'
import { Barra } from '@/components/Barra'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug, getEquipaDoEstudio } from '@/lib/data/estudios'
import { getSessaoAtual, papeisDaSessao } from '@/lib/data/sessao'
import { somarDias } from '@/lib/data/horarios'
import { ESTADOS_LEAD } from '@/lib/data/constantes'
import { calcularMetricasFunil, type HistoricoEtapaLinha } from '@/lib/data/funil'
import { FaixaNumeros, FunilVisual } from './ResumoLeads'
import LeadsKanban, { type LeadResumo } from './LeadsKanban'
import JanelaLeads from './JanelaLeads'
import { AbrirComBotaoDireito, BotaoAbrirJanela } from '@/components/janela/Janela'
import ExportarCsvButton from '@/components/ExportarCsvButton'
import type { QuadroDoDia } from '@/lib/supabase/database.types'
import { hojeEmLisboa } from '@/lib/data/hoje'

const ORDEM_FUNIL = Object.keys(ESTADOS_LEAD) as (keyof typeof ESTADOS_LEAD)[]
const JANELA_FUNIL_DIAS = 90

export default async function LeadsPage({
  params,
}: {
  params: Promise<{ estudio: string }>
}) {
  const { estudio: slug } = await params

  const supabase = await createClient()
  const estudio = await getEstudioPorSlug(supabase, slug)
  if (!estudio) {
    notFound()
  }

  const hoje = hojeEmLisboa()

  // Tudo de uma vez: o histórico das etapas filtra-se pelo estúdio na
  // própria consulta (antes esperava pela lista e pedia-o lead a lead).
  const [{ data, error }, pts, sessao, { data: quadroData, error: erroQuadro }, { data: historicoData, error: erroHistorico }] = await Promise.all([
    supabase
      .from('leads')
      .select(
        'id, nome, telefone, estado, origem, temperatura, responsavel_id, proximo_contacto, visita_data, visita_hora, valor_potencial, entrada, responsavel:perfis!responsavel_id(nome)'
      )
      .eq('estudio_id', estudio.id)
      .order('proximo_contacto', { ascending: true, nullsFirst: false }),
    getEquipaDoEstudio(supabase, estudio.id),
    getSessaoAtual(),
    supabase.rpc('quadro_do_dia', { p_estudio: estudio.id, p_dia: hoje }),
    supabase
      .from('lead_stage_history')
      .select('lead_id, estado_anterior, estado_novo, criado_em, leads!inner(estudio_id)')
      .eq('leads.estudio_id', estudio.id),
  ])

  if (error) {
    throw new Error(error.message)
  }
  if (erroQuadro) {
    throw new Error(erroQuadro.message)
  }

  const { ehAdmin } = papeisDaSessao(sessao)
  // Custo por lead deste estúdio (anúncios das Despesas ÷ leads) — só a
  // administração vê valores em euros.
  const custoPorLead = ehAdmin ? await carregarCustoPorLead(supabase, [estudio.id], hoje) : null
  const custoDesteMes = custoPorLead?.todosOsMeses.find((m) => m.mes === hoje.slice(0, 7))
  const quadro = ((quadroData as QuadroDoDia[] | null) ?? [])[0] ?? null
  const leads = (data ?? []) as unknown as LeadResumo[]

  if (erroHistorico) {
    throw new Error(erroHistorico.message)
  }
  const historico: HistoricoEtapaLinha[] = (historicoData ?? []).map(({ lead_id, estado_anterior, estado_novo, criado_em }) => ({ lead_id, estado_anterior, estado_novo, criado_em }))

  const limiteFunil = somarDias(hoje, -JANELA_FUNIL_DIAS)
  const leadsNoFunil = leads.filter((l) => l.entrada >= limiteFunil).map((l) => l.id)
  const funil = calcularMetricasFunil(leadsNoFunil, historico, ORDEM_FUNIL)

  const agora: Record<string, number> = {}
  for (const l of leads) agora[l.estado] = (agora[l.estado] ?? 0) + 1

  const emAberto = (l: LeadResumo) => l.estado !== 'Ganha' && l.estado !== 'Perdida'
  const visitasHoje = leads.filter((l) => emAberto(l) && l.visita_data === hoje)
  const contactosHoje = leads.filter(
    (l) => emAberto(l) && l.proximo_contacto && l.proximo_contacto <= hoje && l.visita_data !== hoje
  )

  const leadsParaCsv = leads.map((l) => ({
    nome: l.nome,
    telefone: l.telefone,
    estado: l.estado,
    origem: l.origem,
    temperatura: l.temperatura,
    responsavel: l.responsavel?.nome ?? '',
    proximo_contacto: l.proximo_contacto,
    valor_potencial: l.valor_potencial,
    entrada: l.entrada,
  }))

  return (
    <JanelaLeads slug={slug}>
    <div className="mx-auto max-w-[1600px] px-4 py-8">

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Leads</h1>
          <p className="mt-1 text-sm text-muted">
            {estudio.nome} · {leads.length} {leads.length === 1 ? 'lead' : 'leads'}
          </p>
        </div>
        <Barra rotulo="Ações" className="max-sm:w-full max-sm:justify-between">
          <ExportarCsvButton
            className="barra-item max-sm:hidden"
            colunas={[
              { chave: 'nome', label: 'Nome' },
              { chave: 'telefone', label: 'Telefone' },
              { chave: 'estado', label: 'Estado' },
              { chave: 'origem', label: 'Origem' },
              { chave: 'temperatura', label: 'Temperatura' },
              { chave: 'responsavel', label: 'Responsável' },
              { chave: 'proximo_contacto', label: 'Próximo contacto' },
              { chave: 'valor_potencial', label: 'Valor potencial' },
              { chave: 'entrada', label: 'Entrada' },
            ]}
            linhas={leadsParaCsv}
            nomeFicheiro={`leads-${slug}`}
          />
          <Link href={`/painel/${slug}/leads/lista`} className="barra-item">
            <Table2 className="h-4 w-4" /> Lista
          </Link>
          <Link href={`/painel/${slug}/leads/importar`} className="barra-item">
            <Upload className="h-4 w-4" /> Importar
          </Link>
          <BotaoAbrirJanela className="barra-item barra-primario">
            <Plus className="h-4 w-4" /> Lead
          </BotaoAbrirJanela>
        </Barra>
      </div>

      {quadro && (
        <FaixaNumeros
          destaquePrimeiro
          titulo="Hoje"
          itens={[
            { label: 'Leads novas', valor: quadro.leads_novas },
            { label: 'Contactos', valor: quadro.contactos },
            { label: 'Com sucesso', valor: quadro.contactos_sucesso },
            { label: 'Exp. agendadas', valor: quadro.sessoes_agendadas, detalhe: 'Sessões experimentais agendadas hoje' },
            { label: 'Exp. para hoje', valor: quadro.sessoes_para_hoje, detalhe: 'Sessões experimentais marcadas para hoje' },
            {
              label: ehAdmin && quadro.vendas > 0 ? `Vendas · €${quadro.valor_vendas}` : 'Vendas',
              valor: quadro.vendas,
            },
          ]}
        />
      )}

      {custoPorLead && (
        <FaixaNumeros
          titulo="Custo por lead · anúncios ÷ leads"
          itens={[
            {
              label: 'Este mês',
              valor:
                custoDesteMes && custoDesteMes.anuncios > 0 && custoDesteMes.leads > 0
                  ? `${custoPorLeadDoMes(custoDesteMes)!.toLocaleString('pt-PT', { minimumFractionDigits: 2 })} €`
                  : '—',
              detalhe:
                custoDesteMes && custoDesteMes.anuncios > 0
                  ? `${custoDesteMes.anuncios.toLocaleString('pt-PT', { minimumFractionDigits: 2 })} € de anúncios (Despesas → MKT - Anúncios) ÷ ${custoDesteMes.leads} leads este mês.`
                  : 'Ainda não há despesa de "MKT - Anúncios" lançada neste estúdio este mês.',
            },
            {
              label: 'Média (até 6 meses)',
              valor: custoPorLead.valor != null ? `${custoPorLead.valor.toLocaleString('pt-PT', { minimumFractionDigits: 2 })} €` : '—',
              detalhe: explicarCustoPorLead(custoPorLead),
            },
            { label: 'Leads este mês', valor: custoDesteMes?.leads ?? 0 },
          ]}
        />
      )}

      {funil.total > 0 && <FunilVisual funil={funil} dias={JANELA_FUNIL_DIAS} agora={agora} />}

      {(visitasHoje.length > 0 || contactosHoje.length > 0) && (
        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-900 dark:bg-amber-950">
          <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-200">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
            Para hoje
          </h2>
          <div className="mt-2 grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
            {visitasHoje.map((l) => (
              <AbrirComBotaoDireito key={`visita-${l.id}`} alvo={l.id}>
              <Link
                href={`/painel/${slug}/leads/${l.id}`}
                className="flex items-center justify-between gap-3 rounded-lg bg-surface px-3 py-1.5 text-sm hover:bg-brand/[.06]"
              >
                <span className="text-foreground">{l.nome}</span>
                <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Visita{l.visita_hora ? ` às ${l.visita_hora.slice(0, 5)}` : ''}
                </span>
              </Link>
              </AbrirComBotaoDireito>
            ))}
            {contactosHoje.map((l) => {
              const atrasado = l.proximo_contacto! < hoje
              return (
                <AbrirComBotaoDireito key={`contacto-${l.id}`} alvo={l.id}>
                <Link
                  href={`/painel/${slug}/leads/${l.id}`}
                  className="flex items-center justify-between gap-3 rounded-lg bg-surface px-3 py-1.5 text-sm hover:bg-brand/[.06]"
                >
                  <span className="text-foreground">{l.nome}</span>
                  <span className={`text-xs font-medium ${atrasado ? 'text-red-600' : 'text-amber-700 dark:text-amber-400'}`}>
                    Contactar {atrasado ? '(em atraso)' : 'hoje'}
                  </span>
                </Link>
                </AbrirComBotaoDireito>
              )
            })}
          </div>
        </div>
      )}

      {leads.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-border-subtle p-8 text-center text-sm text-muted">
          Ainda não há leads registados.
        </div>
      ) : (
        <LeadsKanban estudioSlug={slug} leads={leads} pts={pts} />
      )}
    </div>
    </JanelaLeads>
  )
}
