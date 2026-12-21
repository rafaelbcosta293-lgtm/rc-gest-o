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
  saudacao,
  variacaoPct,
  DIAS_SEMANA,
  HORA_INICIO,
  type Kpi,
} from '@/lib/data/visaoGeral'
import { desbloquearAdmin } from './actions'
import { corGraficoEstudio } from '@/lib/data/constantes'
import PortaSenha from '@/components/PortaSenha'
import GraficoEvolucao from '@/components/GraficoEvolucao'
import NumeroQueConta from '@/components/NumeroQueConta'
import AnelProgresso from '@/components/AnelProgresso'
import { BarraOpcoes } from '@/components/Barra'
import GraficoReceitaDespesas from './GraficoReceitaDespesas'

// Visão geral da Administração (guia visual do dono, 21 dez 2026): os
// números do estúdio escolhido, comparados com o mesmo pedaço do
// período anterior, e o que pede ação hoje. Por baixo, os dois estúdios
// lado a lado ao longo do ano (o que esta página mostrava antes).

const eur = (v: number) => formatarValor(v, 'eur')
const cartao = 'rounded-2xl border border-border-subtle bg-surface p-4 shadow-card sm:p-5'
const titulo = 'text-[11px] font-semibold uppercase tracking-wider text-muted'

function horaEmLisboa(): number {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', hour: '2-digit', hourCycle: 'h23' }).format(new Date()))
}

function dataPorExtenso(hoje: string): string {
  const d = new Date(`${hoje}T12:00:00Z`)
  const txt = new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(d)
  return txt.charAt(0).toUpperCase() + txt.slice(1)
}

// Mini linha de tendência, com área por baixo, para os cartões de cima.
function Tendencia({ valores, escuro = false }: { valores: number[]; escuro?: boolean }) {
  if (valores.length < 2) return null
  const L = 120
  const A = 34
  const max = Math.max(...valores)
  const min = Math.min(...valores)
  const amp = max - min || 1
  const p = valores.map((v, i) => [(i / (valores.length - 1)) * L, A - 3 - ((v - min) / amp) * (A - 6)])
  const linha = p.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const cor = escuro ? 'rgb(24 24 27 / .75)' : 'var(--brand-strong)'
  return (
    <svg viewBox={`0 0 ${L} ${A}`} preserveAspectRatio="none" className="rc-revela mt-3 block h-9 w-full" aria-hidden>
      <path d={`${linha} L${L} ${A} L0 ${A} Z`} fill={cor} opacity={escuro ? 0.12 : 0.14} />
      <path d={linha} fill="none" stroke={cor} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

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

  // Ocupação: só as horas com alguma coisa (e o domingo só se houver).
  const grelha = visao?.ocupacao ?? []
  const maxOcupacao = Math.max(1, ...grelha.flat())
  // A grelha vem por dia ([dia][hora]); a tabela mostra uma linha por hora.
  const nHoras = grelha[0]?.length ?? 0
  const horasComDados = Array.from({ length: nHoras }, (_, h) => h).filter((h) => grelha.some((dia) => dia[h] > 0))
  const primeiraHora = horasComDados.length ? horasComDados[0] : 0
  const ultimaHora = horasComDados.length ? horasComDados[horasComDados.length - 1] : -1
  const horas = Array.from({ length: ultimaHora - primeiraHora + 1 }, (_, k) => primeiraHora + k).map((h) => ({
    hora: HORA_INICIO + h,
    linha: grelha.map((dia) => dia[h]),
  }))
  const comDomingo = (grelha[6] ?? []).some((v) => v > 0)
  const dias = comDomingo ? DIAS_SEMANA : DIAS_SEMANA.slice(0, 6)

  const funilMax = Math.max(1, visao?.funil[0]?.total ?? 1)
  const pctMensalidades = visao && visao.mensalidades.total > 0 ? Math.round((visao.mensalidades.emDia / visao.mensalidades.total) * 100) : 0
  const paraHoje = visao?.paraHoje.filter((i) => i.total > 0) ?? []

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:py-10">
      <Link href="/painel" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Trocar de conta
      </Link>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <p className="text-sm text-muted">{dataPorExtenso(hoje)}</p>
          <h1 className="mt-0.5 text-3xl font-bold tracking-tight text-foreground">
            {saudacao(horaEmLisboa())}
            {primeiroNome ? `, ${primeiroNome}` : ''}
          </h1>
        </div>
        {estudio && (
          <div className="flex flex-wrap items-center gap-2">
            <BarraOpcoes opcoes={estudios.map((e) => ({ href: ligacao({ estudio: e.slug }), rotulo: e.nome, ativo: e.id === estudio.id }))} />
            <BarraOpcoes opcoes={PERIODOS.map((p) => ({ href: ligacao({ periodo: p.id }), rotulo: p.rotulo, ativo: p.id === periodo }))} />
          </div>
        )}
      </div>

      {error && (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>
      )}

      {visao && estudio && (
        <>
          {/* Os quatro números do período. */}
          <div className="rc-cascata mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <div className="relative overflow-hidden rounded-2xl p-4 text-zinc-900 shadow-card sm:p-5" style={{ background: 'linear-gradient(135deg, #ecd9a3 0%, var(--brand) 55%, #c9a858 100%)' }}>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-900/70">
                <Euro className="h-3.5 w-3.5" strokeWidth={2.25} /> Receita · {visao.intervalo.rotulo}
              </div>
              <p className="mt-2 text-[28px] font-light leading-none tracking-tight tabular-nums sm:text-4xl">
                <NumeroQueConta valor={eur(visao.receita.atual)} />
              </p>
              <Variacao kpi={visao.receita} rotuloAnterior={visao.intervalo.rotuloAnterior} escuro />
              <Tendencia valores={visao.receita.serie} escuro />
            </div>

            <div className={cartao}>
              <div className={`flex items-center gap-1.5 ${titulo}`}>
                <Users className="h-3.5 w-3.5" strokeWidth={2.25} /> Clientes ativos
              </div>
              <p className="mt-2 text-[28px] font-light leading-none tracking-tight text-foreground tabular-nums sm:text-4xl">
                <NumeroQueConta valor={String(visao.clientesAtivos.atual)} />
              </p>
              <Variacao kpi={visao.clientesAtivos} rotuloAnterior={`início de ${visao.intervalo.rotulo}`} emNumero />
              <Tendencia valores={visao.clientesAtivos.serie} />
            </div>

            <div className={cartao}>
              <div className={`flex items-center gap-1.5 ${titulo}`}>
                <Target className="h-3.5 w-3.5" strokeWidth={2.25} /> Leads · {visao.intervalo.rotulo}
              </div>
              <p className="mt-2 text-[28px] font-light leading-none tracking-tight text-foreground tabular-nums sm:text-4xl">
                <NumeroQueConta valor={String(visao.leads.atual)} />
              </p>
              <Variacao kpi={visao.leads} rotuloAnterior={visao.intervalo.rotuloAnterior} />
              <Tendencia valores={visao.leads.serie} />
            </div>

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

          {/* Receita e despesas + o que pede ação hoje. */}
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className={`${cartao} lg:col-span-8`}>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className={titulo}>Receita e despesas · 12 meses</h2>
                <Link href={`/painel/admin/financeiro?estudio=${estudio.slug}`} className="text-xs font-semibold text-accent">
                  Financeiro
                </Link>
              </div>
              <div className="mt-3">
                <GraficoReceitaDespesas meses={visao.meses} receita={visao.receitaMensal} despesa={visao.despesaMensal} />
              </div>
            </div>

            <div className={`${cartao} lg:col-span-4`}>
              <h2 className={titulo}>Para hoje · {estudio.nome}</h2>
              {paraHoje.length === 0 ? (
                <p className="mt-4 text-sm text-muted">Nada pendente.</p>
              ) : (
                <ul className="rc-cascata mt-2 divide-y divide-border-subtle">
                  {paraHoje.map((item) => (
                    <li key={item.id}>
                      <Link href={item.href} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-zinc-900/[.03]">
                        <span
                          className={`grid h-7 min-w-7 place-items-center rounded-full px-1.5 text-xs font-bold tabular-nums ${
                            item.urgente ? 'bg-red-600 text-white' : 'bg-zinc-900/[.06] text-foreground'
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
          </div>

          {/* Funil, ocupação e mensalidades. */}
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12">
            <div className={`${cartao} lg:col-span-4`}>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className={titulo}>Funil das leads · 90 dias</h2>
                <Link href={`/painel/${estudio.slug}/leads`} className="text-xs font-semibold text-accent">
                  Leads
                </Link>
              </div>
              <ul className="mt-4 space-y-3">
                {visao.funil.map((etapa, i) => (
                  <li key={etapa.rotulo}>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="text-foreground">{etapa.rotulo}</span>
                      <span className="font-semibold tabular-nums text-foreground">{etapa.total}</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-zinc-900/[.06]">
                      <div
                        className="rc-cresce-x h-full rounded-full"
                        style={{
                          width: `${Math.max(etapa.total > 0 ? 3 : 0, (etapa.total / funilMax) * 100)}%`,
                          background: i === visao.funil.length - 1 ? 'var(--brand-strong)' : 'var(--brand)',
                          opacity: 1 - i * 0.12,
                          ['--i' as string]: i,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex gap-6 border-t border-border-subtle pt-3 text-xs text-muted">
                <span>
                  Conversão{' '}
                  <strong className="text-sm font-semibold text-foreground">
                    {visao.conversao === null ? '—' : `${Math.round(visao.conversao * 100)} %`}
                  </strong>
                </span>
                <span>
                  1.º contacto{' '}
                  <strong className="text-sm font-semibold text-foreground">
                    {visao.horasPrimeiroContacto === null ? '—' : visao.horasPrimeiroContacto < 48 ? `${Math.round(visao.horasPrimeiroContacto)} h` : `${Math.round(visao.horasPrimeiroContacto / 24)} dias`}
                  </strong>
                </span>
              </div>
            </div>

            <div className={`${cartao} lg:col-span-5`}>
              <h2 className={titulo}>Ocupação por hora · 4 semanas</h2>
              {horas.length === 0 ? (
                <p className="mt-4 text-sm text-muted">Sem marcações nas últimas 4 semanas.</p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full border-separate" style={{ borderSpacing: 2 }}>
                    <thead>
                      <tr>
                        <th className="w-9" />
                        {dias.map((d) => (
                          <th key={d} className="pb-1 text-center text-[11px] font-medium text-muted">
                            {d}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {horas.map(({ hora, linha }, r) => (
                        <tr key={hora}>
                          <td className="pr-1 text-right text-[11px] tabular-nums text-muted">{hora}h</td>
                          {dias.map((d, c) => {
                            const v = linha[c]
                            const f = v / maxOcupacao
                            return (
                              <td key={d} className="p-0">
                                <div
                                  title={`${d} às ${hora}h: ${v} ${v === 1 ? 'marcação' : 'marcações'} em 4 semanas`}
                                  className="rc-surge h-3.5 rounded-[4px]"
                                  style={{
                                    background: v === 0 ? 'rgb(24 24 27 / .05)' : `color-mix(in srgb, var(--brand-strong) ${Math.round(18 + f * 82)}%, transparent)`,
                                    ['--i' as string]: Math.round((r + c) / 2),
                                  }}
                                />
                              </td>
                            )
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="mt-2 flex items-center justify-end gap-1.5 text-[11px] text-muted">
                    menos
                    {[0.2, 0.45, 0.7, 1].map((f) => (
                      <span key={f} className="h-2.5 w-2.5 rounded-[3px]" style={{ background: `color-mix(in srgb, var(--brand-strong) ${Math.round(18 + f * 82)}%, transparent)` }} />
                    ))}
                    mais
                  </div>
                </div>
              )}
            </div>

            <div className={`${cartao} md:col-span-2 lg:col-span-3`}>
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
