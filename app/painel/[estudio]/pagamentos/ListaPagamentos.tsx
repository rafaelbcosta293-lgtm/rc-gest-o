'use client'

import { useEffect, useMemo, useState, useTransition, type ReactNode } from 'react'
import Link from '@/components/LinkRapido'
import { useRouter } from 'next/navigation'
import {
  ArrowDownAZ,
  ArrowUpAZ,
  ArrowDown01,
  ArrowUp01,
  ChevronDown,
  ChevronRight,
  TriangleAlert,
  ShieldAlert,
  CircleCheck,
  Archive,
  type LucideIcon,
} from 'lucide-react'
import { normalizarTexto } from '@/lib/texto'
import { fmt } from '@/lib/data/presencas'
import { ESTADOS_CLIENTE } from '@/lib/data/constantes'
import { atualizarEstadoClienteRapido } from '../clientes/actions'
import type { EstadoCliente } from '@/lib/supabase/database.types'
import CampoPesquisa from '@/components/CampoPesquisa'
import { usePesquisaGuardada } from '@/lib/navegacao/usePesquisaGuardada'
import { avisar } from '@/components/confirmar'

export type LinhaPagamentoAtraso = {
  clienteId: string
  nome: string
  estado: EstadoCliente
  variante: 'atrasado' | 'emDia'
  situacaoLabel: string
  dataReferencia: string | null
  dataPagamento: string | null
}

export type LinhaSeguro = {
  clienteId: string
  nome: string
  estado: EstadoCliente
  dataReferencia: string
}

export type LinhaInativo = {
  clienteId: string
  nome: string
  estado: EstadoCliente
  semPagarDesdeLabel: string
}

type Direcao = 'asc' | 'desc'

type CampoOrdem<T> = {
  valor: string
  label: string
  obter: (l: T) => string | null
  omissao: Direcao
}

const CAMPO_NOME = <T extends { nome: string }>(): CampoOrdem<T> => ({
  valor: 'nome',
  label: 'Nome',
  obter: (l) => normalizarTexto(l.nome),
  omissao: 'asc',
})

const CAMPO_VALIDADE: CampoOrdem<LinhaPagamentoAtraso> = {
  valor: 'validade',
  label: 'Válido até',
  obter: (l) => l.dataReferencia,
  omissao: 'desc',
}
const CAMPO_PAGAMENTO: CampoOrdem<LinhaPagamentoAtraso> = {
  valor: 'pagamento',
  label: 'Data de pagamento',
  obter: (l) => l.dataPagamento,
  omissao: 'desc',
}

// "Por regularizar" ordena por omissão por quem está mais atrasado
// (válido até); "Em dia" por omissão pelo pagamento mais recente — faz
// mais sentido para cada lista, por isso cada uma tem o seu campo
// inicial, só a trocar a ordem das mesmas opções.
const CAMPOS_ATRASADOS: CampoOrdem<LinhaPagamentoAtraso>[] = [
  CAMPO_VALIDADE,
  CAMPO_PAGAMENTO,
  CAMPO_NOME<LinhaPagamentoAtraso>(),
]
const CAMPOS_EM_DIA: CampoOrdem<LinhaPagamentoAtraso>[] = [
  CAMPO_PAGAMENTO,
  CAMPO_VALIDADE,
  CAMPO_NOME<LinhaPagamentoAtraso>(),
]

// Quem não tem data (nunca pagou, por exemplo) fica sempre no fim,
// seja qual for a direção escolhida — não há "mais recente"/"mais
// antigo" para comparar.
function ordenarPor<T>(linhas: T[], campo: CampoOrdem<T>, direcao: Direcao): T[] {
  return [...linhas].sort((a, b) => {
    const va = campo.obter(a)
    const vb = campo.obter(b)
    if (va === null && vb === null) return 0
    if (va === null) return 1
    if (vb === null) return -1
    const cmp = va.localeCompare(vb)
    return direcao === 'desc' ? -cmp : cmp
  })
}

function porNomeSimples<T extends { nome: string }>(lista: T[], filtro: string | null): T[] {
  const alvo = filtro ? normalizarTexto(filtro) : null
  return alvo ? lista.filter((l) => normalizarTexto(l.nome).includes(alvo)) : lista
}

function useOrdem<T>(campos: CampoOrdem<T>[]) {
  const [valor, setValor] = useState(campos[0].valor)
  const [direcao, setDirecao] = useState<Direcao>(campos[0].omissao)
  const campo = campos.find((c) => c.valor === valor) ?? campos[0]

  function mudarCampo(novoValor: string) {
    const novoCampo = campos.find((c) => c.valor === novoValor)
    setValor(novoValor)
    if (novoCampo) setDirecao(novoCampo.omissao)
  }

  return { campo, direcao, mudarCampo, setDirecao }
}

function SeletorOrdem<T>({
  campos,
  campo,
  direcao,
  onCampo,
  onDirecao,
}: {
  campos: CampoOrdem<T>[]
  campo: CampoOrdem<T>
  direcao: Direcao
  onCampo: (valor: string) => void
  onDirecao: (d: Direcao) => void
}) {
  const ehNome = campo.valor === 'nome'
  const IconeAsc = ehNome ? ArrowDownAZ : ArrowUp01
  const IconeDesc = ehNome ? ArrowUpAZ : ArrowDown01
  return (
    <div className="flex shrink-0 items-center gap-1">
      <select
        value={campo.valor}
        onChange={(e) => onCampo(e.target.value)}
        className="max-w-[9.5rem] min-w-0 rounded-full border border-border-subtle bg-surface px-2 py-0.5 text-[10px] font-medium normal-case tracking-normal text-muted outline-none transition-colors hover:border-border-strong"
        title="Ordenar por"
      >
        {campos.map((c) => (
          <option key={c.valor} value={c.valor}>
            {c.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => onDirecao(direcao === 'asc' ? 'desc' : 'asc')}
        className="rounded-full border border-border-subtle p-1 text-muted transition-colors hover:border-border-strong hover:bg-brand/[.06]"
        title={
          ehNome
            ? direcao === 'asc'
              ? 'A → Z'
              : 'Z → A'
            : direcao === 'desc'
              ? 'Mais recentes primeiro'
              : 'Mais antigos primeiro'
        }
      >
        {direcao === 'asc' ? <IconeAsc className="h-3 w-3" /> : <IconeDesc className="h-3 w-3" />}
      </button>
    </div>
  )
}

// Cartão do resumo no topo — números estáveis (nunca filtrados pela
// pesquisa), para dar sempre o retrato real do estúdio à primeira
// vista, antes de se procurar fosse o que fosse.
function CartaoResumo({
  icone: Icone,
  cor,
  label,
  valor,
}: {
  icone: LucideIcon
  cor: string
  label: string
  valor: number
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-2xl border border-border-subtle bg-surface p-3.5 shadow-card">
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${cor}`}>
        <Icone className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="font-mono text-xl font-bold leading-none text-foreground">{valor}</p>
        <p className="mt-0.5 truncate text-[11px] text-muted">{label}</p>
      </div>
    </div>
  )
}

// Uma linha por pessoa, nome + colunas, nada mais — o plano e o
// progresso de treinos já vivem na ficha de pagamentos do próprio
// cliente (um clique de distância), não precisam de repetir-se aqui.
function LinhaCompacta({
  href,
  nome,
  colunas,
  primeira,
  corFundo,
  corBorda,
  onContextMenu,
}: {
  href: string
  nome: string
  colunas: ReactNode
  primeira: boolean
  corFundo: string
  corBorda: string
  onContextMenu?: (e: React.MouseEvent) => void
}) {
  return (
    <Link
      href={href}
      onContextMenu={onContextMenu}
      className={`flex items-center justify-between gap-2 px-3.5 py-2.5 text-[13px] ${corFundo} ${
        primeira ? '' : corBorda
      }`}
    >
      <span className="truncate font-medium text-foreground">{nome}</span>
      <span className="flex shrink-0 items-center gap-3">{colunas}</span>
    </Link>
  )
}

// Menu de contexto (botão direito numa linha) — mudar o estado do
// cliente sem abrir a ficha completa. Fecha ao clicar fora, ao
// pressionar Esc, ou depois de escolher uma opção.
function MenuEstado({
  x,
  y,
  estadoAtual,
  aPendente,
  onEscolher,
  onFechar,
}: {
  x: number
  y: number
  estadoAtual: EstadoCliente
  aPendente: boolean
  onEscolher: (estado: EstadoCliente) => void
  onFechar: () => void
}) {
  useEffect(() => {
    window.addEventListener('mousedown', onFechar)
    function aoTeclar(e: KeyboardEvent) {
      if (e.key === 'Escape') onFechar()
    }
    window.addEventListener('keydown', aoTeclar)
    return () => {
      window.removeEventListener('mousedown', onFechar)
      window.removeEventListener('keydown', aoTeclar)
    }
  }, [onFechar])

  return (
    <div
      className="fixed z-50 min-w-40 overflow-hidden rounded-xl border border-border-subtle bg-surface py-1 shadow-pop"
      style={{ left: x, top: y }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted">Mudar estado</p>
      {(Object.keys(ESTADOS_CLIENTE) as EstadoCliente[]).map((estado) => (
        <button
          key={estado}
          type="button"
          disabled={aPendente || estado === estadoAtual}
          onClick={() => onEscolher(estado)}
          className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-foreground hover:bg-brand/[.08] disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent"
        >
          <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: ESTADOS_CLIENTE[estado].tx }} />
          {ESTADOS_CLIENTE[estado].label}
          {estado === estadoAtual && <span className="ml-auto text-[9px] text-muted">atual</span>}
        </button>
      ))}
    </div>
  )
}

// Uma data, com largura fixa — para ficar alinhada com o título da
// coluna por cima (ver CabecalhoColunas) em vez de cada linha ter o
// texto todo repetido ("em dívida desde...", "pago em...").
function ColunaData({ valor, cor }: { valor: string; cor: string }) {
  return <span className={`w-20 shrink-0 text-right ${cor}`}>{valor}</span>
}

// Título da(s) coluna(s) de data, por cima da lista — como um
// cabeçalho de tabela — para as linhas poderem mostrar só a data,
// sem repetir "em dívida desde" / "pago em" / "válido até" em cada
// uma, o que tornava a lista mais difícil de ler.
function CabecalhoColunas({ titulos }: { titulos: string[] }) {
  return (
    <div className="mt-2 flex items-center justify-end gap-3 px-3">
      {titulos.map((t) => (
        <span
          key={t}
          className="w-20 shrink-0 text-right text-[10px] font-semibold uppercase tracking-wide text-muted"
        >
          {t}
        </span>
      ))}
    </div>
  )
}

// Secção recolhida por omissão (Inativos) — não é trabalho pendente,
// só referência, por isso não precisa de estar sempre à vista. Abre
// sozinha ao pesquisar por um nome, para a pesquisa encontrar sempre
// toda a gente, esteja onde estiver.
function SeccaoColapsavel({
  titulo,
  nota,
  total,
  aberta,
  onAbrirFechar,
  children,
}: {
  titulo: string
  nota: string
  total: number
  aberta: boolean
  onAbrirFechar: () => void
  children: ReactNode
}) {
  if (total === 0) return null
  return (
    <div className="mt-6 border-t border-border-subtle pt-4">
      <button
        type="button"
        onClick={onAbrirFechar}
        className="flex items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs font-semibold uppercase tracking-wider text-muted shadow-card transition-colors hover:border-border-strong hover:bg-brand/[.06] hover:text-foreground"
      >
        {aberta ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        {titulo} ({total}) — {nota}
      </button>
      {aberta && <div className="mt-3">{children}</div>}
    </div>
  )
}

const ALTURA_LISTA = 'max-h-80 overflow-y-auto'

export default function ListaPagamentos({
  slug,
  atrasados,
  emDia,
  segurosARenovar,
  inativos,
}: {
  slug: string
  atrasados: LinhaPagamentoAtraso[]
  emDia: LinhaPagamentoAtraso[]
  segurosARenovar: LinhaSeguro[]
  inativos: LinhaInativo[]
}) {
  const router = useRouter()
  const [filtro, setFiltro] = usePesquisaGuardada()
  const ordemAtrasados = useOrdem(CAMPOS_ATRASADOS)
  const ordemEmDia = useOrdem(CAMPOS_EM_DIA)
  const [mostrarInativos, setMostrarInativos] = useState(false)
  const [menu, setMenu] = useState<{ x: number; y: number; clienteId: string; estado: EstadoCliente } | null>(null)
  const [aGuardarEstado, iniciarGuardarEstado] = useTransition()

  function abrirMenuEstado(l: { clienteId: string; estado: EstadoCliente }) {
    return (e: React.MouseEvent) => {
      e.preventDefault()
      // Larguras/alturas aproximadas do menu — nunca deixar abrir fora
      // do ecrã quando o botão direito acontece perto de uma borda.
      const x = Math.min(e.clientX, window.innerWidth - 170)
      const y = Math.min(e.clientY, window.innerHeight - 190)
      setMenu({ x, y, clienteId: l.clienteId, estado: l.estado })
    }
  }

  function escolherEstado(estado: EstadoCliente) {
    if (!menu) return
    const { clienteId } = menu
    iniciarGuardarEstado(async () => {
      const resultado = await atualizarEstadoClienteRapido({ estudioSlug: slug, id: clienteId, estado })
      setMenu(null)
      if ('error' in resultado) avisar(resultado.error)
      else router.refresh()
    })
  }

  const aPesquisar = filtro.trim().length > 0

  const { atrasadosFiltrados, emDiaFiltrados, segurosFiltrados, inativosFiltrados } = useMemo(() => {
    return {
      atrasadosFiltrados: ordenarPor(porNomeSimples(atrasados, filtro), ordemAtrasados.campo, ordemAtrasados.direcao),
      emDiaFiltrados: ordenarPor(porNomeSimples(emDia, filtro), ordemEmDia.campo, ordemEmDia.direcao),
      segurosFiltrados: [...porNomeSimples(segurosARenovar, filtro)].sort((a, b) =>
        a.dataReferencia.localeCompare(b.dataReferencia)
      ),
      inativosFiltrados: [...porNomeSimples(inativos, filtro)].sort((a, b) =>
        normalizarTexto(a.nome).localeCompare(normalizarTexto(b.nome))
      ),
    }
  }, [
    atrasados,
    emDia,
    segurosARenovar,
    inativos,
    filtro,
    ordemAtrasados.campo,
    ordemAtrasados.direcao,
    ordemEmDia.campo,
    ordemEmDia.direcao,
  ])

  const semResultados =
    atrasadosFiltrados.length === 0 &&
    emDiaFiltrados.length === 0 &&
    segurosFiltrados.length === 0 &&
    inativosFiltrados.length === 0

  return (
    <>
      {/* Resumo — o retrato do estúdio à primeira vista, antes de ler
          seja o que for em baixo. */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <CartaoResumo
          icone={TriangleAlert}
          cor="bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
          label="Por regularizar"
          valor={atrasados.length}
        />
        <CartaoResumo
          icone={ShieldAlert}
          cor="bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
          label="Seguro a renovar"
          valor={segurosARenovar.length}
        />
        <CartaoResumo
          icone={CircleCheck}
          cor="bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300"
          label="Em dia"
          valor={emDia.length}
        />
        <CartaoResumo
          icone={Archive}
          cor="bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
          label="Inativos"
          valor={inativos.length}
        />
      </div>

      <CampoPesquisa valor={filtro} aoMudar={setFiltro} placeholder="Procurar por nome…" className="mt-4" />

      {semResultados ? (
        <div className="mt-6 rounded-xl border border-dashed border-border-subtle p-8 text-center text-sm text-muted">
          {aPesquisar ? 'Nenhum cliente com esse nome.' : 'Ainda não há clientes neste estúdio.'}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="whitespace-nowrap text-xs font-semibold uppercase tracking-wider text-red-600">
                Por regularizar ({atrasadosFiltrados.length})
              </h2>
              {atrasadosFiltrados.length > 1 && (
                <SeletorOrdem
                  campos={CAMPOS_ATRASADOS}
                  campo={ordemAtrasados.campo}
                  direcao={ordemAtrasados.direcao}
                  onCampo={ordemAtrasados.mudarCampo}
                  onDirecao={ordemAtrasados.setDirecao}
                />
              )}
            </div>
            {atrasadosFiltrados.length > 0 ? (
              <>
                <CabecalhoColunas titulos={['Venceu em']} />
                <div className={`mt-1 flex flex-col overflow-hidden rounded-2xl border border-border-subtle ${ALTURA_LISTA}`}>
                  {atrasadosFiltrados.map((l, i) => (
                    <LinhaCompacta
                      key={l.clienteId}
                      href={`/painel/${slug}/pagamentos/${l.clienteId}`}
                      nome={l.nome}
                      colunas={
                        // A data sozinha, por baixo do título da coluna — sem
                        // repetir "venceu em" em todas as linhas.
                        <span className="text-right text-red-700 dark:text-red-300">
                          {l.dataReferencia ? fmt(l.dataReferencia) : 'sem pagamentos'}
                        </span>
                      }
                      corFundo="ilha bg-surface"
                      corBorda="border-t border-border-subtle"
                      primeira={i === 0}
                      onContextMenu={abrirMenuEstado(l)}
                    />
                  ))}
                </div>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted">Ninguém por regularizar.</p>
            )}
          </div>

          <div>
            <h2 className="flex min-h-[1.625rem] items-center text-xs font-semibold uppercase tracking-wider text-amber-600">
              Seguro a renovar ({segurosFiltrados.length})
            </h2>
            {segurosFiltrados.length > 0 ? (
              <>
                <CabecalhoColunas titulos={['Em dívida']} />
                <div className={`mt-1 flex flex-col overflow-hidden rounded-2xl border border-border-subtle ${ALTURA_LISTA}`}>
                  {segurosFiltrados.map((l, i) => (
                    <LinhaCompacta
                      key={`seguro-${l.clienteId}`}
                      href={`/painel/${slug}/pagamentos/${l.clienteId}`}
                      nome={l.nome}
                      colunas={
                        <ColunaData valor={fmt(l.dataReferencia)} cor="text-amber-700 dark:text-amber-300" />
                      }
                      corFundo="ilha bg-surface"
                      corBorda="border-t border-border-subtle"
                      primeira={i === 0}
                      onContextMenu={abrirMenuEstado(l)}
                    />
                  ))}
                </div>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted">Nenhum seguro a renovar.</p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                Em dia ({emDiaFiltrados.length})
              </h2>
              {emDiaFiltrados.length > 1 && (
                <SeletorOrdem
                  campos={CAMPOS_EM_DIA}
                  campo={ordemEmDia.campo}
                  direcao={ordemEmDia.direcao}
                  onCampo={ordemEmDia.mudarCampo}
                  onDirecao={ordemEmDia.setDirecao}
                />
              )}
            </div>
            {emDiaFiltrados.length > 0 ? (
              <>
                <CabecalhoColunas titulos={['Pagamento', 'Validade']} />
                <div className={`mt-1 flex flex-col overflow-hidden rounded-2xl border border-border-subtle ${ALTURA_LISTA}`}>
                {emDiaFiltrados.map((l, i) => (
                  <LinhaCompacta
                    key={l.clienteId}
                    href={`/painel/${slug}/pagamentos/${l.clienteId}`}
                    nome={l.nome}
                    colunas={
                      <>
                        <ColunaData valor={fmt(l.dataPagamento)} cor="text-teal-700 dark:text-teal-400" />
                        <ColunaData valor={fmt(l.dataReferencia)} cor="text-teal-700 dark:text-teal-400" />
                      </>
                    }
                    corFundo="ilha bg-surface hover:bg-brand/[.06]"
                    corBorda="border-t border-border-subtle"
                    primeira={i === 0}
                    onContextMenu={abrirMenuEstado(l)}
                  />
                ))}
                </div>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted">Ninguém em dia.</p>
            )}
          </div>
        </div>
      )}

      {/* Inativos: não é trabalho pendente, só referência, por isso
          fica recolhido por omissão (abre sozinho ao pesquisar por um
          nome). */}
      <SeccaoColapsavel
        titulo="Inativos"
        nota="não contam para os pendentes nem para os seguros"
        total={inativosFiltrados.length}
        aberta={mostrarInativos || aPesquisar}
        onAbrirFechar={() => setMostrarInativos((v) => !v)}
      >
        <div className={`flex flex-col overflow-hidden rounded-2xl border border-border-subtle ${ALTURA_LISTA}`}>
          {inativosFiltrados.map((l, i) => (
            <LinhaCompacta
              key={l.clienteId}
              href={`/painel/${slug}/pagamentos/${l.clienteId}`}
              nome={l.nome}
              colunas={<span className="text-muted">{l.semPagarDesdeLabel}</span>}
              corFundo="ilha bg-surface hover:bg-brand/[.06]"
              corBorda="border-t border-border-subtle"
              primeira={i === 0}
              onContextMenu={abrirMenuEstado(l)}
            />
          ))}
        </div>
      </SeccaoColapsavel>

      {menu && (
        <MenuEstado
          x={menu.x}
          y={menu.y}
          estadoAtual={menu.estado}
          aPendente={aGuardarEstado}
          onEscolher={escolherEstado}
          onFechar={() => setMenu(null)}
        />
      )}
    </>
  )
}
