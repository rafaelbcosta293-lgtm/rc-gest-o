import JanelaClientes from '@/app/painel/[estudio]/treinos/JanelaClientes'
import { SERVICO_PT, carregarServicos } from '@/lib/data/servicos'
import { carregarInscricoes } from '@/lib/data/clientesServicos'
import { BotaoAbrirJanela } from '@/components/janela/Janela'
import AtalhosDoCliente from '@/components/AtalhosDoCliente'
import Link from '@/components/LinkRapido'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug } from '@/lib/data/estudios'
import { getSessaoAtual, papeisDaSessao } from '@/lib/data/sessao'
import { podeConvidarParaApp } from '@/lib/data/acessos'
import { ESTADOS_CLIENTE, ALERTAS } from '@/lib/data/constantes'
import { mesesAtivo } from '@/lib/data/clientes'
import { proximoAniversario, idadeEm, fmtDiaMes } from '@/lib/data/aniversarios'
import { fmt, intervaloMes, MESES } from '@/lib/data/presencas'
import ApagarClienteModal from './ApagarClienteModal'
import CartaoAppCliente from './CartaoAppCliente'
import type { Cliente, EstadoPagamento } from '@/lib/supabase/database.types'
import { ArrowLeft, ChevronRight, IdCard, Mail, MapPin, Pencil, Phone } from 'lucide-react'
import { moradaCompleta } from '@/lib/data/fichaCliente'

type AvaliacaoResumo = {
  id: string
  data: string
  peso_kg: number | null
  massa_gorda_pct: number | null
  imc: number | null
  proxima_reavaliacao: string | null
}
type SessaoResumo = {
  id: string
  data: string
  foco: string | null
  nota_proxima: string
  pt: { nome: string } | null
}

export default async function FichaCompletaClientePage({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string; clienteId: string }>
  searchParams: Promise<{ error?: string; app?: string; link?: string; motivo?: string }>
}) {
  const { estudio: slug, clienteId } = await params
  const { error, app: avisoApp, link: linkApp, motivo: motivoApp } = await searchParams
  const agora = new Date()
  const { ano, mes } = { ano: agora.getFullYear(), mes: agora.getMonth() + 1 }
  const { inicio, fimExclusivo } = intervaloMes(ano, mes)

  const supabase = await createClient()

  const [estudio, { data: cliente }, sessao] = await Promise.all([
    getEstudioPorSlug(supabase, slug),
    supabase
      .from('clientes')
      .select('*')
      .eq('id', clienteId)
      .maybeSingle(),
    getSessaoAtual(),
  ])

  if (!estudio || !cliente || cliente.estudio_id !== estudio.id) {
    notFound()
  }
  const c = cliente as Cliente
  const { ehGestao } = papeisDaSessao(sessao)
  // Eliminar clientes é da gestão; as contas dos estúdios só podem tirar
  // uma ficha que não tem histórico nenhum (ex.: um duplicado). Para
  // essas contas pergunta-se à base de dados se é o caso — é ela que
  // volta a confirmar na hora de eliminar.
  const fichaSemHistorico = ehGestao
    ? false
    : await supabase.rpc('historico_da_ficha', { p_cliente: clienteId }).then(({ data, error: e }) => !e && data === null)

  const [
    { data: avaliacoesData, count: totalAvaliacoes },
    { data: sessoesData, count: totalSessoes },
    { data: presencasMes },
    pagamento,
    { count: totalPagamentos },
    { count: totalPresencas },
  ] = await Promise.all([
    supabase
      .from('avaliacoes')
      .select('id, data, peso_kg, massa_gorda_pct, imc, proxima_reavaliacao', { count: 'exact' })
      .eq('cliente_id', clienteId)
      .order('data', { ascending: false })
      .limit(1),
    supabase
      .from('sessoes')
      .select('id, data, foco, nota_proxima, pt:perfis!pt_id(nome)', { count: 'exact' })
      .eq('cliente_id', clienteId)
      .order('data', { ascending: false })
      .limit(3),
    supabase
      .from('presencas')
      .select('estado')
      .eq('cliente_id', clienteId)
      .gte('data', inicio)
      .lt('data', fimExclusivo),
    supabase.from('v_estado_pagamento').select('*').eq('cliente_id', clienteId).maybeSingle(),
    supabase.from('pagamentos_ativos').select('id', { count: 'exact', head: true }).eq('cliente_id', clienteId),
    supabase.from('presencas').select('id', { count: 'exact', head: true }).eq('cliente_id', clienteId),
  ])

  const avaliacao = (avaliacoesData?.[0] ?? null) as AvaliacaoResumo | null
  const sessoes = (sessoesData ?? []) as unknown as SessaoResumo[]
  const presencas = presencasMes ?? []
  const feitos = presencas.filter((p) => p.estado === 'Presente').length
  const faltas = presencas.filter((p) => p.estado.startsWith('Faltou')).length
  const est = ESTADOS_CLIENTE[c.estado] ?? ESTADOS_CLIENTE.Ativo
  // Em que serviços está: PT (pela ficha) e os outros, cada um com o seu estado.
  const [servicos, inscricoes] = await Promise.all([carregarServicos(supabase), carregarInscricoes(supabase, clienteId)])
  const nomeServico = new Map(servicos.map((s) => [s.id, s.nome]))
  const etiquetasServico = [
    ...((c as { cliente_pt?: boolean }).cliente_pt !== false ? [{ nome: nomeServico.get(SERVICO_PT) ?? 'Treino Personalizado', estado: c.estado }] : []),
    ...inscricoes.map((i) => ({ nome: nomeServico.get(i.servicoId) ?? '?', estado: i.estado })),
  ]
  const a = ALERTAS[c.alerta as keyof typeof ALERTAS] ?? ALERTAS.Nenhum
  const meses = mesesAtivo(c.inicio_contrato, c.saiu_em)
  const aniversario = c.nascimento ? proximoAniversario(c.nascimento, agora) : null
  const idade = aniversario && c.nascimento ? idadeEm(c.nascimento, aniversario.data) : null
  const estadoPagamento = pagamento?.data as EstadoPagamento | null | undefined

  return (
    <JanelaClientes slug={slug}>
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Link
        href={`/painel/${slug}/clientes`}
        className="oculto-no-painel inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Clientes
      </Link>
      <AtalhosDoCliente slug={slug} clienteId={clienteId} atual="clientes" />

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-bold tracking-tight text-foreground">{c.nome}</h1>
            <span
              className="rounded-full px-2.5 py-0.5 text-xs font-medium"
              style={{ background: est.bg, color: est.tx }}
            >
              {est.label}
            </span>
            {c.numero_socio && (
              <span className="font-mono text-xs text-muted">Sócio {c.numero_socio}</span>
            )}
          </div>
          {(etiquetasServico.length > 1 || inscricoes.length > 0) && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {etiquetasServico.map((e) => {
                const cor = ESTADOS_CLIENTE[e.estado] ?? ESTADOS_CLIENTE.Ativo
                return (
                  <span key={e.nome} className="inline-flex items-center gap-1 rounded-full border border-border-subtle px-2 py-0.5 text-xs">
                    <span className="font-semibold text-foreground">{e.nome}</span>
                    <span className="rounded-full px-1.5 text-[10px] font-medium" style={{ background: cor.bg, color: cor.tx }}>
                      {cor.label}
                    </span>
                  </span>
                )
              })}
            </div>
          )}
          {c.objetivo && (
            <p className="mt-1 text-sm text-muted">{c.objetivo}</p>
          )}
        </div>
        <div className="barra shrink-0">
          <BotaoAbrirJanela alvo={clienteId} className="barra-item">
            <Pencil className="h-4 w-4" /> Editar ficha
          </BotaoAbrirJanela>
          {(ehGestao || fichaSemHistorico) && (
            <ApagarClienteModal
              slug={slug}
              clienteId={clienteId}
              clienteNome={c.nome}
              contagens={{
                pagamentos: totalPagamentos ?? 0,
                sessoes: totalSessoes ?? 0,
                avaliacoes: totalAvaliacoes ?? 0,
                presencas: totalPresencas ?? 0,
              }}
            />
          )}
        </div>
      </div>

      {error && (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {decodeURIComponent(error)}
        </p>
      )}

      {c.alerta !== 'Nenhum' && (
        <div
          className="mt-4 rounded-lg px-4 py-2.5 text-sm"
          style={{ background: a.bg, color: a.tx }}
        >
          <strong>{a.label}</strong>
          {c.alerta_detalhe && <span> — {c.alerta_detalhe}</span>}
        </div>
      )}

      {/* Dados gerais */}
      <div className="mt-6 grid grid-cols-3 gap-2">
        <div className="rounded-2xl bg-zinc-50 px-4 py-3 dark:bg-white/[.07]">
          <strong className="block text-[22px] leading-tight font-semibold tracking-[-0.01em] text-foreground">
            {meses !== null ? meses : '—'}
          </strong>
          <span className="block text-xs leading-tight text-muted">
            {c.inicio_contrato ? `meses ativo · entrou a ${fmt(c.inicio_contrato)}` : 'meses ativo · sem data de entrada'}
          </span>
        </div>
        <div className="rounded-2xl bg-zinc-50 px-4 py-3 dark:bg-white/[.07]">
          <strong className="block text-[22px] leading-tight font-semibold tracking-[-0.01em] text-foreground">
            {c.frequencia_semanal ?? '—'}
          </strong>
          <span className="block text-xs leading-tight text-muted">{c.frequencia_semanal === 1 ? 'treino' : 'treinos'} por semana</span>
        </div>
        <div className="rounded-2xl bg-zinc-50 px-4 py-3 dark:bg-white/[.07]">
          <strong className="block text-[22px] leading-tight font-semibold tracking-[-0.01em] text-foreground">
            {c.nascimento ? fmtDiaMes(new Date(`${c.nascimento}T00:00:00`)) : '—'}
          </strong>
          <span className="block text-xs leading-tight text-muted">
            {idade !== null ? `faz ${idade} anos` : 'aniversário'}
          </span>
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-1 text-sm text-muted">
        {c.telefone && (
          <p className="flex items-center gap-2">
            <Phone className="h-4 w-4 shrink-0 opacity-70" /> {c.telefone}
          </p>
        )}
        {c.email && (
          <p className="flex items-center gap-2">
            <Mail className="h-4 w-4 shrink-0 opacity-70" /> {c.email}
          </p>
        )}
        {c.nif && (
          <p className="flex items-center gap-2">
            <IdCard className="h-4 w-4 shrink-0 opacity-70" /> NIF {c.nif}
          </p>
        )}
        {moradaCompleta(c) && (
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 opacity-70" /> {moradaCompleta(c)}
          </p>
        )}
        {(c.nacionalidade || c.cartao_cidadao || c.profissao) && (
          <p>
            {[
              c.nacionalidade ? `Nacionalidade: ${c.nacionalidade}` : null,
              c.cartao_cidadao ? `Cartão de cidadão: ${c.cartao_cidadao}` : null,
              c.profissao ? `Profissão: ${c.profissao}` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}
        {c.notas && <p className="mt-1 italic">“{c.notas}”</p>}
      </div>

      {/* Resumo de cada área do cliente: cada cartão abre essa área (os
          mesmos destinos dos separadores de cima, com o essencial à vista). */}
      <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
      {/* Avaliações */}
      <Link
        href={`/painel/${slug}/avaliacoes/${clienteId}`}
        className="block rounded-2xl border border-border-subtle bg-surface p-4 shadow-card transition-shadow hover:shadow-card-hover"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
            Avaliações
            <span className="font-mono text-[11px] font-semibold normal-case tracking-normal">{totalAvaliacoes ?? 0}</span>
          </h2>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
        </div>
        {avaliacao ? (
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-foreground/80">
            <span>{fmt(avaliacao.data)}</span>
            {avaliacao.peso_kg && <span>{avaliacao.peso_kg} kg</span>}
            {avaliacao.massa_gorda_pct && <span>{avaliacao.massa_gorda_pct}% gordura</span>}
            {avaliacao.imc && <span>IMC {avaliacao.imc}</span>}
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted">Ainda não há avaliações.</p>
        )}
        {avaliacao?.proxima_reavaliacao && (
          <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
            Próxima reavaliação: {fmt(avaliacao.proxima_reavaliacao)}
          </p>
        )}
      </Link>

      {/* Planos de treino */}
      <Link
        href={`/painel/${slug}/treinos/${clienteId}`}
        className="block rounded-2xl border border-border-subtle bg-surface p-4 shadow-card transition-shadow hover:shadow-card-hover"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
            Planos de treino
            <span className="font-mono text-[11px] font-semibold normal-case tracking-normal">{totalSessoes ?? 0}</span>
          </h2>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
        </div>
        {sessoes.length === 0 && <p className="mt-2 text-sm text-muted">Sem treinos registados.</p>}
        <div className="mt-2 flex flex-col gap-1.5">
          {sessoes.map((s) => (
            <div key={s.id} className="flex items-center gap-2 text-sm">
              <span className="w-16 shrink-0 text-xs text-muted">{fmt(s.data)}</span>
              <span className="truncate text-foreground/80">{s.foco || 'Treino'}</span>
              <span className="shrink-0 text-xs text-muted">{s.pt?.nome ?? '—'}</span>
            </div>
          ))}
        </div>
      </Link>

      {/* Presenças */}
      <Link
        href={`/painel/${slug}/presencas/${clienteId}`}
        className="block rounded-2xl border border-border-subtle bg-surface p-4 shadow-card transition-shadow hover:shadow-card-hover"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
            Presenças · {MESES[mes - 1]}
          </h2>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
        </div>
        <div className="mt-2 flex gap-4 text-sm">
          <span className="text-green-700 dark:text-green-400">{feitos} feitos</span>
          <span className="text-red-700 dark:text-red-400">{faltas} faltas</span>
        </div>
      </Link>

      {/* Pagamentos */}
      <Link
        href={`/painel/${slug}/pagamentos/${clienteId}`}
        className="block rounded-2xl border border-border-subtle bg-surface p-4 shadow-card transition-shadow hover:shadow-card-hover"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
            Pagamento
          </h2>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
        </div>
        {estadoPagamento ? (
          <p
            className={`mt-2 text-sm ${estadoPagamento.em_dia ? 'text-teal-700 dark:text-teal-400' : 'text-red-700 dark:text-red-400'}`}
          >
            {estadoPagamento.em_dia
              ? `Em dia · válido até ${fmt(estadoPagamento.valido_ate)}`
              : `Por regularizar${estadoPagamento.valido_ate ? ` · venceu em ${fmt(estadoPagamento.valido_ate)}` : ''}`}
          </p>
        ) : (
          <p className="mt-2 text-sm text-muted">Sem pagamentos registados.</p>
        )}
      </Link>
      </div>

      <CartaoAppCliente
        slug={slug}
        clienteId={clienteId}
        podeConvidar={podeConvidarParaApp(sessao.email, slug, ehGestao)}
        podeTirar={podeConvidarParaApp(sessao.email, slug, ehGestao)}
        aviso={{ app: avisoApp, link: linkApp, motivo: motivoApp }}
      />
    </div>
    </JanelaClientes>
  )
}
