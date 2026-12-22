import NumeroBaixo from '@/components/painel/NumeroBaixo'
import Link from '@/components/LinkRapido'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { notFound } from 'next/navigation'
import { UsersRound, FileText, Users, Wallet, AlertCircle, Bell, Cake, Target } from 'lucide-react'
import ClientesSemTreinos from './ClientesSemTreinos'
import CabecalhoDoDia from '@/components/CabecalhoDoDia'
import { ehContaPartilhada } from '@/lib/data/acessos'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug } from '@/lib/data/estudios'
import { getSessaoAtual, papeisDaSessao } from '@/lib/data/sessao'
import { segurosPorPagar } from '@/lib/data/clientes'
import { proximoAniversario, idadeEm } from '@/lib/data/aniversarios'
import AgendaConteudo from './agenda/AgendaConteudo'
import type { AlertaRegistado } from '@/lib/supabase/database.types'

// Um número do resumo do estúdio, com o aspeto dos cartões da Visão
// geral da Administração (pedido do dono, 21 dez 2026: o mesmo design em
// todas as áreas): título pequeno com ícone e número grande e fino. Baixo
// de propósito, para a Agenda continuar a começar cedo no ecrã. Toca-se
// para abrir o módulo; o que pede atenção fica com o número a vermelho.
// Os números do estúdio: o cartão baixo comum (components/painel/NumeroBaixo).
const NumeroResumo = NumeroBaixo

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
  // O aviso "clientes sem treinos marcados" só se sabe mais abaixo; vai
  // para a linha dos avisos da Agenda por esta promessa, sem atrasar o
  // arranque da Agenda.
  const { promise: avisosPromise, resolve: entregarAvisos } = Promise.withResolvers<React.ReactNode>()
  const agendaPromise = AgendaConteudo({
    estudio,
    avisos: avisosPromise,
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
  // Saudação com o primeiro nome, menos nas contas partilhadas dos
  // estúdios ("Boa tarde, RC" não diz nada).
  const primeiroNome = ehContaPartilhada(sessao.email ?? null) ? null : sessao.perfil?.nome?.trim().split(/\s+/)[0]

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
  entregarAvisos(<ClientesSemTreinos clientes={semTreinos} slug={slug} />)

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
      <CabecalhoDoDia hoje={hojeEmLisboa()} nome={primeiroNome} contexto={estudio.nome} compacto />

      {/* Os números do estúdio em cartões baixos, como na Visão geral. */}
      <div className="rc-cascata mt-3 grid grid-cols-3 gap-2 sm:gap-3 lg:grid-cols-6">
        <NumeroResumo href={`/painel/${slug}/clientes`} icone={Users} label="Clientes ativos" valor={ativos} destaque />
        <NumeroResumo href={`/painel/${slug}/pagamentos`} icone={Wallet} label="Pagamentos em dia" valor={emDiaCount} extra={`de ${totalPagamentos}`} />
        <NumeroResumo href={`/painel/${slug}/pagamentos`} icone={AlertCircle} label="Pendências" valor={pendenciasTotais} aviso={pendenciasTotais > 0} />
        <NumeroResumo href={`/painel/${slug}/alertas`} icone={Bell} label="Alertas" valor={alertasVisiveis.length} aviso={alertasVisiveis.length > 0} />
        <NumeroResumo
          href={`/painel/${slug}/clientes/aniversarios`}
          icone={Cake}
          label="Aniversários hoje"
          valor={aniversariantesHoje.length}
          extra={aniversariantesHoje.length > 0 ? aniversariantesHoje.map((c) => `${c.nome} (${c.idade})`).join(', ') : undefined}
        />
        <NumeroResumo href={`/painel/${slug}/leads`} icone={Target} label="Leads novas" valor={leadsNovas} />
      </div>

      <div className="mt-3">{await agendaPromise}</div>
    </div>
  )
}
