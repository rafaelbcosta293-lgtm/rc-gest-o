import Link from '@/components/LinkRapido'
import { AlertCircle, CheckCircle2, Pencil, Plus } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { areaBloqueada } from '@/lib/data/gate'
import { getEstudios } from '@/lib/data/estudios'
import PortaSenha from '@/components/PortaSenha'
import SubmitButton from '@/components/SubmitButton'
import ApagarComConfirmacao from '@/components/ApagarComConfirmacao'
import Ajuda from '@/components/Ajuda'
import { ESTILO_EM_ATRASO, ESTILO_PAGO, ESTILO_POR_PAGAR } from '@/lib/estiloEstado'
import {
  agruparPorCategoria,
  CATEGORIAS_SUGERIDAS,
  COLUNAS_PRODUTO,
  diasDesde,
  estadoDoProduto,
  formatarQuantidade,
  numero,
  UNIDADES_SUGERIDAS,
  type EstadoProduto,
  type ProdutoInventario,
} from '@/lib/data/inventario'
import { desbloquearCoordenacao } from '../actions'
import { apagarProduto, criarProduto, editarProduto, guardarLista } from './actions'
import BarraGuardar from './BarraGuardar'

const ROTA = '/painel/coordenacao/inventario'

const CAMPO = 'campo'
const BOTAO = 'botao botao-primario'
// Campo dentro da linha: discreto até se lhe tocar; fica dourado quando mudou.
const CAMPO_LINHA =
  'rounded-md border border-transparent bg-foreground/[.04] px-2 py-1 text-right text-sm font-semibold tabular-nums text-foreground outline-none hover:border-border-subtle focus:border-brand focus:bg-surface focus-visible:ring-2 focus-visible:ring-brand/40 data-[mudou]:border-brand data-[mudou]:bg-brand/10'

const ROTULO_ESTADO: Record<EstadoProduto, { texto: string; classe: string }> = {
  ok: { texto: 'Ok', classe: ESTILO_PAGO },
  a_terminar: { texto: 'A terminar', classe: ESTILO_POR_PAGAR },
  esgotado: { texto: 'Esgotado', classe: ESTILO_EM_ATRASO },
}

const MENSAGEM_OK: Record<string, string> = {
  adicionado: 'Produto adicionado.',
  guardado: 'Produto guardado.',
  apagado: 'Produto apagado.',
}

type Parametros = { estudio?: string; filtro?: string; ok?: string; n?: string; error?: string; erroSenha?: string }

export default async function InventarioPage({ searchParams }: { searchParams: Promise<Parametros> }) {
  const sp = await searchParams
  const supabase = await createClient()
  if (await areaBloqueada(supabase, 'coordenacao')) {
    return <PortaSenha titulo="Coordenação — Inventário" destino={ROTA} action={desbloquearCoordenacao} erro={sp.erroSenha} />
  }

  const estudios = await getEstudios(supabase)
  const estudio = estudios.find((e) => String(e.id) === sp.estudio) ?? estudios[0]
  if (!estudio) return null

  const { data, error } = await supabase.from('inventario_produtos').select(COLUNAS_PRODUTO).eq('estudio_id', estudio.id)
  if (error) throw new Error(error.message)
  const todos: ProdutoInventario[] = (data ?? []).map((p) => ({ ...p, quantidade: numero(p.quantidade), minimo: numero(p.minimo) }))

  const estado = (p: ProdutoInventario) => estadoDoProduto(p.quantidade, p.minimo)
  const esgotados = todos.filter((p) => estado(p) === 'esgotado').length
  const aTerminar = todos.filter((p) => estado(p) === 'a_terminar').length
  const contagens = todos.map((p) => p.contado_em).filter((d): d is string => !!d).sort()
  const ultimaContagem = contagens.at(-1) ?? null
  const dias = diasDesde(ultimaContagem)

  const filtro = sp.filtro === 'alerta' || sp.filtro === 'ok' ? sp.filtro : null
  const visiveis = todos.filter((p) => (filtro === 'alerta' ? estado(p) !== 'ok' : filtro === 'ok' ? estado(p) === 'ok' : true))
  const grupos = agruparPorCategoria(visiveis)
  const categorias = [...new Set([...CATEGORIAS_SUGERIDAS, ...todos.map((p) => p.categoria)])].sort((a, b) => a.localeCompare(b, 'pt'))
  const url = (extra: Record<string, string>) => `${ROTA}?${new URLSearchParams({ estudio: String(estudio.id), ...extra })}`

  const okMsg = sp.ok === 'lista' ? `Guardado (${Number(sp.n) || 0} ${Number(sp.n) === 1 ? 'produto' : 'produtos'}).` : sp.ok ? MENSAGEM_OK[sp.ok] : null
  const chip = (ativo: boolean) =>
    `inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium tabular-nums ${ativo ? 'bg-foreground text-background' : 'bg-foreground/[.06] text-foreground hover:bg-foreground/[.1]'}`

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.022em] text-foreground sm:text-[28px]">Inventário</h1>
          <p className="mt-1 text-[13px] text-muted tabular-nums">
            {todos.length} produtos
            {dias !== null && <> · última contagem {dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`}</>}
          </p>
        </div>
        <nav aria-label="Estúdio" className="segmentado">
          {estudios.map((e) => (
            <Link
              key={e.id}
              href={`${ROTA}?estudio=${e.id}`}
              aria-current={e.id === estudio.id ? 'page' : undefined}
            >
              {e.nome}
            </Link>
          ))}
        </nav>
      </div>

      {sp.error && (
        <p role="alert" className="aviso aviso-erro mt-3">
          <AlertCircle aria-hidden />
          {sp.error}
        </p>
      )}
      {okMsg && (
        <p role="status" className="aviso aviso-sucesso mt-3">
          <CheckCircle2 aria-hidden />
          {okMsg}
        </p>
      )}

      {todos.length > 0 && (
        <nav aria-label="Filtrar" className="mt-4 flex flex-wrap gap-1.5">
          <Link href={url({})} className={chip(filtro === null)}>Todos {todos.length}</Link>
          <Link href={url({ filtro: 'alerta' })} className={chip(filtro === 'alerta')}>
            <span className="h-2 w-2 rounded-full bg-erro-cheio" aria-hidden /> Esgotados {esgotados}
            <span className="ml-1 h-2 w-2 rounded-full bg-brand" aria-hidden /> A terminar {aTerminar}
          </Link>
          <Link href={url({ filtro: 'ok' })} className={chip(filtro === 'ok')}>Com stock {todos.length - esgotados - aTerminar}</Link>
        </nav>
      )}

      <datalist id="inv-categorias">{categorias.map((c) => <option key={c} value={c} />)}</datalist>
      <datalist id="inv-unidades">{UNIDADES_SUGERIDAS.map((u) => <option key={u} value={u} />)}</datalist>
      {/* Formulário da lista: os campos das linhas ligam-se a ele com form=. */}
      <form id="inv-lista" action={guardarLista}>
        <input type="hidden" name="estudio_id" value={estudio.id} />
      </form>

      <div className="cartao mt-3 overflow-hidden p-0 sm:p-0">
        {todos.length > 0 && (
          <div className="hidden grid-cols-[1fr_6.5rem_5.5rem_6rem_2rem] items-center gap-3 border-b border-border-subtle px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted sm:grid">
            <span>Produto</span>
            <span className="text-right">Quantidade</span>
            <span className="text-right">Avisar com</span>
            <span className="text-center">Estado</span>
            <span />
          </div>
        )}

        {todos.length > 0 && visiveis.length === 0 && <p className="px-4 py-6 text-center text-sm text-muted">Nada nesta lista.</p>}

        {grupos.map((g) => (
          <section key={g.categoria}>
            <h2 className="bg-foreground/[.03] px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">{g.categoria}</h2>
            <ul className="divide-y divide-border-subtle">
              {g.produtos.map((p) => {
                const e = ROTULO_ESTADO[estado(p)]
                const qtd = formatarQuantidade(p.quantidade).replace(',', '.')
                const min = formatarQuantidade(p.minimo).replace(',', '.')
                return (
                  <li key={p.id}>
                    {/* O lápis liga/desliga o painel de edição (sem JavaScript). */}
                    <input type="checkbox" id={`ed-${p.id}`} className="peer sr-only" />
                    <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-3 gap-y-1 px-4 py-2 peer-focus-visible:[&_.lapis]:ring-2 peer-focus-visible:[&_.lapis]:ring-brand sm:grid-cols-[1fr_6.5rem_5.5rem_6rem_2rem]">
                        <div className="order-1 col-span-3 min-w-0 sm:order-none sm:col-span-1">
                          <p className="truncate text-sm font-medium text-foreground">{p.nome}</p>
                          {p.notas && <p className="truncate text-xs text-muted">{p.notas}</p>}
                        </div>
                        <label className="order-3 col-span-2 flex items-center gap-1.5 text-xs text-muted sm:order-none sm:col-span-1 sm:justify-end">
                          <span className="sm:hidden">Qtd.</span>
                          <input
                            form="inv-lista"
                            name={`q_${p.id}`}
                            defaultValue={qtd}
                            inputMode="decimal"
                            aria-label={`Quantidade de ${p.nome}`}
                            className={`${CAMPO_LINHA} w-16`}
                          />
                          <span className="w-11 truncate sm:w-9">{p.unidade}</span>
                        </label>
                        <label className="order-4 flex items-center justify-end gap-1.5 text-xs text-muted sm:order-none">
                          <span className="sm:hidden">Avisar</span>
                          <input
                            form="inv-lista"
                            name={`m_${p.id}`}
                            defaultValue={min}
                            inputMode="decimal"
                            aria-label={`Avisar com, ${p.nome}`}
                            className={`${CAMPO_LINHA} w-14`}
                          />
                        </label>
                        <span className={`pilula order-2 justify-self-end sm:order-none sm:justify-self-center ${e.classe}`}>{e.texto}</span>
                        <label
                          htmlFor={`ed-${p.id}`}
                          aria-label={`Editar ${p.nome}`}
                          className="lapis order-5 flex h-8 w-8 sm:order-none cursor-pointer items-center justify-center justify-self-end rounded-full text-muted hover:bg-foreground/[.06] hover:text-foreground"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </label>
                      </div>
                      <div className="hidden flex-wrap items-end gap-2 border-t border-dashed border-border-subtle bg-foreground/[.02] px-4 py-3 peer-checked:flex">
                        <form action={editarProduto} className="grid flex-1 gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]">
                          <input type="hidden" name="estudio_id" value={estudio.id} />
                          <input type="hidden" name="id" value={p.id} />
                          <input name="nome" required maxLength={80} defaultValue={p.nome} aria-label="Nome" className={CAMPO} />
                          <input name="categoria" list="inv-categorias" maxLength={40} defaultValue={p.categoria} aria-label="Categoria" className={CAMPO} />
                          <input name="unidade" list="inv-unidades" maxLength={15} defaultValue={p.unidade} aria-label="Unidade" className={CAMPO} />
                          <SubmitButton className={BOTAO} pendingText="A guardar…">Guardar</SubmitButton>
                          <input name="notas" maxLength={300} defaultValue={p.notas ?? ''} placeholder="Notas (ex.: onde comprar)" aria-label="Notas" className={`${CAMPO} sm:col-span-4`} />
                        </form>
                        <ApagarComConfirmacao
                          action={apagarProduto}
                          confirmacao={`Apagar "${p.nome}" do inventário de ${estudio.nome}? O histórico deste produto também é apagado.`}
                          campos={{ estudio_id: String(estudio.id), id: p.id }}
                          className="botao botao-perigo-suave botao-pequeno"
                        >
                          Apagar
                        </ApagarComConfirmacao>
                      </div>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}

        {/* Linha para acrescentar, no fim da lista. */}
        <details className="abre-suave border-t border-border-subtle" open={todos.length === 0}>
          <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-sm font-medium text-accent hover:bg-foreground/[.03] [&::-webkit-details-marker]:hidden">
            <Plus className="h-4 w-4" /> Adicionar produto
          </summary>
          <form action={criarProduto} className="grid gap-2 border-t border-dashed border-border-subtle bg-foreground/[.02] px-4 py-3 sm:grid-cols-[2fr_1fr_1fr_5.5rem_5.5rem_auto]">
            <input type="hidden" name="estudio_id" value={estudio.id} />
            <input name="nome" required maxLength={80} placeholder="Nome (ex.: Rolos de papel)" aria-label="Nome" className={CAMPO} />
            <input name="categoria" list="inv-categorias" maxLength={40} placeholder="Categoria" aria-label="Categoria" className={CAMPO} />
            <input name="unidade" list="inv-unidades" maxLength={15} placeholder="Unidade" aria-label="Unidade" className={CAMPO} />
            <input name="quantidade" inputMode="decimal" required placeholder="Qtd." aria-label="Quantidade atual" className={`${CAMPO} tabular-nums`} />
            <input name="minimo" inputMode="decimal" required placeholder="Avisar com" aria-label="Avisar com" className={`${CAMPO} tabular-nums`} />
            <SubmitButton className={BOTAO} pendingText="A adicionar…">Adicionar</SubmitButton>
            <input name="notas" maxLength={300} placeholder="Notas (opcional)" aria-label="Notas" className={`${CAMPO} sm:col-span-6`} />
          </form>
        </details>
      </div>

      <BarraGuardar formId="inv-lista" />

      <Ajuda className="mt-4">
        Escreva a quantidade que existe e o número com que quer ser avisado; carregue em Guardar para gravar todas as linhas mudadas. Quando a quantidade chega
        ao &quot;Avisar com&quot; (ou abaixo), aparece um alerta em Alertas e o número no menu Inventário; fecha-se sozinho quando o produto é reposto. Toque no
        lápis para mudar o nome, a categoria, a unidade ou as notas.
      </Ajuda>
    </div>
  )
}
