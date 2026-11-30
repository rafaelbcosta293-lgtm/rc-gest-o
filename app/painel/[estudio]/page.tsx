import Link from '@/components/LinkRapido'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { notFound } from 'next/navigation'
import { UsersRound, AlertTriangle, BellRing, Cake, CalendarX, CreditCard, Megaphone, FileText } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug } from '@/lib/data/estudios'
import { PALETA } from '@/lib/data/constantes'
import { getSessaoAtual, papeisDaSessao } from '@/lib/data/sessao'
import { segurosPorPagar } from '@/lib/data/clientes'
import { proximoAniversario, idadeEm } from '@/lib/data/aniversarios'
import AgendaConteudo from './agenda/AgendaConteudo'
import type { AlertaRegistado } from '@/lib/supabase/database.types'

// Cartão compacto e clicável para a linha de resumo do início do
// estúdio — tudo numa só linha (ícone + valor + legenda), para a
// agenda por baixo começar o mais cedo possível no ecrã; "extra" (ex.:
// "de 60", nomes dos aniversariantes) não desaparece, só passa a dica
// ao passar o rato em vez de ocupar uma linha própria.
function CartaoResumo({
  href,
  icone: Icone,
  cor,
  label,
  valor,
  extra,
  aviso = false,
}: {
  href: string
  icone: LucideIcon
  cor: { bg: string; tx: string }
  label: string
  valor: string | number
  extra?: string
  aviso?: boolean
}) {
  return (
    <Link
      href={href}
      title={extra}
      className={`relative flex items-center gap-2 rounded-xl border bg-surface px-2.5 py-2 shadow-card transition-colors hover:border-border-strong hover:bg-brand/[.04] ${
        aviso ? 'border-red-200 dark:border-red-900' : 'border-border-subtle'
      }`}
    >
      {aviso && (
        <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-red-500" aria-hidden />
      )}
      <span
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
        style={{ background: cor.bg, color: cor.tx }}
      >
        <Icone className="h-3.5 w-3.5" strokeWidth={2.25} />
      </span>
      <div className="min-w-0 leading-tight">
        <p className="font-mono text-sm font-bold tabular-nums text-foreground">{valor}</p>
        <p className="truncate text-[9px] font-semibold uppercase tracking-wide text-muted">{label}</p>
      </div>
    </Link>
  )
}

export default async function EstudioPage({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string }>
  searchParams: Promise<{ vista?: string; data?: string; pt?: string; error?: string }>
}) {
  const { estudio: slug } = await params
  const sp = await searchParams
  const supabase = await createClient()

  const [estudio, sessao] = await Promise.all([getEstudioPorSlug(supabase, slug), getSessaoAtual()])
  if (!estudio) {
    notFound()
  }

  // Chamada direta (sem JSX, sem await) para a Agenda já começar a
  // pedir os seus próprios dados agora — em paralelo com os pedidos do
  // resumo abaixo — em vez de só começar depois de todos eles
  // terminarem (o que a tornaria uma 2ª leva sequencial).
  const agendaPromise = AgendaConteudo({
    estudio,
    searchParams: sp,
    basePath: `/painel/${slug}`,
    mostrarVoltar: false,
    // "Relatório mensal" e "Equipa" (só gestão) vivem na barra da Agenda,
    // no espaço livre antes do zoom — em ecrãs mais estreitos só o ícone.
    extras: papeisDaSessao(sessao).ehGestao ? (
      <>
        <Link href={`/painel/${slug}/relatorio`} title="Relatório mensal" aria-label="Relatório mensal" className="barra-item">
          <FileText className="h-4 w-4" /> <span className="max-2xl:hidden">Relatório mensal</span>
        </Link>
        <Link href={`/painel/${slug}/equipa`} title="Equipa" aria-label="Equipa" className="barra-item">
          <UsersRound className="h-4 w-4" /> <span className="max-2xl:hidden">Equipa</span>
        </Link>
      </>
    ) : null,
  })

  // Estas cinco só precisam do estúdio, não umas das outras — correm
  // todas ao mesmo tempo em vez de à vez.
  const [
    { data: clientes },
    { data: pagamentosEstadoData },
    { data: leadsParadasData },
    { data: alertasData },
    { count: leadsNovasCount },
  ] = await Promise.all([
    supabase.from('clientes').select('id, nome, nascimento, estado, inicio_contrato, cliente_pt').eq('estudio_id', estudio.id).eq('teste', false),
    supabase.from('v_estado_pagamento').select('em_dia').eq('estudio_id', estudio.id),
    supabase.from('v_leads_paradas').select('id').eq('estudio_id', estudio.id),
    supabase.from('alerts').select('*').eq('estudio_id', estudio.id).neq('estado', 'Resolvido'),
    supabase
      .from('leads')
      .select('id', { count: 'exact', head: true })
      .eq('estudio_id', estudio.id)
      .eq('estado', 'Nova'),
  ])
  const leadsNovas = leadsNovasCount ?? 0

  const { ehGestao } = papeisDaSessao(sessao)

  // Todos os clientes (para os aniversários); as métricas de PT só
  // contam os clientes de PT.
  const todosClientes = clientes ?? []
  const clientesPt = todosClientes.filter((c) => c.cliente_pt !== false)
  const ativos = clientesPt.filter((c) => c.estado === 'Ativo').length

  const mensalidadesEmDivida = (pagamentosEstadoData ?? []).filter((p) => !p.em_dia).length
  const leadsContactoAtrasado = (leadsParadasData ?? []).length

  // Mesmo critério de visibilidade da página de Alertas: quem não gere
  // o estúdio só vê os alertas destinados ao seu papel.
  const todosAlertas = (alertasData ?? []) as AlertaRegistado[]
  const alertasVisiveis = ehGestao
    ? todosAlertas
    : todosAlertas.filter((a) => a.papel_destinatario && a.papel_destinatario === sessao.perfil?.papel)
  // Clientes sem treinos marcados (alerta "cliente sem treinos na
  // semana"): aparecem aqui, no ecrã principal, com o nome de cada um —
  // é a equipa do estúdio que tem de lhes ligar e marcar. Os adiados
  // ficam de fora até à data para que foram adiados.
  const nomePorCliente = new Map((clientes ?? []).map((c) => [c.id as string, c.nome as string]))
  const nomeCurtoDe = (nome: string) => {
    const partes = nome.trim().split(/\s+/)
    return partes.length > 1 ? `${partes[0]} ${partes[partes.length - 1]}` : partes[0]
  }
  const semTreinos = alertasVisiveis
    .filter((a) => a.regra_chave === 'cliente_sem_treino_agendado' && a.estado !== 'Adiado' && a.cliente_id)
    .map((a) => ({ id: a.cliente_id as string, nome: nomeCurtoDe(nomePorCliente.get(a.cliente_id as string) ?? a.titulo.split(':')[0]) }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt'))

  // Aniversários: toda a gente, com ou sem mensalidade ativa (como na
  // página de Aniversários e no SMS automático), e o dia de hoje visto
  // de Lisboa — o servidor está em UTC.
  const hoje = new Date(`${hojeEmLisboa()}T12:00:00`)
  const aniversariantesHoje = todosClientes
    .filter((c) => c.nascimento && proximoAniversario(c.nascimento, hoje).dias === 0)
    .map((c) => ({ id: c.id, nome: c.nome, idade: idadeEm(c.nascimento!, hoje) }))

  // Estas duas só precisam dos ids dos clientes ativos — também correm
  // em paralelo entre si.
  const clientesAtivos = clientesPt.filter((c) => c.estado === 'Ativo')
  const idsClientesAtivos = clientesAtivos.map((c) => c.id)
  const [{ data: segurosPagosData }, { data: reativacoesData }] = idsClientesAtivos.length
    ? await Promise.all([
        supabase
          .from('pagamentos_ativos')
          .select('cliente_id, data_pagamento')
          .in('cliente_id', idsClientesAtivos)
          .eq('inclui_seguro', true),
        supabase
          .from('pagamentos_ativos')
          .select('cliente_id, data_pagamento')
          .in('cliente_id', idsClientesAtivos)
          .eq('inclui_reativacao', true),
      ])
    : [{ data: [] }, { data: [] }]
  const segurosEmDivida = segurosPorPagar(
    clientesAtivos,
    new Date(),
    segurosPagosData ?? [],
    reativacoesData ?? []
  ).length

  const totalPagamentos = (pagamentosEstadoData ?? []).length
  const emDiaCount = totalPagamentos - mensalidadesEmDivida
  const pendenciasTotais = mensalidadesEmDivida + segurosEmDivida + leadsContactoAtrasado

  return (
    <div className="px-4 py-4 sm:px-6">
      {/* Resumo do dia inteiro numa só linha (computador) — cada caixa é
          só o essencial para uma leitura rápida; para mais pormenor
          abre-se a pasta correspondente. Compacto de propósito, para a
          agenda por baixo começar o mais cedo possível no ecrã. */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <CartaoResumo
          href={`/painel/${slug}/clientes`}
          icone={UsersRound}
          cor={PALETA.teal}
          label="Clientes ativos"
          valor={ativos}
        />
        <CartaoResumo
          href={`/painel/${slug}/pagamentos`}
          icone={CreditCard}
          cor={PALETA.ambar}
          label="Pagamentos em dia"
          valor={emDiaCount}
          extra={`de ${totalPagamentos}`}
        />
        <CartaoResumo
          href={`/painel/${slug}/pagamentos`}
          icone={AlertTriangle}
          cor={pendenciasTotais > 0 ? PALETA.vermelho : PALETA.verde}
          label="Pendências"
          valor={pendenciasTotais}
          aviso={pendenciasTotais > 0}
        />
        <CartaoResumo
          href={`/painel/${slug}/alertas`}
          icone={BellRing}
          cor={alertasVisiveis.length > 0 ? PALETA.vermelho : PALETA.verde}
          label="Alertas"
          valor={alertasVisiveis.length}
          aviso={alertasVisiveis.length > 0}
        />
        <CartaoResumo
          href={`/painel/${slug}/clientes/aniversarios`}
          icone={Cake}
          cor={PALETA.roxo}
          label="Aniversários hoje"
          valor={aniversariantesHoje.length}
          extra={
            aniversariantesHoje.length > 0
              ? aniversariantesHoje.map((c) => `${c.nome} (${c.idade})`).join(', ')
              : undefined
          }
        />
        <CartaoResumo
          href={`/painel/${slug}/leads`}
          icone={Megaphone}
          cor={PALETA.laranja}
          label="Leads novas"
          valor={leadsNovas}
          aviso={leadsNovas > 0}
        />
      </div>

      {/* Clientes sem treinos marcados: à vista de todos, por cima da
          Agenda. Tocar no nome abre a ficha do cliente; some sozinho
          quando o treino fica marcado. */}
      {semTreinos.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          <Link href={`/painel/${slug}/alertas?tipo=cliente_sem_treino_agendado`} className="inline-flex items-center gap-1.5 font-bold hover:underline">
            <CalendarX className="h-4 w-4 shrink-0" />
            {semTreinos.length === 1 ? '1 cliente sem treinos marcados:' : `${semTreinos.length} clientes sem treinos marcados:`}
          </Link>
          {semTreinos.map((c) => (
            <Link
              key={c.id}
              href={`/painel/${slug}/clientes/${c.id}`}
              className="rounded-full border border-red-300 bg-white/70 px-2.5 py-0.5 text-xs font-semibold hover:bg-white dark:border-red-800 dark:bg-red-900/40 dark:hover:bg-red-900"
            >
              {c.nome}
            </Link>
          ))}
        </div>
      )}

      <div className="mt-3">{await agendaPromise}</div>
    </div>
  )
}
