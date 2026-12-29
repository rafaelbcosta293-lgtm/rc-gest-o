import Link from '@/components/LinkRapido'
import { AlertCircle, ArrowLeft, ChevronRight, Dumbbell, Euro, Percent, Receipt, Target, TrendingUp, UserMinus, UserPlus, Users, Wallet } from 'lucide-react'
import type { ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { getEstudios, filtrarPorEstudio } from '@/lib/data/estudios'
import { areaBloqueada } from '@/lib/data/gate'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { corGraficoEstudio } from '@/lib/data/constantes'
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
  mesesDoGrafico,
  tituloDoPeriodo,
  type Periodo,
  type Vista,
} from '@/lib/data/analise'
import { Barra, BarraOpcoes, BarraPeriodo, BarraSeparador } from '@/components/Barra'
import PortaSenha from '@/components/PortaSenha'
import RelatorioComercial from '@/components/RelatorioComercial'
import ImprimirButton from '@/components/ImprimirButton'
import NumeroQueConta from '@/components/NumeroQueConta'
import AnelProgresso from '@/components/AnelProgresso'
import GraficoMeses from '../GraficoMeses'
import { COR, ESTADO, SEQ } from '@/lib/data/coresGrafico'
import CartaoNumero from '@/components/painel/CartaoNumero'
import MapaOcupacao from '@/components/painel/MapaOcupacao'
import { funilCurto, grelhaOcupacao, somarDiasISO } from '@/lib/data/visaoGeral'
import type { HistoricoEtapaLinha } from '@/lib/data/funil'
import GraficoReceitaDespesas from '../GraficoReceitaDespesas'
import { desbloquearAdmin } from '../actions'

export const metadata = { title: 'Análise' }

const ROTA = '/painel/admin/analise'

type SP = Record<string, string | undefined>
type Tema = 'financeiro' | 'clientes' | 'comercial' | 'treinos'
// Cada tema pode ter o seu período (parâmetros fp/fd, cp/cd, lp/ld, tp/td).
const PREFIXO: Record<Tema, string> = { financeiro: 'f', clientes: 'c', comercial: 'l', treinos: 't' }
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
    // Mudar o período em cima põe todos os temas na mesma data.
    if (!('periodo' in o) && !('dia' in o)) for (const k of Object.values(PREFIXO)) for (const x of ['p', 'd']) if (sp[k + x]) p.set(k + x, sp[k + x]!)
    const qs = p.toString()
    return qs ? `${ROTA}?${qs}` : ROTA
  }

  // Período de um tema: o seu, se tiver, ou o de cima.
  const periodoDe = (t: Tema) => {
    const k = PREFIXO[t]
    const per = sp[k + 'p'] ? lerPeriodo(sp[k + 'p']) : periodo
    const di = sp[k + 'd'] ? lerDia(sp[k + 'd'], hoje) : dia
    return { periodo: per, dia: di, proprio: per !== periodo || di !== dia }
  }
  const linkTema = (t: Tema, per: Periodo, di: string | undefined) => {
    const p = new URLSearchParams(link({}).split('?')[1] ?? '')
    const k = PREFIXO[t]
    p.delete(k + 'p')
    p.delete(k + 'd')
    const d2 = di ?? hoje
    if (per !== periodo || d2 !== dia) {
      p.set(k + 'p', per)
      p.set(k + 'd', d2)
    }
    const qs = p.toString()
    return qs ? `${ROTA}?${qs}` : ROTA
  }

  const ver = (s: Vista) => vista === 'tudo' || vista === s
  const seguinte = deslocarDia(periodo, dia, 1)
  const series = (porEstudio: number[][]) => estudios.map((e, i) => ({ nome: e.nome, cor: corGraficoEstudio(e.slug), pontos: porEstudio[i] }))
  // O primeiro cartão da primeira secção visível é o dourado.
  const primeira = (['financeiro', 'clientes', 'comercial', 'treinos'] as Vista[]).find(ver)
  const dividir = (v: number[], fmt: (n: number) => string) => (estudios.length > 1 ? estudios.map((e, i) => ({ slug: e.slug, nome: e.nome, texto: fmt(v[i]) })) : undefined)
  const num = (n: number) => n.toLocaleString('pt-PT')

  // Os dados e as contas de um período (carregados uma vez por período diferente).
  const construir = async (periodo: Periodo, dia: string) => {
    const meses = mesesDoGrafico(periodo, dia, hoje)
    const atual = intervaloDoPeriodo(periodo, dia)
    const anterior = intervaloAnterior(periodo, dia, hoje)
    const d = await carregarDados(supabase, estudios, hoje, atual, anterior, meses)
    const mesesNum = meses.map((m) => Number(m.slice(5, 7)))
    const totalMes = (porEstudio: number[][]) => meses.map((_, k) => porEstudio.reduce((s, linha) => s + linha[k], 0))


    const ativos = soma(d.agora.ativos)
    const lucro = d.periodo.receita.map((r, i) => r - d.periodo.despesas[i])
    const lucroAntes = d.antes.receita.map((r, i) => r - d.antes.despesas[i])
    const semDespesas = estudios.filter((_, i) => d.periodo.despesas[i] === 0 && d.periodo.receita[i] > 0).map((e) => e.nome)
    const presentes = soma(d.periodo.treinos)
    const faltas = soma(d.periodo.faltas)
    const assiduidade = presentes + faltas > 0 ? Math.round((presentes / (presentes + faltas)) * 100) : null
    const assiduidadeAntes = soma(d.antes.treinos) + soma(d.antes.faltas) > 0 ? Math.round((soma(d.antes.treinos) / (soma(d.antes.treinos) + soma(d.antes.faltas))) * 100) : null
    const emCurso = ativos + soma(d.agora.pendentes) + soma(d.agora.suspensos)
    const funilMax = Math.max(1, d.funil[0]?.total ?? 1)
    const conversao = d.funil[0]?.total ? Math.round((d.funil[d.funil.length - 1].total / d.funil[0].total) * 100) : null
    const nomePeriodo = tituloDoPeriodo(periodo, dia)
    return { periodo, dia, atual, meses, d, mesesNum, totalMes, ativos, lucro, lucroAntes, semDespesas, presentes, faltas, assiduidade, assiduidadeAntes, emCurso, funilMax, conversao, nomePeriodo }
  }
  const temas: Tema[] = ['financeiro', 'clientes', 'comercial', 'treinos']
  const chaves = [...new Set(temas.filter(ver).map((t) => `${periodoDe(t).periodo}|${periodoDe(t).dia}`))]
  const carregados = new Map(await Promise.all(chaves.map(async (k) => [k, await construir(k.split('|')[0] as Periodo, k.split('|')[1])] as const)))
  const ctx = (t: Tema) => carregados.get(`${periodoDe(t).periodo}|${periodoDe(t).dia}`)!
  const relatorio = vista === 'comercial' ? await carregarDadosRelatorioComercial(supabase, estudios.map((e) => e.id), `${periodoDe('comercial').dia.slice(0, 4)}-01-01`) : null
  const controlos = (t: Tema) => {
    const { periodo: per, dia: di, proprio } = periodoDe(t)
    const seg = deslocarDia(per, di, 1)
    return (
      <Barra rotulo={`Período de ${t}`} className="w-fit max-w-full print:hidden">
        <BarraOpcoes segmentado opcoes={(['dia', 'mes', 'ano'] as Periodo[]).map((p) => ({ href: linkTema(t, p, di), rotulo: p === 'dia' ? 'Dia' : p === 'mes' ? 'Mês' : 'Ano', ativo: per === p }))} />
        <BarraSeparador className="sempre max-sm:hidden" />
        <BarraPeriodo
          anterior={linkTema(t, per, deslocarDia(per, di, -1))}
          seguinte={intervaloDoPeriodo(per, seg).inicio <= hoje ? linkTema(t, per, seg > hoje ? hoje : seg) : null}
          titulo={tituloDoPeriodo(per, di)}
          largura="13ch"
          hoje={proprio ? linkTema(t, periodo, dia) : undefined}
          rotuloHoje="Igual ao topo"
          noPeriodoDeHoje={!proprio}
        />
      </Barra>
    )
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 print:py-0">
      <div className="flex items-center justify-between print:hidden">
        <Link href="/painel/admin" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Resumo
        </Link>
        <ImprimirButton />
      </div>

      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.022em] text-foreground sm:text-[28px]">Análise</h1>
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
      </div>
      <Barra rotulo="O que ver" className="mt-3 w-fit max-w-full print:hidden">
        <BarraOpcoes segmentado opcoes={VISTAS.map((v) => ({ href: link({ ver: v.chave }), rotulo: v.rotulo, ativo: vista === v.chave }))} />
      </Barra>

      {ver('financeiro') &&
        (() => {
          const { meses, d, totalMes, lucro, lucroAntes, semDespesas, nomePeriodo } = ctx('financeiro')
          return (
        <Seccao titulo="Financeiro" periodo={nomePeriodo} controlos={controlos('financeiro')}>
          <Fila>
            <CartaoNumero destaque={primeira === 'financeiro'} icone={Euro} rotulo="Faturação" valor={euros(soma(d.periodo.receita))} atual={soma(d.periodo.receita)} anterior={soma(d.antes.receita)} serie={totalMes(d.mensal.receita)} porEstudio={dividir(d.periodo.receita, euros)} />
            <CartaoNumero
              icone={Receipt}
              rotulo="Despesas"
              valor={euros(soma(d.periodo.despesas))}
              atual={soma(d.periodo.despesas)}
              anterior={soma(d.antes.despesas)}
              descerEBom
              serie={totalMes(d.mensal.despesas)}
              porEstudio={dividir(d.periodo.despesas, euros)}
              nota={semDespesas.length ? `${semDespesas.join(' e ')} sem despesas lançadas` : undefined}
            />
            <CartaoNumero icone={Wallet} rotulo="Lucro" valor={euros(soma(lucro))} atual={soma(lucro)} anterior={soma(lucroAntes)} serie={totalMes(d.mensal.receita).map((r, k) => r - totalMes(d.mensal.despesas)[k])} porEstudio={dividir(lucro, euros)} />
            <CartaoNumero icone={TrendingUp} rotulo="Mensalidades por mês" valor={euros(soma(d.agora.mrr))} porEstudio={dividir(d.agora.mrr, euros)} nota="em vigor hoje (MRR)" />
          </Fila>
          <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
            <div className={`${cartao} ${estudios.length > 1 ? 'lg:col-span-8' : 'lg:col-span-12'}`}>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className={titulo}>Receita e despesas · {meses.length} meses</h3>
                <Link href={`/painel/admin/financeiro${umSo ? `?estudio=${umSo}` : ''}`} className="text-xs font-semibold text-accent print:hidden">
                  Análise financeira completa
                </Link>
              </div>
              <div className="mt-3">
                <GraficoReceitaDespesas meses={meses} receita={totalMes(d.mensal.receita)} despesa={totalMes(d.mensal.despesas)} />
              </div>
            </div>
            {estudios.length > 1 && (
              <div className={`${cartao} lg:col-span-4`}>
                <h3 className={titulo}>Faturação por estúdio · {nomePeriodo}</h3>
                <Partilha valores={d.periodo.receita} estudios={estudios} fmt={euros} />
                <h3 className={`mt-6 ${titulo}`}>Mensalidades por mês · hoje</h3>
                <Partilha valores={d.agora.mrr} estudios={estudios} fmt={euros} />
                <h3 className={`mt-6 ${titulo}`}>Clientes ativos · hoje</h3>
                <Partilha valores={d.agora.ativos} estudios={estudios} fmt={num} />
              </div>
            )}
          </div>
        </Seccao>
          )
        })()}

      {ver('clientes') &&
        (() => {
          const { d, mesesNum, totalMes, ativos, emCurso, nomePeriodo } = ctx('clientes')
          return (
        <Seccao titulo="Clientes" periodo={nomePeriodo} controlos={controlos('clientes')}>
          <Fila>
            <CartaoNumero destaque={primeira === 'clientes'} icone={Users} rotulo="Clientes ativos" valor={num(ativos)} atual={ativos} anterior={d.ativosNoInicio} emNumero rotuloAnterior="início do período" serie={d.serieAtivos} porEstudio={dividir(d.agora.ativos, num)} />
            <CartaoNumero icone={UserPlus} rotulo="Novos clientes" valor={num(soma(d.periodo.novos))} atual={soma(d.periodo.novos)} anterior={soma(d.antes.novos)} serie={totalMes(d.mensal.novos)} porEstudio={dividir(d.periodo.novos, num)} nota="pela data de início do contrato" />
            <CartaoNumero icone={UserMinus} rotulo="Cancelamentos" valor={num(soma(d.periodo.cancelados))} atual={soma(d.periodo.cancelados)} anterior={soma(d.antes.cancelados)} descerEBom serie={totalMes(d.mensal.cancelados)} porEstudio={dividir(d.periodo.cancelados, num)} />
            <CartaoNumero icone={Percent} rotulo="Saídas (churn)" valor={`${pct(soma(d.periodo.cancelados), ativos)}%`} nota="cancelamentos a dividir pelos ativos" />
          </Fila>
          <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
            <div className={`${cartao} lg:col-span-4`}>
              <h3 className={titulo}>Estado dos clientes · hoje</h3>
              <div className="mt-4 flex items-center gap-5">
                <AnelProgresso percent={pct(ativos, emCurso)} size={88} strokeWidth={8} color={ESTADO.bom} trackColor={COR.calha}>
                  <span className="text-xl font-medium tabular-nums text-foreground">
                    <NumeroQueConta valor={`${pct(ativos, emCurso)}`} />
                    <span className="text-sm text-muted">%</span>
                  </span>
                </AnelProgresso>
                <ul className="min-w-0 flex-1 space-y-2 text-sm">
                  <LinhaEstado cor={ESTADO.bom} rotulo="Ativos" v={d.agora.ativos} estudios={estudios} />
                  <LinhaEstado cor={ESTADO.atencao} rotulo="Pendentes" v={d.agora.pendentes} estudios={estudios} />
                  <LinhaEstado cor={COR.neutro} rotulo="Suspensos" v={d.agora.suspensos} estudios={estudios} />
                </ul>
              </div>
              <p className="mt-4 border-t border-border-subtle pt-3 text-xs text-muted">
                {num(soma(d.agora.inativos))} inativos não contam para a percentagem.
              </p>
              {soma(d.agora.criticos) > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="inline-flex items-center gap-1.5 font-medium text-erro">
                    <AlertCircle className="h-4 w-4" /> {num(soma(d.agora.criticos))} alertas críticos
                  </span>
                  {estudios.map((e, i) =>
                    d.agora.criticos[i] > 0 ? (
                      <Link key={e.id} href={`/painel/${e.slug}/alertas`} className="inline-flex items-center text-xs font-semibold text-accent print:hidden">
                        {estudios.length > 1 ? `${e.nome} ${d.agora.criticos[i]}` : 'Ver'} <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    ) : null
                  )}
                </div>
              )}
            </div>
            <div className={`${cartao} lg:col-span-8`}>
              <h3 className={titulo}>Novos clientes por mês</h3>
              <div className="mt-3">
                <GraficoMeses meses={mesesNum} series={series(d.mensal.novos)} unidade="numero" />
              </div>
            </div>
          </div>
        </Seccao>
          )
        })()}

      {ver('comercial') &&
        (() => {
          const { atual, d, mesesNum, totalMes, funilMax, conversao, nomePeriodo } = ctx('comercial')
          return (
        <Seccao titulo="Leads e vendas" periodo={nomePeriodo} controlos={controlos('comercial')}>
          <Fila>
            <CartaoNumero destaque={primeira === 'comercial'} icone={Target} rotulo="Leads novas" valor={num(soma(d.periodo.leads))} atual={soma(d.periodo.leads)} anterior={soma(d.antes.leads)} serie={totalMes(d.mensal.leads)} porEstudio={dividir(d.periodo.leads, num)} />
            <CartaoNumero icone={UserPlus} rotulo="Vendas" valor={num(soma(d.periodo.vendas))} atual={soma(d.periodo.vendas)} anterior={soma(d.antes.vendas)} serie={totalMes(d.mensal.vendas)} porEstudio={dividir(d.periodo.vendas, num)} />
            <CartaoNumero icone={Percent} rotulo="Conversão" valor={`${pct(soma(d.periodo.vendas), soma(d.periodo.leads))}%`} nota="vendas a dividir pelas leads novas" />
            <CartaoNumero icone={Dumbbell} rotulo="Experimentais marcadas" valor={num(soma(d.agora.experimentais))} porEstudio={dividir(d.agora.experimentais, num)} nota="de hoje em diante" />
          </Fila>
          <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
            <div className={`${cartao} lg:col-span-5`}>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className={titulo}>Funil das leads · {nomePeriodo}</h3>
                {umSo && (
                  <Link href={`/painel/${umSo}/leads`} className="text-xs font-semibold text-accent print:hidden">
                    Leads
                  </Link>
                )}
              </div>
              <ul className="mt-4 space-y-3">
                {d.funil.map((etapa, i) => (
                  <li key={etapa.rotulo}>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="text-foreground">{etapa.rotulo}</span>
                      <span className="font-semibold tabular-nums text-foreground">{etapa.total}</span>
                    </div>
                    <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-[color:var(--calha)]">
                      <div
                        className="rc-cresce-x h-full rounded-full"
                        style={{
                          width: `${Math.max(etapa.total > 0 ? 3 : 0, (etapa.total / funilMax) * 100)}%`,
                          // Rampa dourada sólida (sem esbater): a 1.ª etapa no tom mais forte.
                          background: SEQ[4 - Math.round((i * 3) / Math.max(1, d.funil.length - 1))],
                          ['--i' as string]: i,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-4 border-t border-border-subtle pt-3 text-xs text-muted">
                Das leads que entraram no período, {conversao === null ? '—' : <strong className="text-sm font-semibold text-foreground">{conversao}%</strong>} já compraram.
              </p>
            </div>
            <div className={`${cartao} lg:col-span-7`}>
              <h3 className={titulo}>Leads novas por mês</h3>
              <div className="mt-3">
                <GraficoMeses meses={mesesNum} series={series(d.mensal.leads)} unidade="numero" />
              </div>
            </div>
          </div>
          {relatorio && (
            <div className={`${cartao} mt-3`}>
              <RelatorioComercial
                dados={relatorio!}
                dia={fimOuHoje(atual.fimExclusivo, hoje)}
                hoje={hoje}
              />
            </div>
          )}
        </Seccao>
          )
        })()}

      {ver('treinos') &&
        (() => {
          const { d, mesesNum, totalMes, ativos, presentes, faltas, assiduidade, assiduidadeAntes, nomePeriodo } = ctx('treinos')
          return (
        <Seccao titulo="Treinos" periodo={nomePeriodo} controlos={controlos('treinos')}>
          <Fila>
            <CartaoNumero destaque={primeira === 'treinos'} icone={Dumbbell} rotulo="Treinos realizados" valor={num(presentes)} atual={presentes} anterior={soma(d.antes.treinos)} serie={totalMes(d.mensal.treinos)} porEstudio={dividir(d.periodo.treinos, num)} />
            <CartaoNumero icone={UserMinus} rotulo="Faltas avisadas" valor={num(faltas)} atual={faltas} anterior={soma(d.antes.faltas)} descerEBom porEstudio={dividir(d.periodo.faltas, num)} />
            <CartaoNumero icone={Percent} rotulo="Assiduidade" valor={assiduidade === null ? '—' : `${assiduidade}%`} atual={assiduidade ?? undefined} anterior={assiduidadeAntes} emNumero sufixo=" pp" nota="presenças entre presenças e faltas" />
            <CartaoNumero icone={Users} rotulo="Treinos por cliente ativo" valor={ativos ? (presentes / ativos).toFixed(1).replace('.', ',') : '—'} nota="no período" />
          </Fila>
          <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
            <div className={`${cartao} lg:col-span-7`}>
              <h3 className={titulo}>Treinos realizados por mês</h3>
              <div className="mt-3">
                <GraficoMeses meses={mesesNum} series={series(d.mensal.treinos)} unidade="numero" />
              </div>
            </div>
            <div className={`${cartao} lg:col-span-5`}>
              <h3 className={titulo}>Ocupação por hora · 4 semanas até {d.ocupacaoAte}</h3>
              <MapaOcupacao grelha={d.ocupacao} />
            </div>
          </div>
        </Seccao>
          )
        })()}
    </div>
  )
}

function fimOuHoje(fimExclusivo: string, hoje: string): string {
  const ultimo = somarDiasISO(fimExclusivo, -1)
  return ultimo > hoje ? hoje : ultimo
}

const soma = (v: number[]) => v.reduce((s, x) => s + x, 0)
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)
const euros = (n: number) => `€${Math.round(n).toLocaleString('pt-PT')}`
const cartao = 'rounded-2xl border border-border-subtle bg-surface p-3.5 shadow-card sm:p-4 break-inside-avoid'
const titulo = 'rotulo-seccao'

function Seccao({ titulo: t, periodo, controlos, children }: { titulo: string; periodo: string; controlos: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-8 scroll-mt-20">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 className="flex items-baseline gap-2 text-[17px] font-semibold tracking-tight text-foreground">
          {t} <span className="text-sm font-normal text-muted">{periodo}</span>
        </h2>
        {controlos}
      </div>
      {children}
    </section>
  )
}

function Fila({ children }: { children: ReactNode }) {
  return <div className="rc-cascata mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</div>
}

function LinhaEstado({ cor, rotulo, v, estudios }: { cor: string; rotulo: string; v: number[]; estudios: Est[] }) {
  return (
    <li>
      <div className="flex items-center gap-2">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: cor }} />
        <span className="flex-1 text-foreground">{rotulo}</span>
        <span className="font-semibold tabular-nums text-foreground">{soma(v)}</span>
      </div>
      {estudios.length > 1 && (
        <p className="pl-[18px] text-[11px] text-muted tabular-nums">{estudios.map((e, i) => `${e.nome} ${v[i]}`).join(' · ')}</p>
      )}
    </li>
  )
}

// A parte de cada estúdio num total, em barras.
function Partilha({ valores, estudios, fmt }: { valores: number[]; estudios: Est[]; fmt: (n: number) => string }) {
  const total = soma(valores) || 1
  return (
    <ul className="mt-4 space-y-3">
      {estudios.map((e, i) => (
        <li key={e.id}>
          <div className="flex items-baseline justify-between text-sm">
            <span className="text-foreground">{e.nome}</span>
            <span className="tabular-nums text-foreground">
              <strong className="font-semibold">{fmt(valores[i])}</strong> <span className="text-xs text-muted">{Math.round((valores[i] / total) * 100)}%</span>
            </span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-[color:var(--calha)]">
            <div className="rc-cresce-x h-full rounded-full" style={{ width: `${(valores[i] / total) * 100}%`, background: corGraficoEstudio(e.slug), ['--i' as string]: i }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

type Intervalo = { inicio: string; fimExclusivo: string }

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

// Tudo o que a página mostra, por estúdio (cada lista vem na ordem de
// `estudios`). "agora" é o estado de hoje; "periodo" e "antes" são o
// período escolhido e o anterior; "mensal" são os meses dos gráficos.
async function carregarDados(supabase: SupabaseClient, estudios: Est[], hoje: string, atual: Intervalo, anterior: Intervalo, meses: string[]) {
  const ids = estudios.map((e) => e.id)
  const idx = (estudioId: number) => ids.indexOf(estudioId)
  const zeros = () => ids.map(() => 0)
  const porMes = () => ids.map(() => meses.map(() => 0))
  const iMes = new Map(meses.map((m, k) => [m, k]))
  const fimGrafico = somarDiasISO(`${meses[meses.length - 1]}-01`, 32).slice(0, 7) + '-01'
  const de = [anterior.inicio, `${meses[0]}-01`].sort()[0]
  const ate = [atual.fimExclusivo, fimGrafico].sort()[1]
  // Ocupação: as 4 semanas que acabam no fim do período (ou ontem).
  const ultimoDia = [somarDiasISO(atual.fimExclusivo, -1), somarDiasISO(hoje, -1)].sort()[0]
  const inicioOcupacao = somarDiasISO(ultimoDia, -27)

  const [
    { data: clientes, error: e1 },
    { data: leads, error: e2 },
    { data: alertas, error: e3 },
    { data: cancelamentos, error: e4 },
    { data: despesas, error: e5 },
    { data: pagamentos, error: e6 },
    { data: fotos, error: e7 },
    { data: eventos, error: e8 },
    { data: aulas, error: e9 },
    receitas,
    presencas,
    treinosMes,
  ] = await Promise.all([
    supabase.from('clientes').select('id, estudio_id, estado, inicio_contrato').in('estudio_id', ids).eq('cliente_pt', true).eq('teste', false),
    supabase.from('leads').select('id, estudio_id, estado, entrada, fecho_em, visita_data').in('estudio_id', ids),
    supabase.from('alerts').select('estudio_id, severidade').in('estudio_id', ids).neq('estado', 'Resolvido'),
    supabase.from('activities').select('estudio_id, criado_em').in('estudio_id', ids).eq('tipo', 'Cancelamento').gte('criado_em', de).lt('criado_em', ate),
    supabase.from('despesas').select('estudio_id, data, valor').in('estudio_id', ids).is('anulado_em', null).gte('data', de).lt('data', ate),
    supabase
      .from('pagamentos_ativos')
      .select('cliente_id, valor, valor_mensalidade, valido_ate, mensalidade, data_pagamento')
      .eq('mensalidade', true)
      .gte('valido_ate', hoje)
      .order('data_pagamento', { ascending: false }),
    supabase.from('kpi_snapshots_daily').select('estudio_id, data, metricas').in('estudio_id', ids).gte('data', somarDiasISO(`${meses[0]}-01`, -1)).order('data'),
    supabase
      .from('agenda_eventos')
      .select('id, grupo_id, data, hora_inicio')
      .in('estudio_id', ids)
      .in('tipo', ['Treino', 'Avaliação', 'Sessão experimental'])
      .neq('estado', 'Cancelado')
      .gte('data', inicioOcupacao)
      .lte('data', ultimoDia)
      .limit(5000),
    supabase.from('aulas').select('data, hora_inicio').in('estudio_id', ids).neq('estado', 'Cancelada').gte('data', inicioOcupacao).lte('data', ultimoDia),
    carregarReceitas(supabase, { de, ateExclusivo: ate, estudioIds: ids }),
    contarPresencas(supabase, ids, atual, anterior),
    contarTreinosPorMes(supabase, ids, meses),
  ])
  for (const e of [e1, e2, e3, e4, e5, e6, e7, e8, e9]) if (e) throw new Error(e.message)

  const dentro = (d: string | null | undefined, i: Intervalo) => !!d && d.slice(0, 10) >= i.inicio && d.slice(0, 10) < i.fimExclusivo
  const noMes = (alvo: number[][], estudioId: number, data: string | null | undefined, v = 1) => {
    const k = data ? iMes.get(data.slice(0, 7)) : undefined
    if (k !== undefined) alvo[idx(estudioId)][k] += v
  }

  const agora = { ativos: zeros(), pendentes: zeros(), suspensos: zeros(), inativos: zeros(), experimentais: zeros(), criticos: zeros(), mrr: zeros() }
  const periodo = { novos: zeros(), cancelados: zeros(), leads: zeros(), vendas: zeros(), receita: zeros(), despesas: zeros(), treinos: presencas.atual.presentes, faltas: presencas.atual.faltas }
  const antes = { novos: zeros(), cancelados: zeros(), leads: zeros(), vendas: zeros(), receita: zeros(), despesas: zeros(), treinos: presencas.anterior.presentes, faltas: presencas.anterior.faltas }
  const mensal = { novos: porMes(), cancelados: porMes(), leads: porMes(), vendas: porMes(), receita: porMes(), despesas: porMes(), treinos: treinosMes }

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
    noMes(mensal.novos, c.estudio_id, c.inicio_contrato)
  }
  const idsDoPeriodo: string[] = []
  for (const l of leads ?? []) {
    const i = idx(l.estudio_id)
    if (l.visita_data && l.visita_data >= hoje && l.estado !== 'Perdida' && l.estado !== 'Ganha') agora.experimentais[i]++
    if (dentro(l.entrada, atual)) {
      periodo.leads[i]++
      idsDoPeriodo.push(l.id)
    }
    if (dentro(l.entrada, anterior)) antes.leads[i]++
    noMes(mensal.leads, l.estudio_id, l.entrada)
    if (l.estado === 'Ganha') {
      if (dentro(l.fecho_em, atual)) periodo.vendas[i]++
      if (dentro(l.fecho_em, anterior)) antes.vendas[i]++
      noMes(mensal.vendas, l.estudio_id, l.fecho_em)
    }
  }
  for (const a of alertas ?? []) if (a.severidade === 'Crítico') agora.criticos[idx(a.estudio_id)]++
  for (const c of cancelamentos ?? []) {
    if (dentro(c.criado_em, atual)) periodo.cancelados[idx(c.estudio_id)]++
    else if (dentro(c.criado_em, anterior)) antes.cancelados[idx(c.estudio_id)]++
    noMes(mensal.cancelados, c.estudio_id, c.criado_em)
  }
  for (const d of despesas ?? []) {
    const v = Number(d.valor)
    if (dentro(d.data, atual)) periodo.despesas[idx(d.estudio_id)] += v
    else if (dentro(d.data, anterior)) antes.despesas[idx(d.estudio_id)] += v
    noMes(mensal.despesas, d.estudio_id, d.data, v)
  }
  for (const r of receitas) {
    if (dentro(r.data, atual)) periodo.receita[idx(r.estudioId)] += r.valor
    else if (dentro(r.data, anterior)) antes.receita[idx(r.estudioId)] += r.valor
    noMes(mensal.receita, r.estudioId, r.data, r.valor)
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

  // Clientes ativos dia a dia (fotografia de todas as noites): a linha do
  // cartão e o valor no início do período, se houver fotografia de todos.
  const somaPorDia = new Map<string, Map<number, number>>()
  for (const f of (fotos ?? []) as { estudio_id: number; data: string; metricas: { clientes_ativos?: number } }[]) {
    if (typeof f.metricas?.clientes_ativos !== 'number') continue
    const m = somaPorDia.get(f.data) ?? new Map<number, number>()
    m.set(f.estudio_id, f.metricas.clientes_ativos)
    somaPorDia.set(f.data, m)
  }
  const diasCompletos = [...somaPorDia.entries()].filter(([, m]) => m.size === ids.length).map(([data, m]) => ({ data, valor: [...m.values()].reduce((s, x) => s + x, 0) }))
  const antesDoInicio = [...diasCompletos].reverse().find((f) => f.data < atual.inicio)
  const passo = Math.max(1, Math.ceil(diasCompletos.length / 40))
  const serieAtivos = diasCompletos.filter((_, k) => k % passo === 0 || k === diasCompletos.length - 1).map((f) => f.valor)

  // Funil das leads que entraram no período.
  let historico: HistoricoEtapaLinha[] = []
  if (idsDoPeriodo.length > 0) {
    const { data, error } = await supabase.from('lead_stage_history').select('lead_id, estado_anterior, estado_novo, criado_em').in('lead_id', idsDoPeriodo)
    if (error) throw new Error(error.message)
    historico = (data ?? []) as HistoricoEtapaLinha[]
  }

  const vistosEv = new Set<string>()
  const marcacoes: { data: string; hora: string }[] = []
  for (const e of (eventos ?? []) as { id: string; grupo_id: string | null; data: string; hora_inicio: string }[]) {
    const chave = e.grupo_id ?? e.id
    if (vistosEv.has(chave)) continue
    vistosEv.add(chave)
    marcacoes.push({ data: e.data, hora: e.hora_inicio })
  }
  for (const a of (aulas ?? []) as { data: string; hora_inicio: string }[]) marcacoes.push({ data: a.data, hora: a.hora_inicio })
  const [, mo, di] = ultimoDia.split('-').map(Number)

  return {
    agora,
    periodo,
    antes,
    mensal,
    serieAtivos,
    ativosNoInicio: antesDoInicio?.valor ?? null,
    funil: funilCurto(idsDoPeriodo, historico),
    ocupacao: grelhaOcupacao(marcacoes),
    ocupacaoAte: `${di} ${MESES_CURTOS[mo - 1]}`,
  }
}

// Contagens (não linhas: num ano passam das mil) de presenças e faltas
// avisadas, por estúdio, no período e no anterior.
async function contarPresencas(supabase: SupabaseClient, ids: number[], atual: Intervalo, anterior: Intervalo) {
  const por = (i: Intervalo, estado: string) => Promise.all(ids.map((id) => contar(supabase, id, i, estado)))
  const [ap, af, bp, bf] = await Promise.all([
    por(atual, 'Presente'),
    por(atual, 'Faltou (avisou)'),
    por(anterior, 'Presente'),
    por(anterior, 'Faltou (avisou)'),
  ])
  return { atual: { presentes: ap, faltas: af }, anterior: { presentes: bp, faltas: bf } }
}

// Treinos realizados em cada mês dos gráficos, por estúdio.
async function contarTreinosPorMes(supabase: SupabaseClient, ids: number[], meses: string[]) {
  return Promise.all(
    ids.map((id) =>
      Promise.all(
        meses.map((m) => contar(supabase, id, { inicio: `${m}-01`, fimExclusivo: somarDiasISO(`${m}-01`, 32).slice(0, 7) + '-01' }, 'Presente'))
      )
    )
  )
}

async function contar(supabase: SupabaseClient, estudioId: number, i: Intervalo, estado: string) {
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
