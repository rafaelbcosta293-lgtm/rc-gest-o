import Link from '@/components/LinkRapido'
import { ArrowLeft, UserPlus, Euro, Dumbbell, ChevronRight, ArrowUpRight, ArrowDownRight, Users, Target, AlertCircle } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getEstudios } from '@/lib/data/estudios'
import { getEvolucaoMensal } from '@/lib/data/evolucaoMensal'
import { areaBloqueada } from '@/lib/data/gate'
import { getSessaoAtual } from '@/lib/data/sessao'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { formatarValor } from '@/lib/data/analiseFinanceira'
import {
  carregarVisaoGeral,
  lerPeriodo,
  PERIODOS,
  variacaoPct,
  type Kpi,
} from '@/lib/data/visaoGeral'
import { desbloquearAdmin } from './actions'
import { corGraficoEstudio } from '@/lib/data/constantes'
import PortaSenha from '@/components/PortaSenha'
import GraficoEvolucao from '@/components/GraficoEvolucao'
import NumeroQueConta from '@/components/NumeroQueConta'
import CabecalhoDoDia from '@/components/CabecalhoDoDia'
import AnelProgresso from '@/components/AnelProgresso'
import { BarraOpcoes } from '@/components/Barra'
import Tendencia from '@/components/painel/Tendencia'

// Visão geral da Administração (guia visual do dono, 21 dez 2026): os
// números do estúdio escolhido, comparados com o mesmo pedaço do
// período anterior, e o que pede ação hoje. Por baixo, os dois estúdios
// lado a lado ao longo do ano (o que esta página mostrava antes).

const eur = (v: number) => formatarValor(v, 'eur')
const cartao = 'rounded-2xl border border-border-subtle bg-surface p-4 shadow-card sm:p-5'
const titulo = 'text-[11px] font-semibold uppercase tracking-wider text-muted'

function Variacao({ kpi, rotuloAnterior, escuro = false, emNumero = false }: { kpi: Kpi; rotuloAnterior: string; escuro?: boolean; emNumero?: boolean }) {
  if (kpi.anterior === null) return <p className={`mt-1 text-xs ${escuro ? 'text-zinc-800/70' : 'text-muted'}`}>sem histórico para comparar</p>
  const dif = kpi.atual - kpi.anterior
  const pct = variacaoPct(kpi.atual, kpi.anterior)
  const texto = emNumero ? `${dif > 0 ? '+' : dif < 0 ? '−' : ''}${Math.abs(dif)}` : pct === null ? null : `${pct > 0 ? '+' : pct < 0 ? '−' : ''}${Math.abs(pct)} %`
  if (texto === null) return <p className={`mt-1 text-xs ${escuro ? 'text-zinc-800/70' : 'text-muted'}`}>{rotuloAnterior}: 0</p>
  const Icone = dif >= 0 ? ArrowUpRight : ArrowDownRight
  const corSubida = escuro ? 'text-zinc-900' : 'text-accent'
  return (
    <p className={`mt-1 flex flex-wrap items-center gap-x-1 text-xs ${escuro ? 'text-zinc-800/80' : 'text-muted'}`}>
      <span className={`inline-flex items-center font-semibold ${dif >= 0 ? corSubida : escuro ? 'text-zinc-800/80' : 'text-muted'}`}>
        <Icone className="h-3.5 w-3.5" strokeWidth={2.5} />
        {texto}
      </span>
      vs {rotuloAnterior}
    </p>
  )
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; erroSenha?: string; estudio?: string; periodo?: string }>
}) {
  const sp = await searchParams
  const { error, erroSenha } = sp

  const supabase = await createClient()

  if (await areaBloqueada(supabase, 'admin')) {
    return <PortaSenha titulo="Administração" destino="/painel/admin" action={desbloquearAdmin} erro={erroSenha} />
  }

  const estudios = await getEstudios(supabase)
  const estudio = estudios.find((e) => e.slug === sp.estudio) ?? estudios[0]
  const periodo = lerPeriodo(sp.periodo)
  const hoje = hojeEmLisboa()
  const ano = Number(hoje.slice(0, 4))

  const [sessao, evolucao, visao] = await Promise.all([
    getSessaoAtual(),
    getEvolucaoMensal(supabase, estudios, ano),
    estudio ? carregarVisaoGeral(supabase, estudio, periodo, hoje) : null,
  ])

  function series(serieEstudio: typeof evolucao.novosSocios) {
    return serieEstudio.map((s) => ({
      nome: s.nome,
      cor: corGraficoEstudio(s.slug),
      pontos: s.pontos.map((p) => p.valor),
    }))
  }

  const primeiroNome = sessao.perfil?.nome?.trim().split(/\s+/)[0]
  const ligacao = (q: { estudio?: string; periodo?: string }) => {
    const e = q.estudio ?? estudio?.slug
    const p = q.periodo ?? periodo
    return `/painel/admin?estudio=${e}${p !== 'mes' ? `&periodo=${p}` : ''}`
  }

  const pctMensalidades = visao && visao.mensalidades.total > 0 ? Math.round((visao.mensalidades.emDia / visao.mensalidades.total) * 100) : 0
  // Os pagamentos em atraso já têm o seu cartão em cima.
  const paraHoje = visao?.paraHoje.filter((i) => i.total > 0 && i.id !== 'pagamentos') ?? []
  // Cada número abre o tema dele na Análise, onde estão os gráficos.
  const naAnalise = (ver: string) =>
    estudio ? `/painel/admin/analise?estudio=${estudio.slug}${periodo !== 'mes' ? `&periodo=${periodo}` : ''}&ver=${ver}` : '/painel/admin/analise'

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10">
      <Link href="/painel" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Trocar de conta
      </Link>

      <div className="mt-3">
        <CabecalhoDoDia hoje={hoje} nome={primeiroNome}>
          {estudio && (
            <>
              <BarraOpcoes opcoes={estudios.map((e) => ({ href: ligacao({ estudio: e.slug }), rotulo: e.nome, ativo: e.id === estudio.id }))} />
              <BarraOpcoes opcoes={PERIODOS.map((p) => ({ href: ligacao({ periodo: p.id }), rotulo: p.rotulo, ativo: p.id === periodo }))} />
            </>
          )}
        </CabecalhoDoDia>
      </div>

      {error && (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>
      )}

      {visao && estudio && (
        <>
          {/* Os quatro números do período. */}
          <div className="rc-cascata mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Link href={naAnalise('financeiro')} className="cartao-ligacao relative block overflow-hidden rounded-2xl p-4 text-zinc-900 shadow-card sm:p-5" style={{ background: 'linear-gradient(135deg, #ecd9a3 0%, var(--brand) 55%, #c9a858 100%)' }}>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-900/70">
                <Euro className="h-3.5 w-3.5" strokeWidth={2.25} /> Receita · {visao.intervalo.rotulo}
              </div>
              <p className="mt-2 text-[28px] font-light leading-none tracking-tight tabular-nums sm:text-4xl">
                <NumeroQueConta valor={eur(visao.receita.atual)} />
              </p>
              <Variacao kpi={visao.receita} rotuloAnterior={visao.intervalo.rotuloAnterior} escuro />
              <Tendencia valores={visao.receita.serie} escuro />
            </Link>

            <Link href={naAnalise('clientes')} className={`${cartao} cartao-ligacao block`}>
              <div className={`flex items-center gap-1.5 ${titulo}`}>
                <Users className="h-3.5 w-3.5" strokeWidth={2.25} /> Clientes ativos
              </div>
              <p className="mt-2 text-[28px] font-light leading-none tracking-tight text-foreground tabular-nums sm:text-4xl">
                <NumeroQueConta valor={String(visao.clientesAtivos.atual)} />
              </p>
              <Variacao kpi={visao.clientesAtivos} rotuloAnterior={`início de ${visao.intervalo.rotulo}`} emNumero />
              <Tendencia valores={visao.clientesAtivos.serie} />
            </Link>

            <Link href={naAnalise('comercial')} className={`${cartao} cartao-ligacao block`}>
              <div className={`flex items-center gap-1.5 ${titulo}`}>
                <Target className="h-3.5 w-3.5" strokeWidth={2.25} /> Leads · {visao.intervalo.rotulo}
              </div>
              <p className="mt-2 text-[28px] font-light leading-none tracking-tight text-foreground tabular-nums sm:text-4xl">
                <NumeroQueConta valor={String(visao.leads.atual)} />
              </p>
              <Variacao kpi={visao.leads} rotuloAnterior={visao.intervalo.rotuloAnterior} />
              <Tendencia valores={visao.leads.serie} />
            </Link>

            <Link href={`/painel/${estudio.slug}/pagamentos`} className={`${cartao} cartao-ligacao block`}>
              <div className={`flex items-center gap-1.5 ${titulo}`}>
                <AlertCircle className="h-3.5 w-3.5" strokeWidth={2.25} /> Pagamentos em atraso
              </div>
              <p className={`mt-2 text-[28px] font-light leading-none tracking-tight tabular-nums sm:text-4xl ${visao.emAtraso > 0 ? 'text-red-600' : 'text-foreground'}`}>
                <NumeroQueConta valor={String(visao.emAtraso)} />
              </p>
              <p className="mt-1 text-xs text-muted">{visao.emAtraso > 0 ? 'clientes por regularizar' : 'tudo em dia'}</p>
              <p className="mt-3 inline-flex items-center gap-0.5 text-xs font-semibold text-accent">
                Ver lista <ChevronRight className="h-3.5 w-3.5" />
              </p>
            </Link>
          </div>

          {/* O que pede ação hoje + mensalidades em dia. Os gráficos
              (receita e despesas, funil, ocupação) ficam só na Análise. */}
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Cartão escuro: o que pede ação salta à vista no meio dos
                cartões claros (como a lista de tarefas dos exemplos que o
                Rafael mostrou a 25/12/2026). "dark" troca as cores de dentro. */}
            <div className="dark rounded-2xl border border-border-subtle bg-[#1c1c1e] p-4 text-foreground sm:p-5 lg:col-span-8">
              <h2 className={titulo}>Para hoje · {estudio.nome}</h2>
              {paraHoje.length === 0 ? (
                <p className="mt-4 text-sm text-muted">Nada pendente.</p>
              ) : (
                <ul className="rc-cascata mt-2 divide-y divide-border-subtle">
                  {paraHoje.map((item) => (
                    <li key={item.id}>
                      <Link href={item.href} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-foreground/[.06]">
                        <span
                          className={`grid h-7 min-w-7 place-items-center rounded-full px-1.5 text-xs font-bold tabular-nums ${
                            item.urgente ? 'bg-red-600 text-white' : 'border border-brand/70 text-brand'
                          }`}
                        >
                          {item.total}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-sm text-foreground">{item.rotulo}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className={`${cartao} lg:col-span-4`}>
              <h2 className={titulo}>Mensalidades em dia</h2>
              <div className="mt-4 flex items-center gap-4 lg:flex-col lg:items-start xl:flex-row xl:items-center">
                <AnelProgresso percent={pctMensalidades} size={104} strokeWidth={10} color="var(--brand-strong)" trackColor="rgb(24 24 27 / .07)">
                  <span className="text-2xl font-light tabular-nums text-foreground">
                    <NumeroQueConta valor={`${pctMensalidades}`} />
                    <span className="text-sm text-muted">%</span>
                  </span>
                </AnelProgresso>
                <div className="text-sm text-muted">
                  <p>
                    <strong className="font-semibold text-foreground tabular-nums">{visao.mensalidades.emDia}</strong> de{' '}
                    <span className="tabular-nums">{visao.mensalidades.total}</span> clientes
                  </p>
                  <Link href={`/painel/${estudio.slug}/pagamentos`} className="mt-1 inline-flex items-center gap-0.5 text-xs font-semibold text-accent">
                    Pagamentos <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      <h2 className={`mt-10 ${titulo}`}>Os dois estúdios lado a lado · {ano}</h2>
      <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className={cartao}>
          <div className="flex items-center justify-between gap-2">
            <div className={`flex items-center gap-2 ${titulo}`}>
              <UserPlus className="h-3.5 w-3.5" strokeWidth={2.25} />
              Novos sócios
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums text-muted">
              {evolucao.ativosAgora.reduce((soma, e) => soma + e.total, 0)} ativos agora
            </span>
          </div>
          <div className="mt-3">
            <GraficoEvolucao meses={evolucao.meses} series={series(evolucao.novosSocios)} unidade="numero" />
          </div>
        </div>

        <div className={cartao}>
          <div className={`flex items-center gap-2 ${titulo}`}>
            <Euro className="h-3.5 w-3.5" strokeWidth={2.25} />
            Faturação
          </div>
          <div className="mt-3">
            <GraficoEvolucao meses={evolucao.meses} series={series(evolucao.faturacao)} unidade="euro" />
          </div>
        </div>

        <div className={cartao}>
          <div className={`flex items-center gap-2 ${titulo}`}>
            <Dumbbell className="h-3.5 w-3.5" strokeWidth={2.25} />
            Treinos realizados
          </div>
          <div className="mt-3">
            <GraficoEvolucao meses={evolucao.meses} series={series(evolucao.treinosRealizados)} unidade="numero" />
          </div>
        </div>
      </div>
    </div>
  )
}
