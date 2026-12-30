import Link from '@/components/LinkRapido'
import { ArrowLeft, UserPlus, Euro, Dumbbell, ChevronRight, Users, Target, AlertCircle } from 'lucide-react'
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
} from '@/lib/data/visaoGeral'
import { desbloquearAdmin } from './actions'
import { corGraficoEstudio } from '@/lib/data/constantes'
import PortaSenha from '@/components/PortaSenha'
import GraficoMeses from './GraficoMeses'
import CartaoNumero from '@/components/painel/CartaoNumero'
import NumeroQueConta from '@/components/NumeroQueConta'
import CabecalhoDoDia from '@/components/CabecalhoDoDia'
import AnelProgresso from '@/components/AnelProgresso'
import { BarraOpcoes } from '@/components/Barra'
import { carregarAcompanhamentoLeads, carregarResumoDoDia } from '@/lib/data/resumoDoDia'
import ResumoDaManha from './ResumoDaManha'

// Visão geral da Administração (guia visual do dono, 21 dez 2026): os
// números do estúdio escolhido, comparados com o mesmo pedaço do
// período anterior, e o que pede ação hoje. Por baixo, os dois estúdios
// lado a lado ao longo do ano (o que esta página mostrava antes).

const eur = (v: number) => formatarValor(v, 'eur')
const cartao = 'rounded-2xl border border-border-subtle bg-surface p-3.5 shadow-card sm:p-4'
const titulo = 'rotulo-seccao'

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

  const [sessao, evolucao, visao, resumoDoDia, acompanhamentoLeads] = await Promise.all([
    getSessaoAtual(),
    getEvolucaoMensal(supabase, estudios, ano),
    estudio ? carregarVisaoGeral(supabase, estudio, periodo, hoje) : null,
    carregarResumoDoDia(supabase, estudios, hoje),
    carregarAcompanhamentoLeads(supabase, estudios, hoje),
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
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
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
        <p role="alert" className="aviso aviso-erro mt-4">{error}</p>
      )}

      {/* O resumo da manhã e o trabalho das leads, dos dois estúdios. */}
      <ResumoDaManha hoje={hoje} resumo={resumoDoDia} leads={acompanhamentoLeads} />

      {visao && estudio && (
        <>
          {/* Os quatro números do período (cartões baixos, a peça comum). */}
          <div className="rc-cascata mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Link href={naAnalise('financeiro')} className="cartao-ligacao block rounded-2xl">
              <CartaoNumero
                destaque
                icone={Euro}
                rotulo={`Receita · ${visao.intervalo.rotulo}`}
                valor={eur(visao.receita.atual)}
                atual={visao.receita.atual}
                anterior={visao.receita.anterior}
                rotuloAnterior={visao.intervalo.rotuloAnterior}
                serie={visao.receita.serie}
              />
            </Link>

            <Link href={naAnalise('clientes')} className="cartao-ligacao block rounded-2xl">
              <CartaoNumero
                icone={Users}
                rotulo="Clientes ativos"
                valor={String(visao.clientesAtivos.atual)}
                atual={visao.clientesAtivos.atual}
                anterior={visao.clientesAtivos.anterior}
                emNumero
                rotuloAnterior={`início de ${visao.intervalo.rotulo}`}
                serie={visao.clientesAtivos.serie}
              />
            </Link>

            <Link href={naAnalise('comercial')} className="cartao-ligacao block rounded-2xl">
              <CartaoNumero
                icone={Target}
                rotulo={`Leads · ${visao.intervalo.rotulo}`}
                valor={String(visao.leads.atual)}
                atual={visao.leads.atual}
                anterior={visao.leads.anterior}
                rotuloAnterior={visao.intervalo.rotuloAnterior}
                serie={visao.leads.serie}
              />
            </Link>

            {/* O atraso não grita: o número fica na cor do texto e o
                estado vai numa etiqueta (rubi se há, salva se não há). */}
            <Link href={`/painel/${estudio.slug}/pagamentos`} className={`${cartao} cartao-ligacao block`}>
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
                <AlertCircle className="h-3.5 w-3.5" strokeWidth={2.25} /> Pagamentos em atraso
              </div>
              <p className="mt-1.5 text-[26px] font-medium leading-none tracking-[-0.025em] text-foreground tabular-nums sm:text-[30px]">
                <NumeroQueConta valor={String(visao.emAtraso)} />
              </p>
              <p className="mt-2">
                {visao.emAtraso > 0 ? (
                  <span className="pilula pilula-erro">
                    <span className="h-1.5 w-1.5 rounded-full bg-erro-cheio" aria-hidden /> clientes por regularizar
                  </span>
                ) : (
                  <span className="pilula pilula-sucesso">tudo em dia</span>
                )}
              </p>
            </Link>
          </div>

          {/* O que pede ação hoje + mensalidades em dia. Os gráficos
              (receita e despesas, funil, ocupação) ficam só na Análise. */}
          <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
            {/* Cartão escuro: o que pede ação salta à vista no meio dos
                cartões claros (como a lista de tarefas dos exemplos que o
                Rafael mostrou a 25/12/2026). "dark" troca as cores de dentro;
                no Gala a borda dourada separa-o do fundo, também escuro. */}
            <div className="dark rounded-2xl border border-realce-borda bg-surface p-3.5 text-foreground shadow-card sm:p-4 lg:col-span-8">
              <h2 className={titulo}>Para hoje · {estudio.nome}</h2>
              {paraHoje.length === 0 ? (
                <p className="mt-3 text-sm text-muted">Nada pendente.</p>
              ) : (
                <ul className="rc-cascata mt-1.5 divide-y divide-border-subtle">
                  {paraHoje.map((item) => (
                    <li key={item.id}>
                      <Link href={item.href} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-foreground/[.06]">
                        <span
                          className={`grid h-7 min-w-7 place-items-center rounded-full px-1.5 text-xs font-semibold tabular-nums ${
                            item.urgente ? 'bg-red-600 text-white' : 'bg-foreground/10 text-foreground'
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
              <div className="mt-3 flex items-center gap-4 lg:flex-col lg:items-start xl:flex-row xl:items-center">
                <AnelProgresso percent={pctMensalidades} size={88} strokeWidth={8} color="var(--serie-1)" trackColor="var(--calha)">
                  <span className="text-xl font-medium tabular-nums text-foreground">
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

      <h2 className={`mt-8 ${titulo}`}>Os dois estúdios lado a lado · {ano}</h2>
      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        <div className={cartao}>
          <div className="flex items-center justify-between gap-2">
            <div className={`flex items-center gap-2 ${titulo}`}>
              <UserPlus className="h-3.5 w-3.5" strokeWidth={2.25} />
              Novos sócios
            </div>
            <span className="text-xs font-semibold tabular-nums text-muted">
              {evolucao.ativosAgora.reduce((soma, e) => soma + e.total, 0)} ativos agora
            </span>
          </div>
          <div className="mt-3">
            <GraficoMeses meses={evolucao.meses} series={series(evolucao.novosSocios)} unidade="numero" />
          </div>
        </div>

        <div className={cartao}>
          <div className={`flex items-center gap-2 ${titulo}`}>
            <Euro className="h-3.5 w-3.5" strokeWidth={2.25} />
            Faturação
          </div>
          <div className="mt-3">
            <GraficoMeses meses={evolucao.meses} series={series(evolucao.faturacao)} unidade="euro" />
          </div>
        </div>

        <div className={cartao}>
          <div className={`flex items-center gap-2 ${titulo}`}>
            <Dumbbell className="h-3.5 w-3.5" strokeWidth={2.25} />
            Treinos realizados
          </div>
          <div className="mt-3">
            <GraficoMeses meses={evolucao.meses} series={series(evolucao.treinosRealizados)} unidade="numero" />
          </div>
        </div>
      </div>
    </div>
  )
}
