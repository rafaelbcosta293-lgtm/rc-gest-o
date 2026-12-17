'use client'

import { useMemo, type ReactNode } from 'react'
import Link from '@/components/LinkRapido'
import { TriangleAlert, CalendarX, UsersRound, CalendarOff, Repeat, Ban, type LucideIcon } from 'lucide-react'
import { normalizarTexto } from '@/lib/texto'
import AnelProgresso from '@/components/AnelProgresso'
import type { EstadoCliente } from '@/lib/supabase/database.types'
import CampoPesquisa from '@/components/CampoPesquisa'
import { usePesquisaGuardada } from '@/lib/navegacao/usePesquisaGuardada'

export type LinhaPresenca = {
  id: string
  nome: string
  estado: EstadoCliente
  feitos: number
  faltas: number
  avisadas: number
  alvo: number | null
  pct: number | null
  pago: boolean
  temAgendado: boolean
}

export type LinhaDesmarcacao = {
  clienteId: string
  nome: string
  estado: EstadoCliente
  pago: boolean
  total: number
  remarcadas: number
  naoRemarcadas: number
}

function porNomeSimples<T extends { nome: string }>(lista: T[], filtro: string): T[] {
  const alvo = filtro ? normalizarTexto(filtro) : null
  return alvo ? lista.filter((l) => normalizarTexto(l.nome).includes(alvo)) : lista
}

// Cartão do resumo no topo — números estáveis (nunca filtrados pela
// pesquisa), para dar sempre o retrato real do estúdio à primeira
// vista. Clicável: leva diretamente à tabela completa desses dados
// (âncora para a secção correspondente mais abaixo nesta página, ou
// outra página quando a lista completa vive lá).
function CartaoResumo({
  icone: Icone,
  cor,
  label,
  valor,
  href,
}: {
  icone: LucideIcon
  cor: string
  label: string
  valor: number
  href: string
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2.5 rounded-2xl border border-border-subtle bg-surface p-3.5 shadow-card transition-colors hover:border-border-strong hover:bg-brand/[.04]"
    >
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${cor}`}>
        <Icone className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="font-mono text-xl font-bold leading-none text-foreground">{valor}</p>
        <p className="mt-0.5 line-clamp-2 text-[11px] leading-tight text-muted">{label}</p>
      </div>
    </Link>
  )
}

// Linha ao estilo das listas do iPhone: o nome em cima (com a largura
// toda, para não ficar cortado), a situação por baixo em letra pequena e
// o anel de assiduidade no fim.
function LinhaCliente({
  href,
  nome,
  estadoLabel,
  primeira,
  pct,
  children,
}: {
  href: string
  nome: string
  estadoLabel?: string
  primeira: boolean
  pct: number | null
  children: ReactNode
}) {
  return (
    <Link
      href={href}
      className={`ilha flex items-center gap-3 bg-surface px-3.5 py-2 hover:bg-brand/[.04] ${primeira ? '' : 'border-t border-border-subtle'}`}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-foreground">{nome}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted">
          {estadoLabel && (
            <span className="rounded-full bg-zinc-200/70 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
              {estadoLabel}
            </span>
          )}
          {children}
        </span>
      </span>
      {pct != null && (
        <AnelProgresso size={30} strokeWidth={3} percent={pct} color={pct >= 100 ? '#18181B' : '#C4A04E'}>
          <span className="text-[9px] font-semibold text-foreground">{pct}%</span>
        </AnelProgresso>
      )}
    </Link>
  )
}

// Cores dos cartões e títulos: vermelho só onde há mesmo alguma coisa a
// tratar; o resto fica neutro, para a página não gritar toda ao mesmo tempo.
const COR_ALERTA = 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
const COR_NEUTRA = 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
const tituloSeccao = (alerta: boolean) =>
  `text-xs font-semibold uppercase tracking-wider ${alerta ? 'text-red-600' : 'text-muted'}`

const ALTURA_LISTA = 'max-h-80 overflow-y-auto'

export default function ListaPresencas({
  linhas,
  desmarcacoes,
  slug,
  ano,
  mes,
}: {
  linhas: LinhaPresenca[]
  desmarcacoes: LinhaDesmarcacao[]
  slug: string
  ano: number
  mes: number
}) {
  const [filtro, setFiltro] = usePesquisaGuardada()

  const idsComDesmarcacao = useMemo(() => new Set(desmarcacoes.map((d) => d.clienteId)), [desmarcacoes])

  // O caso mais delicado: treinar (ou ter treino agendado, ou ter
  // desmarcado um) sem o pagamento em dia. É precisamente o que o
  // dono pediu para deixar de passar escondido por a página só
  // mostrar quem está "Ativo" e pago.
  const ehConflito = useMemo(
    () => (l: LinhaPresenca) => !l.pago && (l.feitos > 0 || l.temAgendado || idsComDesmarcacao.has(l.id)),
    [idsComDesmarcacao]
  )

  // Quem já pagou mas ainda não apareceu uma única vez este mês — é o
  // caso que precisa de ação (um telefonema, por exemplo), por isso
  // fica destacado e separado do resto em vez de se perder na lista.
  const semTreinoPago = useMemo(() => linhas.filter((l) => l.pago && l.feitos === 0), [linhas])
  const comFaltas = useMemo(() => linhas.filter((l) => l.faltas > 0), [linhas])
  const semPagamentoEmDia = useMemo(() => linhas.filter(ehConflito), [linhas, ehConflito])
  const totalDesmarcacoes = useMemo(() => desmarcacoes.reduce((soma, d) => soma + d.total, 0), [desmarcacoes])

  const { alertaFiltrado, conflitoFiltrado, restoFiltrado } = useMemo(() => {
    const filtrados = porNomeSimples(linhas, filtro)
    const porNome = (a: LinhaPresenca, b: LinhaPresenca) =>
      normalizarTexto(a.nome).localeCompare(normalizarTexto(b.nome))
    return {
      alertaFiltrado: filtrados.filter((l) => l.pago && l.feitos === 0).sort(porNome),
      conflitoFiltrado: filtrados.filter(ehConflito).sort(porNome),
      restoFiltrado: filtrados.filter((l) => !(l.pago && l.feitos === 0) && !ehConflito(l)).sort(porNome),
    }
  }, [linhas, filtro, ehConflito])

  // Mais faltas primeiro — mesma lógica das desmarcações, é quem
  // mais falta que interessa ver primeiro.
  const comFaltasFiltradas = useMemo(() => {
    return [...porNomeSimples(comFaltas, filtro)].sort((a, b) => {
      if (b.faltas !== a.faltas) return b.faltas - a.faltas
      return normalizarTexto(a.nome).localeCompare(normalizarTexto(b.nome))
    })
  }, [comFaltas, filtro])

  // Quem mais desmarca primeiro — é a leitura que interessa para
  // perceber "quantas pessoas estão a desmarcar" de um olhar.
  const desmarcacoesFiltradas = useMemo(() => {
    return [...porNomeSimples(desmarcacoes, filtro)].sort((a, b) => {
      if (b.total !== a.total) return b.total - a.total
      return normalizarTexto(a.nome).localeCompare(normalizarTexto(b.nome))
    })
  }, [desmarcacoes, filtro])

  const aPesquisar = filtro.trim().length > 0
  const semResultados = alertaFiltrado.length === 0 && conflitoFiltrado.length === 0 && restoFiltrado.length === 0

  return (
    <>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <CartaoResumo
          icone={TriangleAlert}
          cor={semTreinoPago.length > 0 ? COR_ALERTA : COR_NEUTRA}
          label="Pagaram, sem treinos"
          valor={semTreinoPago.length}
          href="#pagaram-sem-treinos"
        />
        <CartaoResumo
          icone={Ban}
          cor={semPagamentoEmDia.length > 0 ? COR_ALERTA : COR_NEUTRA}
          label="Sem pagamento em dia"
          valor={semPagamentoEmDia.length}
          href="#sem-pagamento-em-dia"
        />
        <CartaoResumo
          icone={CalendarX}
          cor={comFaltas.length > 0 ? COR_ALERTA : COR_NEUTRA}
          label="Com faltas"
          valor={comFaltas.length}
          href="#com-faltas"
        />
        <CartaoResumo
          icone={CalendarOff}
          cor={COR_NEUTRA}
          label="Clientes a desmarcar"
          valor={desmarcacoes.length}
          href="#desmarcacoes"
        />
        <CartaoResumo
          icone={Repeat}
          cor={COR_NEUTRA}
          label="Desmarcações este mês"
          valor={totalDesmarcacoes}
          href="#desmarcacoes"
        />
        <CartaoResumo
          icone={UsersRound}
          cor={COR_NEUTRA}
          label="Total de clientes"
          valor={linhas.length}
          href={`/painel/${slug}/clientes`}
        />
      </div>

      <CampoPesquisa valor={filtro} aoMudar={setFiltro} placeholder="Procurar por nome…" className="mt-4" />

      {semResultados ? (
        <div className="mt-6 rounded-xl border border-dashed border-border-subtle p-8 text-center text-sm text-muted">
          {aPesquisar ? 'Nenhum cliente com esse nome.' : 'Ainda não há clientes neste estúdio.'}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div id="pagaram-sem-treinos" className="scroll-mt-20">
            <h2 className={tituloSeccao(alertaFiltrado.length > 0)}>
              Pagaram e ainda não treinaram ({alertaFiltrado.length})
            </h2>
            {alertaFiltrado.length > 0 ? (
              <div
                className={`mt-2 flex flex-col overflow-hidden rounded-2xl border border-border-subtle ${ALTURA_LISTA}`}
              >
                {alertaFiltrado.map((l, i) => (
                  <LinhaCliente
                    key={l.id}
                    href={`/painel/${slug}/presencas/${l.id}?ano=${ano}&mes=${mes}`}
                    nome={l.nome}
                    primeira={i === 0}
                    pct={l.pct}
                  >
                    <span>ainda sem treinos{l.alvo != null ? ` · 0/${l.alvo}` : ''}</span>
                  </LinhaCliente>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted">Ninguém nesta situação.</p>
            )}
          </div>

          {/* O conflito que o dono pediu para deixar de passar
              escondido: gente a treinar (feito, agendado ou desmarcado
              este mês) sem ter o pagamento em dia. */}
          <div id="sem-pagamento-em-dia" className="scroll-mt-20">
            <h2 className={tituloSeccao(conflitoFiltrado.length > 0)}>
              A treinar sem pagamento em dia ({conflitoFiltrado.length})
            </h2>
            {conflitoFiltrado.length > 0 ? (
              <div
                className={`mt-2 flex flex-col overflow-hidden rounded-2xl border border-border-subtle ${ALTURA_LISTA}`}
              >
                {conflitoFiltrado.map((l, i) => (
                  <LinhaCliente
                    key={l.id}
                    href={`/painel/${slug}/presencas/${l.id}?ano=${ano}&mes=${mes}`}
                    nome={l.nome}
                    estadoLabel={l.estado !== 'Ativo' ? l.estado : undefined}
                    primeira={i === 0}
                    pct={l.pct}
                  >
                    <span>
                      {l.feitos > 0
                        ? `já treinou ${l.feitos} ${l.feitos === 1 ? 'vez' : 'vezes'}`
                        : l.temAgendado
                          ? 'tem treino agendado'
                          : 'desmarcou treino'}
                    </span>
                  </LinhaCliente>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted">Ninguém nesta situação.</p>
            )}
          </div>

          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
              Restantes clientes ({restoFiltrado.length})
            </h2>
            {restoFiltrado.length > 0 ? (
              <div className={`mt-2 flex flex-col overflow-hidden rounded-2xl border border-border-subtle ${ALTURA_LISTA}`}>
                {restoFiltrado.map((l, i) => (
                  <LinhaCliente
                    key={l.id}
                    href={`/painel/${slug}/presencas/${l.id}?ano=${ano}&mes=${mes}`}
                    nome={l.nome}
                    estadoLabel={l.estado !== 'Ativo' ? l.estado : undefined}
                    primeira={i === 0}
                    pct={l.pct}
                  >
                    <span>
                      {l.feitos}{l.alvo != null ? `/${l.alvo}` : ''} treinos
                    </span>
                    {l.faltas > 0 && (
                      <span className="rounded-full bg-red-50 px-1.5 py-0.5 font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
                        {l.faltas} {l.faltas === 1 ? 'falta' : 'faltas'}
                      </span>
                    )}
                    {l.avisadas > 0 && (
                      <span className="rounded-full bg-zinc-200/70 px-1.5 py-0.5 font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                        {l.avisadas} {l.avisadas === 1 ? 'avisada' : 'avisadas'}
                      </span>
                    )}
                  </LinhaCliente>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted">Ninguém com esse nome.</p>
            )}
          </div>
        </div>
      )}

      {/* Tabela completa de quem tem faltas este mês, para o cartão
          de resumo "Com faltas" ter para onde apontar. */}
      <div id="com-faltas" className="mt-6 scroll-mt-20">
        <h2 className={tituloSeccao(comFaltasFiltradas.length > 0)}>
          Com faltas este mês ({comFaltasFiltradas.length})
        </h2>
        {comFaltasFiltradas.length > 0 ? (
          <div className={`mt-2 flex flex-col overflow-hidden rounded-2xl border border-border-subtle ${ALTURA_LISTA}`}>
            {comFaltasFiltradas.map((l, i) => (
              <LinhaCliente
                key={l.id}
                href={`/painel/${slug}/presencas/${l.id}?ano=${ano}&mes=${mes}`}
                nome={l.nome}
                estadoLabel={l.estado !== 'Ativo' ? l.estado : undefined}
                primeira={i === 0}
                pct={l.pct}
              >
                <span className="rounded-full bg-red-50 px-1.5 py-0.5 font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
                  {l.faltas} {l.faltas === 1 ? 'falta' : 'faltas'}
                </span>
                {l.avisadas > 0 && (
                  <span className="rounded-full bg-zinc-200/70 px-1.5 py-0.5 font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                    {l.avisadas} {l.avisadas === 1 ? 'avisada' : 'avisadas'}
                  </span>
                )}
              </LinhaCliente>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted">
            {aPesquisar ? 'Ninguém com esse nome faltou este mês.' : 'Ninguém faltou este mês.'}
          </p>
        )}
      </div>

      {/* Além das presenças de cada um — quem está a desmarcar treinos
          este mês, quantas vezes, e se essas sessões já foram ou não
          remarcadas para outro dia. Fica a toda a largura (é a secção
          com mais informação por linha, precisa do espaço). */}
      <div id="desmarcacoes" className="mt-6 scroll-mt-20">
        <h2 className={tituloSeccao(false)}>
          Desmarcações este mês ({desmarcacoesFiltradas.length})
        </h2>
        {desmarcacoesFiltradas.length > 0 ? (
          <div
            className={`mt-2 flex flex-col overflow-hidden rounded-2xl border border-border-subtle ${ALTURA_LISTA}`}
          >
            {desmarcacoesFiltradas.map((d, i) => (
              <LinhaCliente
                key={d.clienteId}
                href={`/painel/${slug}/presencas/${d.clienteId}?ano=${ano}&mes=${mes}`}
                nome={d.nome}
                estadoLabel={d.estado !== 'Ativo' ? d.estado : undefined}
                primeira={i === 0}
                pct={null}
              >
                <span>
                  {d.total} {d.total === 1 ? 'desmarcação' : 'desmarcações'}
                  {d.remarcadas > 0 && ` · ${d.remarcadas} remarcada${d.remarcadas === 1 ? '' : 's'}`}
                  {d.naoRemarcadas > 0 &&
                    ` · ${d.naoRemarcadas} não remarcada${d.naoRemarcadas === 1 ? '' : 's'}`}
                </span>
                {!d.pago && (
                  <span className="rounded-full bg-red-50 px-1.5 py-0.5 font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
                    sem pagamento em dia
                  </span>
                )}
              </LinhaCliente>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted">
            {aPesquisar ? 'Ninguém com esse nome desmarcou este mês.' : 'Ninguém desmarcou treinos este mês.'}
          </p>
        )}
      </div>
    </>
  )
}
