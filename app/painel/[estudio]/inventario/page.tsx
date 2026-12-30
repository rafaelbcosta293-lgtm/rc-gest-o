import { notFound } from 'next/navigation'
import { AlertCircle, CalendarClock, CheckCircle2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug } from '@/lib/data/estudios'
import SubmitButton from '@/components/SubmitButton'
import BarraGuardar from '@/components/BarraGuardar'
import Ajuda from '@/components/Ajuda'
import { ESTILO_EM_ATRASO, ESTILO_PAGO, ESTILO_POR_PAGAR } from '@/lib/estiloEstado'
import {
  agruparPorCategoria,
  COLUNAS_PRODUTO,
  diasDesde,
  estadoDoProduto,
  formatarQuantidade,
  numero,
  type EstadoProduto,
  type ProdutoInventario,
} from '@/lib/data/inventario'
import { contagemEmFalta, dataPorExtenso, datasDaContagem, type AgendaInventario } from '@/lib/data/inventarioAgenda'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { guardarContagem } from './actions'

// Contagem do inventário no estúdio (pedido do Rafael a 30 dez 2026): os
// instrutores escrevem o que existe; os produtos e o "avisar com" são
// definidos na Coordenação, que vê aqui o resultado e os avisos.

const CAMPO_LINHA =
  'w-20 rounded-md border border-border-subtle bg-surface px-2 py-1.5 text-right text-base font-semibold tabular-nums text-foreground outline-none focus:border-brand focus-visible:ring-2 focus-visible:ring-brand/40 data-[mudou]:border-brand data-[mudou]:bg-brand/10 sm:text-sm'

const ROTULO_ESTADO: Record<EstadoProduto, { texto: string; classe: string }> = {
  ok: { texto: 'Ok', classe: ESTILO_PAGO },
  a_terminar: { texto: 'A terminar', classe: ESTILO_POR_PAGAR },
  esgotado: { texto: 'Esgotado', classe: ESTILO_EM_ATRASO },
}

const quando = (dias: number | null) => (dias === null ? 'nunca contado' : dias === 0 ? 'contado hoje' : dias === 1 ? 'contado ontem' : `contado há ${dias} dias`)

export default async function InventarioEstudioPage({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string }>
  searchParams: Promise<{ ok?: string; obs?: string; error?: string }>
}) {
  const { estudio: slug } = await params
  const sp = await searchParams
  const supabase = await createClient()
  const estudio = await getEstudioPorSlug(supabase, slug)
  if (!estudio) notFound()

  const [{ data, error }, { data: agendaData }, { data: ultimaData }] = await Promise.all([
    supabase.from('inventario_produtos').select(COLUNAS_PRODUTO).eq('estudio_id', estudio.id),
    supabase.from('inventario_agenda').select('estudio_id, meses, regra, dia, ordem, dia_semana, desde').eq('estudio_id', estudio.id).maybeSingle(),
    supabase.from('inventario_contagens').select('feito_em').eq('estudio_id', estudio.id).eq('completa', true).order('feito_em', { ascending: false }).limit(1).maybeSingle(),
  ])
  if (error) throw new Error(error.message)
  const agenda = (agendaData ?? null) as AgendaInventario | null
  const hoje = hojeEmLisboa()
  const devida = agenda ? contagemEmFalta(agenda, hoje, ultimaData?.feito_em ?? null) : null
  const proxima = agenda ? datasDaContagem(agenda, hoje).proxima : null
  const produtos: ProdutoInventario[] = (data ?? []).map((p) => ({ ...p, quantidade: numero(p.quantidade), minimo: numero(p.minimo) }))
  const grupos = agruparPorCategoria(produtos)
  const emFalta = produtos.filter((p) => p.contado_em && estadoDoProduto(p.quantidade, p.minimo) !== 'ok').length

  const n = Number(sp.ok)
  const okMsg =
    sp.ok === undefined
      ? null
      : n > 0
        ? `Contagem guardada (${n} ${n === 1 ? 'produto' : 'produtos'})${sp.obs ? ' com as observações' : ''}.`
        : sp.obs
          ? 'Observações guardadas.'
          : 'Nada mudou.'

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.022em] text-foreground sm:text-[28px]">Inventário</h1>
      <p className="mt-1 text-[13px] text-muted tabular-nums">
        {produtos.length} produtos{emFalta > 0 && <> · {emFalta} a repor</>}
        {proxima && !devida && <> · próxima contagem {dataPorExtenso(proxima)}</>}
      </p>

      {devida && (
        <p role="status" className="aviso aviso-atencao mt-3">
          <CalendarClock aria-hidden />
          Está na altura de contar o inventário (marcado para {dataPorExtenso(devida)}). Conte tudo e carregue em &quot;Contei tudo&quot;.
        </p>
      )}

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

      {produtos.length === 0 ? (
        <p className="cartao mt-4 text-sm text-muted">Ainda não há produtos neste estúdio. A Coordenação acrescenta-os.</p>
      ) : (
        <>
          <form id="inv-contagem" action={guardarContagem}>
            <input type="hidden" name="estudio" value={slug} />
          </form>

          <div className="cartao mt-4 overflow-hidden p-0 sm:p-0">
            {grupos.map((g) => (
              <section key={g.categoria}>
                <h2 className="bg-foreground/[.03] px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">{g.categoria}</h2>
                <ul className="divide-y divide-border-subtle">
                  {g.produtos.map((p) => {
                    const contado = !!p.contado_em
                    const e = ROTULO_ESTADO[estadoDoProduto(p.quantidade, p.minimo)]
                    const qtd = contado ? formatarQuantidade(p.quantidade).replace(',', '.') : ''
                    return (
                      <li key={p.id} className="flex items-center gap-3 px-4 py-2.5">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">{p.nome}</p>
                          <p className="truncate text-xs text-muted">
                            {quando(diasDesde(p.contado_em))}
                            {p.notas && <> · {p.notas}</>}
                          </p>
                        </div>
                        {contado && <span className={`pilula hidden sm:inline-flex ${e.classe}`}>{e.texto}</span>}
                        <label className="flex items-center gap-1.5 text-xs text-muted">
                          <input type="hidden" form="inv-contagem" name={`a_${p.id}`} value={qtd} />
                          <input
                            form="inv-contagem"
                            name={`q_${p.id}`}
                            defaultValue={qtd}
                            inputMode="decimal"
                            placeholder="?"
                            aria-label={`Quantidade de ${p.nome}`}
                            className={CAMPO_LINHA}
                          />
                          <span className="w-12 truncate">{p.unidade}</span>
                        </label>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
          </div>

          <label className="mt-4 block">
            <span className="text-[13px] font-medium text-foreground">Observações</span>
            <textarea
              form="inv-contagem"
              name="observacoes"
              rows={2}
              maxLength={1000}
              placeholder="Ex.: Betadine fora de validade, embalagem de copos rasgada…"
              className="campo mt-1 w-full"
            />
          </label>

          <div className="mt-3 flex justify-end">
            <SubmitButton form="inv-contagem" name="tudo" value="1" className="botao botao-primario" pendingText="A guardar…">
              Contei tudo · Guardar
            </SubmitButton>
          </div>
          <BarraGuardar formId="inv-contagem" />
        </>
      )}

      <Ajuda className="mt-4">
        Escreva quantos há de cada produto. &quot;Contei tudo&quot; grava a lista inteira, também o que ficou igual; se só mudou umas linhas, use o Guardar da
        barra que aparece em baixo. As observações (fora de validade, estragado…) chegam à Coordenação. Quando um produto chega ao mínimo definido pela
        Coordenação, aparece um aviso; no dia marcado para a contagem aparece também um alerta, que fecha quando carregar em &quot;Contei tudo&quot;.
      </Ajuda>
    </div>
  )
}
