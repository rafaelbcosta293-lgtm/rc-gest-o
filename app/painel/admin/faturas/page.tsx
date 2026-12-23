import { hojeEmLisboa } from '@/lib/data/hoje'
import Link from '@/components/LinkRapido'
import CabecalhoPagina from '@/components/painel/CabecalhoPagina'
import SeparadoresAdmin from '@/components/painel/SeparadoresAdmin'
import { ExternalLink } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getEstudios, filtrarPorEstudio } from '@/lib/data/estudios'
import { areaBloqueada } from '@/lib/data/gate'
import { fmt } from '@/lib/data/presencas'
import { desbloquearAdmin } from '../actions'
import PortaSenha from '@/components/PortaSenha'
import SubmitButton from '@/components/SubmitButton'
import ConfirmarAcao from '@/components/ConfirmarAcao'
import {
  listarProdutos,
  listarMetodosPagamento,
  listarSeries,
  type ProdutoZsgo,
  type MetodoPagamentoZsgo,
} from '@/lib/zsgo'
import { completarComConfig, normalizarNif, totalRascunho, type EstadoPedidoFatura, type RascunhoFatura } from '@/lib/data/faturas'
import FaturaEditor from './FaturaEditor'
import { normalizarTexto } from '@/lib/texto'
import FiltrosFaturas from './FiltrosFaturas'
import { FiltrosDaLista } from '@/components/filtros/FiltrosEscolha'
import { filtrosDoEndereco, opcoesDeFiltro, passaFiltros, type DadosFiltro, type Filtros } from '@/lib/data/filtrosFaturas'
import EmitirSelecionadas, { CaixaSelecao } from './EmitirSelecionadas'
import SincronizarNifs from './SincronizarNifs'
import {
  guardarRascunhoFatura,
  emitirPedidoFatura,
  rejeitarPedidoFatura,
  desbloquearPedidoFatura,
  emitirSelecionadas,
  rejeitarSelecionadas,
  definirMetodoPagamento,
} from './actions'

// A emissão (ação desta página) fala com o ZS Go: dá-lhe margem.
// 300: "Emitir selecionadas" emite até 40 faturas seguidas no ZS Go.
export const maxDuration = 300

type PedidoRow = {
  id: string
  estado: EstadoPedidoFatura
  rascunho: RascunhoFatura
  nota_pedido: string | null
  pedido_em: string
  resolvido_em: string | null
  motivo_rejeicao: string | null
  ultimo_erro: string | null
  zsgo_numero: string | null
  zsgo_pdf_url: string | null
  estudio_id: number
  // Pedido de um pagamento de cliente (pagamento) ou de uma venda de
  // produto / voucher (receita) — nas vendas pode não haver cliente.
  cliente_id: string | null
  pagamento: { valor: number; data_pagamento: string; metodo: string | null; anulado_em: string | null; plano: { nome: string } | null } | null
  receita: { valor: number; data: string; metodo: string | null; anulado_em: string | null; categoria: string } | null
  pedido: { nome: string } | null
}

const SEPARADORES = [
  { chave: 'pendentes', label: 'Por validar', estados: ['pendente', 'erro', 'a_emitir'] },
  { chave: 'emitidas', label: 'Emitidas', estados: ['emitida'] },
  { chave: 'rejeitadas', label: 'Rejeitadas', estados: ['rejeitada'] },
] as const

const fmtEuro = (n: number) =>
  n.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 })

export default async function AdminFaturasPage({
  searchParams,
}: {
  searchParams: Promise<{ erroSenha?: string; estudio?: string; ver?: string; ok?: string; error?: string } & Record<string, string | string[] | undefined>>
}) {
  const sp = await searchParams
  const supabase = await createClient()

  if (await areaBloqueada(supabase, 'admin')) {
    return (
      <PortaSenha
        titulo="Administração — Faturas"
        destino="/painel/admin/faturas"
        action={desbloquearAdmin}
        erro={sp.erroSenha}
      />
    )
  }

  const separador = SEPARADORES.find((s) => s.chave === sp.ver) ?? SEPARADORES[0]
  const todosEstudios = await getEstudios(supabase)
  const estudios = filtrarPorEstudio(todosEstudios, sp.estudio)
  const nomeEstudio = new Map(estudios.map((e) => [e.id, e.nome]))
  const idsEstudios = estudios.map((e) => e.id)

  const hoje = hojeEmLisboa()
  const { data: linhasMetodos } = await supabase.from('config').select('chave, valor').like('chave', 'zsgo_%')
  const configMetodos = Object.fromEntries((linhasMetodos ?? []).map((c) => [c.chave as string, (c.valor as string | null) ?? null]))
  const [{ data, error }, { data: contagens }] = await Promise.all([
    idsEstudios.length
      ? supabase
          .from('pedidos_fatura')
          .select(
            'id, estado, rascunho, nota_pedido, pedido_em, resolvido_em, motivo_rejeicao, ultimo_erro, zsgo_numero, zsgo_pdf_url, estudio_id, cliente_id, pagamento:pagamentos(valor, data_pagamento, metodo, anulado_em, plano:planos(nome)), receita:receitas_outras(valor, data, metodo, anulado_em, categoria), pedido:perfis!pedido_por(nome)'
          )
          .in('estudio_id', idsEstudios)
          .in('estado', [...separador.estados])
          .order('pedido_em', { ascending: separador.chave === 'pendentes' })
          .limit(separador.chave === 'pendentes' ? 500 : 100)
      : Promise.resolve({ data: [], error: null }),
    supabase.from('pedidos_fatura').select('estado').in('estado', ['pendente', 'erro', 'a_emitir']),
  ])
  if (error) throw new Error(error.message)
  const todosPedidos = (data ?? []) as unknown as PedidoRow[]

  // Filtros de "Por validar" (forma de pagamento, pack, mês, sem NIF; o
  // estúdio usa o ?estudio= de sempre).
  const dadosFiltro = (p: PedidoRow): DadosFiltro => {
    const r = p.rascunho
    return {
      metodo: p.pagamento?.metodo ?? p.receita?.metodo ?? null,
      pack: p.pagamento ? (p.pagamento.plano?.nome.trim() ?? null) : (p.receita?.categoria ?? null),
      mes: (p.pagamento?.data_pagamento ?? p.receita?.data ?? '').slice(0, 7) || null,
      estudioId: p.estudio_id,
      semNif: !normalizarNif(r?.cliente.nif ?? null),
    }
  }
  const filtros: Filtros = separador.chave === 'pendentes' ? filtrosDoEndereco(sp) : {}
  const opcoes = opcoesDeFiltro(todosPedidos.map(dadosFiltro))
  const pedidos = todosPedidos.filter((p) => passaFiltros(dadosFiltro(p), filtros))
  const nPendentes = contagens?.length ?? 0
  // Emitidas e Rejeitadas: filtros no ecrã (escolhas múltiplas), com os
  // mesmos dados das "Por validar".
  const nomeMesFiltro = (m: string | null) =>
    m ? new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1, 1).toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' }) : 'Sem data'
  const nomeEstudioFiltro = new Map(estudios.map((e) => [e.id, e.nome]))
  const valoresFiltroDaLista = (p: PedidoRow) => {
    const d = dadosFiltro(p)
    return {
      metodo: d.metodo ?? 'Sem método',
      pack: d.pack ?? 'Sem pack',
      mes: nomeMesFiltro(d.mes),
      estudio: nomeEstudioFiltro.get(d.estudioId ?? -1) ?? '—',
      nif: d.semNif ? 'Sem contribuinte' : 'Com contribuinte',
    }
  }
  const gruposDaLista = (() => {
    const v = todosPedidos.map(valoresFiltroDaLista)
    const de = (k: keyof (typeof v)[number]) => [...new Set(v.map((x) => x[k]))].sort((a, b) => a.localeCompare(b, 'pt')).map((x) => ({ valor: x, nome: x }))
    return [
      { chave: 'metodo', rotulo: 'Pagamento', opcoes: de('metodo') },
      { chave: 'pack', rotulo: 'Pack', opcoes: de('pack') },
      ...(estudios.length > 1 ? [{ chave: 'estudio', rotulo: 'Estúdio', opcoes: de('estudio') }] : []),
      { chave: 'mes', rotulo: 'Mês', opcoes: de('mes') },
      { chave: 'nif', rotulo: 'Contribuinte', opcoes: de('nif') },
    ]
  })()

  // Artigos e métodos de pagamento vêm do ZS Go — só são precisos para
  // editar pedidos por validar. Se a ligação falhar, o editor continua a
  // funcionar com campos de texto e mostra-se o erro. A série (só para
  // mostrar qual vai ser usada — sem ela a frase fica sem nomear a série,
  // não vale a pena rebentar a página) é sempre pedida; corre-se as duas
  // chamadas ao ZS Go em paralelo, nunca uma à espera da outra.
  let produtos: ProdutoZsgo[] | null = null
  let metodos: MetodoPagamentoZsgo[] | null = null
  let erroLigacao: string | null = null

  const precisaProdutosEMetodos = separador.chave === 'pendentes' && pedidos.length > 0
  const [produtosEMetodos, series] = await Promise.all([
    precisaProdutosEMetodos
      ? Promise.all([listarProdutos(), listarMetodosPagamento()]).catch((e) => {
          erroLigacao = e instanceof Error ? e.message : 'Erro desconhecido.'
          return null
        })
      : Promise.resolve(null),
    listarSeries().catch(() => [] as string[]),
  ])
  if (produtosEMetodos) {
    ;[produtos, metodos] = produtosEMetodos
  }


  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <CabecalhoPagina titulo="Faturação" separadores={<SeparadoresAdmin grupo="faturacao" ativo={separador.chave} estudio={sp.estudio} contagens={{ pendentes: nPendentes }} />} dados={series.length > 0 ? `Série ${series.join(', ')}` : undefined} />

      <SincronizarNifs />


      {sp.ok && (
        <p className="mt-4 rounded-md bg-teal-50 dark:bg-teal-950 px-3 py-2 text-sm text-teal-700 dark:text-teal-300">{sp.ok}</p>
      )}
      {sp.error && (
        <p className="mt-4 rounded-md bg-red-50 dark:bg-red-950 px-3 py-2 text-sm text-red-700 dark:text-red-300">{sp.error}</p>
      )}
      {erroLigacao && (
        <p className="mt-4 rounded-md bg-amber-50 dark:bg-amber-950 px-3 py-2 text-sm text-amber-700 dark:text-amber-300">
          Não foi possível ler os artigos/métodos do ZS Go: {erroLigacao}
        </p>
      )}

      {separador.chave === 'pendentes' && todosPedidos.length > 0 && (
        <FiltrosFaturas
          metodos={opcoes.metodos}
          packs={opcoes.packs}
          meses={opcoes.meses}
          estudios={estudios.map((e) => ({ id: e.id, nome: e.nome }))}
          visiveis={pedidos.length}
          total={todosPedidos.length}
        />
      )}

      {separador.chave !== 'pendentes' && todosPedidos.length > 0 && (
        <FiltrosDaLista lista="faturas" grupos={gruposDaLista} procurar="Procurar nome, NIF, número…" />
      )}

      {todosPedidos.length > 0 && pedidos.length === 0 && (
        <div className="mt-6 rounded-xl border border-dashed border-border-subtle p-8 text-center text-sm text-muted">Nenhuma fatura com estes filtros.</div>
      )}

      {todosPedidos.length === 0 && (
        <div className="mt-6 rounded-xl border border-dashed border-border-subtle p-8 text-center text-sm text-muted">
          {separador.chave === 'pendentes' ? 'Não há pedidos de fatura por validar.' : 'Nada para mostrar.'}
        </div>
      )}

      <div data-lista="faturas" className="mt-6 flex flex-col gap-3">
        {pedidos.map((p) => {
          const r = p.rascunho ? completarComConfig(p.rascunho, configMetodos) : p.rascunho
          const valorPago = Number(p.pagamento?.valor ?? p.receita?.valor ?? 0)
          const dataPaga = p.pagamento?.data_pagamento ?? p.receita?.data ?? null
          const metodoPago = p.pagamento?.metodo ?? p.receita?.metodo ?? null
          const anulado = p.pagamento?.anulado_em ?? p.receita?.anulado_em ?? null
          const slugEstudio = estudios.find((e) => e.id === p.estudio_id)?.slug ?? ''
          const cabecalho = (
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              {p.cliente_id ? (
                <Link href={`/painel/${slugEstudio}/pagamentos/${p.cliente_id}`} className="text-base font-semibold text-foreground hover:underline">
                  {r.cliente.nome}
                </Link>
              ) : (
                <span className="text-base font-semibold text-foreground">{r.cliente.nome}</span>
              )}
              {p.receita && (
                <span className="rounded-full bg-violet-50 dark:bg-violet-950 px-2 py-0.5 text-[11px] font-semibold text-violet-800 dark:text-violet-200">
                  {p.receita.categoria === 'Voucher' ? 'Voucher' : `Venda · ${p.receita.categoria}`}
                  {p.cliente_id ? '' : ' · não é cliente'}
                </span>
              )}
              <span className="text-xs text-muted">{nomeEstudio.get(p.estudio_id)}</span>
              <span className="text-xs text-muted">
                pago {dataPaga ? fmt(dataPaga) : '—'} · {fmtEuro(valorPago)}
                {metodoPago ? ` · ${metodoPago}` : ''}
              </span>
              <span className="text-xs text-muted">
                pedido por {p.pedido?.nome ?? '—'} em {fmt(p.pedido_em.slice(0, 10))}
              </span>
            </div>
          )

          if (separador.chave !== 'pendentes') {
            return (
              <div key={p.id} id={`pedido-${p.id}`} className="rounded-2xl border border-border-subtle bg-surface p-3 shadow-card">
                {cabecalho}
                <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
                  <span className="font-mono">{fmtEuro(totalRascunho(r))}</span>
                  {p.estado === 'emitida' ? (
                    <>
                      <span className="font-semibold text-teal-700 dark:text-teal-400">{p.zsgo_numero ?? 'Emitida'}</span>
                      {p.zsgo_pdf_url && (
                        <a
                          href={p.zsgo_pdf_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-muted underline hover:text-foreground"
                        >
                          PDF <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      {p.ultimo_erro && <span className="text-xs text-amber-700 dark:text-amber-400">Aviso: {p.ultimo_erro}</span>}
                    </>
                  ) : (
                    <span className="text-xs text-red-700 dark:text-red-400">
                      Rejeitado{p.motivo_rejeicao ? `: ${p.motivo_rejeicao}` : ''}
                    </span>
                  )}
                  {p.resolvido_em && <span className="text-xs text-muted">em {fmt(p.resolvido_em.slice(0, 10))}</span>}
                </div>
              </div>
            )
          }

          // Texto onde a pesquisa procura (nome, NIF, linhas, método,
          // estúdio), sem acentos nem maiúsculas.
          const textoPesquisa = normalizarTexto(
            [r.cliente.nome, r.cliente.nif, metodoPago, nomeEstudio.get(p.estudio_id), p.receita?.categoria, ...r.linhas.map((l) => l.descricao)]
              .filter(Boolean)
              .join(' ')
          )
          return (
            <div
              key={p.id}
              id={`pedido-${p.id}`}
              data-pesquisa={`${textoPesquisa} ${p.zsgo_numero ?? ''}`}
              data-linha
              {...Object.fromEntries(Object.entries(valoresFiltroDaLista(p)).map(([k, v]) => [`data-f-${k}`, v]))}
              className="rounded-2xl border border-border-subtle bg-surface p-3 shadow-card"
            >
              {p.estado === 'a_emitir' ? (
                cabecalho
              ) : (
                <div className="flex items-start gap-2.5">
                  <span className="pt-1">
                    <CaixaSelecao id={p.id} nome={r.cliente.nome} />
                  </span>
                  <div className="min-w-0 flex-1">{cabecalho}</div>
                </div>
              )}
              {p.nota_pedido && <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">Nota da equipa: {p.nota_pedido}</p>}
              {anulado && (
                <p className="mt-2 rounded-md bg-red-50 dark:bg-red-950 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                  Atenção: {p.receita ? 'esta venda foi anulada' : 'este pagamento foi anulado'}
                  {p.estado === 'emitida' ? ' depois de a fatura sair: emita uma nota de crédito no ZS Go.' : ' depois do pedido.'}
                </p>
              )}
              {!metodoPago && p.estado !== 'a_emitir' && !anulado && (
                <form action={definirMetodoPagamento} className="mt-2 flex flex-wrap items-center gap-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                  <input type="hidden" name="id" value={p.id} />
                  <span className="font-semibold">Pagamento sem forma de pagamento.</span>
                  <select name="metodo" required defaultValue="" aria-label="Forma de pagamento" className="rounded-md border border-amber-300 bg-white px-2 py-1 text-xs text-zinc-900">
                    <option value="" disabled>Escolher…</option>
                    {['Numerário', 'Multibanco', 'MB Way', 'Transferência'].map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                  <SubmitButton className="rounded-full bg-amber-600 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-700">Gravar</SubmitButton>
                </form>
              )}
              {p.estado === 'erro' && p.ultimo_erro && (
                <p className="mt-2 rounded-md bg-red-50 dark:bg-red-950 px-3 py-2 text-xs text-red-700 dark:text-red-300">Última tentativa falhou: {p.ultimo_erro}</p>
              )}

              {p.estado === 'a_emitir' ? (
                <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-amber-700 dark:text-amber-300">
                  A emitir no ZS Go… Se ficar preso aqui, confirma no ZS Go se a fatura foi criada.
                  <form action={desbloquearPedidoFatura}>
                    <input type="hidden" name="id" value={p.id} />
                    <SubmitButton className="rounded-full border border-border-strong px-3 py-1 text-xs font-semibold">
                      Desbloquear
                    </SubmitButton>
                  </form>
                </div>
              ) : (
                <>
                  <div className="mt-2">
                    <FaturaEditor
                      id={p.id}
                      rascunho={r}
                      valorPago={valorPago}
                      produtos={produtos}
                      metodos={metodos}
                      guardarAction={guardarRascunhoFatura}
                      emitirAction={emitirPedidoFatura}
                      hoje={hoje}
                    />
                  </div>
                  <ConfirmarAcao
                    action={rejeitarPedidoFatura}
                    confirmacao={`Rejeitar o pedido de fatura de ${r.cliente.nome}? Não é emitida nenhuma fatura.`}
                    className="mt-1 flex flex-wrap items-center gap-1.5"
                  >
                    <input type="hidden" name="id" value={p.id} />
                    <input
                      name="motivo"
                      placeholder="Motivo (opcional, a equipa vê)"
                      className="w-56 rounded-lg border border-border-subtle bg-surface px-2 py-0.5 text-xs outline-none focus:border-brand"
                    />
                    <SubmitButton
                      pendingText="…"
                      className="rounded-full border border-red-300 dark:border-red-800 px-2.5 py-1 text-xs font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950"
                    >
                      Rejeitar
                    </SubmitButton>
                  </ConfirmarAcao>
                </>
              )}
            </div>
          )
        })}
      </div>
      {separador.chave === 'pendentes' && pedidos.length > 0 && <EmitirSelecionadas action={emitirSelecionadas} rejeitarAction={rejeitarSelecionadas} />}
    </div>
  )
}
