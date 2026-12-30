import Link from '@/components/LinkRapido'
import { AlertCircle, CalendarClock, CheckCircle2, Pencil, Plus } from 'lucide-react'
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
  type EstadoProduto,
  type ProdutoInventario,
} from '@/lib/data/inventario'
import { desbloquearCoordenacao } from '../actions'
import { apagarAgenda, apagarProduto, criarProduto, editarProduto, guardarAgenda, guardarLista } from './actions'
import {
  contagemEmFalta,
  dataPorExtenso,
  datasDaContagem,
  descreverAgenda,
  NOMES_DIA_SEMANA,
  NOMES_ORDEM,
  OPCOES_MESES,
  UNIDADES,
  type AgendaInventario,
} from '@/lib/data/inventarioAgenda'
import { hojeEmLisboa } from '@/lib/data/hoje'
import BarraGuardar from '@/components/BarraGuardar'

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
  agenda: 'Calendário da contagem guardado.',
  agenda_apagada: 'Calendário da contagem retirado.',
}

// Escolha da unidade: a lista fixa e, se um produto antigo tiver outra, essa também.
function EscolherUnidade({ atual }: { atual?: string }) {
  const opcoes = atual && !UNIDADES.includes(atual) ? [atual, ...UNIDADES] : UNIDADES
  return (
    <select name="unidade" defaultValue={atual ?? 'un.'} aria-label="Unidade" className={CAMPO}>
      {opcoes.map((u) => (
        <option key={u} value={u}>
          {u}
        </option>
      ))}
    </select>
  )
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

  const [{ data, error }, { data: agendaData }, { data: contagensData }] = await Promise.all([
    supabase
      .from('inventario_produtos')
      .select(`${COLUNAS_PRODUTO}, contador:perfis!inventario_produtos_contado_por_fkey(nome)`)
      .eq('estudio_id', estudio.id),
    supabase.from('inventario_agenda').select('estudio_id, meses, regra, dia, ordem, dia_semana, desde').eq('estudio_id', estudio.id).maybeSingle(),
    supabase
      .from('inventario_contagens')
      .select('id, feito_em, completa, produtos, observacoes, quem:perfis!inventario_contagens_feito_por_fkey(nome)')
      .eq('estudio_id', estudio.id)
      .order('feito_em', { ascending: false })
      .limit(6),
  ])
  if (error) throw new Error(error.message)
  const agenda = (agendaData ?? null) as AgendaInventario | null
  const hoje = hojeEmLisboa()
  type Contagem = { id: string; feito_em: string; completa: boolean; produtos: number; observacoes: string | null; quem: { nome: string } | { nome: string }[] | null }
  const contagens = (contagensData ?? []) as unknown as Contagem[]
  const ultimaCompleta = contagens.find((c) => c.completa)?.feito_em ?? null
  const devida = agenda ? contagemEmFalta(agenda, hoje, ultimaCompleta) : null
  const proxima = agenda ? datasDaContagem(agenda, hoje).proxima : null
  const primeiroNome = (q: Contagem['quem']) => (Array.isArray(q) ? q[0] : q)?.nome?.trim().split(/\s+/)[0] ?? null
  const mesSeguinte = (() => {
    const [a, m] = hoje.split('-').map(Number)
    return m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, '0')}`
  })()
  type ComContador = ProdutoInventario & { contador: { nome: string } | { nome: string }[] | null }
  const quemContou = (p: ProdutoInventario & { contador?: ComContador["contador"] }) => {
    const c = Array.isArray(p.contador) ? p.contador[0] : p.contador
    return c?.nome?.trim().split(/\s+/)[0] ?? null
  }
  const todos: ComContador[] = ((data ?? []) as unknown as ComContador[]).map((p) => ({ ...p, quantidade: numero(p.quantidade), minimo: numero(p.minimo) }))
  const outrosEstudios = estudios.filter((e) => e.id !== estudio.id)

  // Os produtos ainda por contar ficam fora dos avisos e dos números.
  const estado = (p: ProdutoInventario): EstadoProduto | 'por_contar' => (p.contado_em ? estadoDoProduto(p.quantidade, p.minimo) : 'por_contar')
  const esgotados = todos.filter((p) => estado(p) === 'esgotado').length
  const aTerminar = todos.filter((p) => estado(p) === 'a_terminar').length
  const ultimo = todos.filter((p) => p.contado_em).sort((a, b) => b.contado_em!.localeCompare(a.contado_em!))[0] ?? null
  const dias = diasDesde(ultimo?.contado_em ?? null)
  const porContar = todos.filter((p) => !p.contado_em).length
  const quando = (d: number | null) => (d === null ? '' : d === 0 ? 'hoje' : d === 1 ? 'ontem' : `há ${d} dias`)

  const filtro = sp.filtro === 'alerta' || sp.filtro === 'ok' ? sp.filtro : null
  const visiveis = todos.filter((p) => (filtro === 'alerta' ? estado(p) === 'esgotado' || estado(p) === 'a_terminar' : filtro === 'ok' ? estado(p) === 'ok' : true))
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
            {ultimo && dias !== null && (
              <>
                {' '}· última contagem {quando(dias)}
                {quemContou(ultimo) && <> por {quemContou(ultimo)}</>}
              </>
            )}
            {porContar > 0 && <> · {porContar} por contar</>}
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
          <Link href={url({ filtro: 'ok' })} className={chip(filtro === 'ok')}>Com stock {todos.length - esgotados - aTerminar - porContar}</Link>
        </nav>
      )}

      <datalist id="inv-categorias">{categorias.map((c) => <option key={c} value={c} />)}</datalist>

      {/* Quando se conta: aparece no estúdio e abre um alerta no dia marcado. */}
      <details className="cartao abre-suave mt-3 p-0 sm:p-0" open={!agenda}>
        <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
          <CalendarClock className="h-4 w-4 shrink-0 text-muted" aria-hidden />
          <span className="min-w-0 flex-1 text-sm">
            {agenda ? (
              <>
                <span className="font-medium text-foreground">{descreverAgenda(agenda)}</span>
                <span className="block text-xs text-muted">
                  {devida ? <>Contagem de {dataPorExtenso(devida)} ainda por fazer</> : <>Próxima: {proxima && dataPorExtenso(proxima)}</>}
                </span>
              </>
            ) : (
              <span className="font-medium text-foreground">Marcar quando se conta</span>
            )}
          </span>
          {devida && <span className={`pilula ${ESTILO_POR_PAGAR}`}>Por contar</span>}
          <span className="text-xs font-medium text-accent">{agenda ? 'Mudar' : ''}</span>
        </summary>
        <div className="border-t border-dashed border-border-subtle bg-foreground/[.02] px-4 py-3">
          <form action={guardarAgenda} className="grid gap-3 text-sm text-foreground">
            <input type="hidden" name="estudio_id" value={estudio.id} />
            <div className="flex flex-wrap items-center gap-2">
              <select name="meses" defaultValue={agenda?.meses ?? 3} aria-label="De quanto em quanto tempo" className={CAMPO}>
                {OPCOES_MESES.map((o) => (
                  <option key={o.valor} value={o.valor}>
                    {o.texto}
                  </option>
                ))}
              </select>
              <span className="text-muted">a começar em</span>
              <input type="month" name="desde" required defaultValue={agenda?.desde.slice(0, 7) ?? mesSeguinte} aria-label="Mês da primeira contagem" className={CAMPO} />
            </div>
            <label className="flex flex-wrap items-center gap-2">
              <input type="radio" name="regra" value="semana" defaultChecked={agenda?.regra !== 'dia'} />
              Na
              <select name="ordem" defaultValue={agenda?.ordem ?? 1} aria-label="Semana do mês" className={CAMPO}>
                {[1, 2, 3, 4, 5].map((o) => (
                  <option key={o} value={o}>
                    {NOMES_ORDEM[o]}
                  </option>
                ))}
              </select>
              <select name="dia_semana" defaultValue={agenda?.dia_semana ?? 1} aria-label="Dia da semana" className={CAMPO}>
                {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                  <option key={d} value={d}>
                    {NOMES_DIA_SEMANA[d]}
                  </option>
                ))}
              </select>
              do mês
            </label>
            <label className="flex flex-wrap items-center gap-2">
              <input type="radio" name="regra" value="dia" defaultChecked={agenda?.regra === 'dia'} />
              Ao dia
              <input name="dia" type="number" min={1} max={28} defaultValue={agenda?.dia ?? 1} aria-label="Dia do mês" className={`${CAMPO} w-20 tabular-nums`} />
              do mês
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <SubmitButton className={BOTAO} pendingText="A guardar…">
                Guardar
              </SubmitButton>
            </div>
          </form>
          {agenda && (
            <ApagarComConfirmacao
              action={apagarAgenda}
              confirmacao={`Deixar de marcar a contagem do inventário de ${estudio.nome}? Deixa de aparecer o alerta no estúdio.`}
              campos={{ estudio_id: String(estudio.id) }}
              className="botao botao-perigo-suave botao-pequeno mt-2"
            >
              Tirar o calendário
            </ApagarComConfirmacao>
          )}
        </div>
      </details>
      {/* Formulário da lista: os campos das linhas ligam-se a ele com form=. */}
      <form id="inv-lista" action={guardarLista}>
        <input type="hidden" name="estudio_id" value={estudio.id} />
      </form>

      <div className="cartao mt-3 overflow-hidden p-0 sm:p-0">
        {todos.length > 0 && (
          <div className="hidden grid-cols-[1fr_6.5rem_5.5rem_6rem_2rem] items-center gap-3 border-b border-border-subtle px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted sm:grid">
            <span>Produto</span>
            <span className="text-right">Contado</span>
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
                const est = estado(p)
                const e = est === 'por_contar' ? { texto: 'Por contar', classe: 'bg-foreground/[.06] text-muted' } : ROTULO_ESTADO[est]
                const quem = quemContou(p)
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
                        <div className="order-3 col-span-2 text-xs text-muted sm:order-none sm:col-span-1 sm:text-right" title={p.contado_em ? `Contado ${quando(diasDesde(p.contado_em))}${quem ? ` por ${quem}` : ''}` : 'Ainda não foi contado no estúdio'}>
                          <span className="sm:hidden">Contado: </span>
                          {p.contado_em ? (
                            <>
                              <span className="text-sm font-semibold tabular-nums text-foreground">{formatarQuantidade(p.quantidade)}</span> {p.unidade}
                              <span className="block text-[11px]">{quando(diasDesde(p.contado_em))}{quem && <> · {quem}</>}</span>
                            </>
                          ) : (
                            '—'
                          )}
                        </div>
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
                          <EscolherUnidade atual={p.unidade} />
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
            <EscolherUnidade />
            <input name="quantidade" inputMode="decimal" placeholder="Qtd. (opcional)" aria-label="Quantidade atual (opcional)" className={`${CAMPO} tabular-nums`} />
            <input name="minimo" inputMode="decimal" required placeholder="Avisar com" aria-label="Avisar com" className={`${CAMPO} tabular-nums`} />
            <SubmitButton className={BOTAO} pendingText="A adicionar…">Adicionar</SubmitButton>
            <input name="notas" maxLength={300} placeholder="Notas (opcional)" aria-label="Notas" className={`${CAMPO} sm:col-span-6`} />
            {outrosEstudios.length > 0 && (
              <div className="flex flex-wrap gap-3 text-sm text-foreground sm:col-span-6">
                {outrosEstudios.map((o) => (
                  <label key={o.id} className="inline-flex items-center gap-2">
                    <input type="checkbox" name="tambem_em" value={o.id} defaultChecked />
                    Criar também em {o.nome}
                  </label>
                ))}
              </div>
            )}
          </form>
        </details>
      </div>

      <BarraGuardar formId="inv-lista" />

      {contagens.length > 0 && (
        <section className="cartao mt-4 p-0 sm:p-0">
          <h2 className="border-b border-border-subtle px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted">Últimas contagens</h2>
          <ul className="divide-y divide-border-subtle">
            {contagens.map((c) => (
              <li key={c.id} className="px-4 py-2.5 text-sm">
                <p className="text-foreground">
                  <span className="font-medium">
                    {new Date(c.feito_em).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', timeZone: 'Europe/Lisbon' })}
                  </span>
                  <span className="text-muted">
                    {primeiroNome(c.quem) && <> · {primeiroNome(c.quem)}</>} · {c.completa ? 'contou tudo' : `${c.produtos} ${c.produtos === 1 ? 'produto' : 'produtos'}`}
                  </span>
                </p>
                {c.observacoes && <p className="mt-0.5 whitespace-pre-line text-[13px] text-foreground/80">{c.observacoes}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Ajuda className="mt-4">
        Aqui define os produtos e o número com que quer ser avisado (&quot;Avisar com&quot;); carregue em Guardar para gravar as linhas mudadas. A contagem é
        feita no estúdio, em Inventário, pelos instrutores: aqui aparece o que contaram, quando e quem. Quando a quantidade chega ao &quot;Avisar com&quot; (ou
        abaixo), aparece um alerta e o número no menu; fecha-se sozinho quando o produto é reposto. Um produto novo pode ficar logo nos dois estúdios. Toque
        no lápis para mudar o nome, a categoria, a unidade ou as notas. Em &quot;Marcar quando se conta&quot; escolhe de quanto em quanto tempo e em que dia se
        conta: o estúdio vê a próxima data e, nesse dia, recebe um alerta que fecha quando a contagem é feita. As observações da contagem aparecem em
        &quot;Últimas contagens&quot;.
      </Ajuda>
    </div>
  )
}
