import SubmitButton from '@/components/SubmitButton'
import { ROTULO_ESTADO_PEDIDO, type EstadoPedidoFatura } from '@/lib/data/faturas'
import type { EstadoDaFatura } from '@/lib/data/pedidosFatura'

const campoCls = 'w-full rounded-md border border-border-subtle bg-surface px-2 py-1 text-xs outline-none focus:border-brand'

// O estado da fatura de um pagamento ou venda ("Fatura pedida", "Fatura
// emitida FR 2026/12"…), ou nada se nunca foi pedida.
export function EstadoFatura({ fatura }: { fatura: EstadoDaFatura | undefined }) {
  if (!fatura) return null
  const emitida = fatura.estado === 'emitida'
  const rejeitada = fatura.estado === 'rejeitada'
  return (
    <span
      className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        emitida
          ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200'
          : rejeitada
            ? 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
            : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200'
      }`}
    >
      {ROTULO_ESTADO_PEDIDO[fatura.estado as EstadoPedidoFatura] ?? 'Fatura pedida'}
      {emitida && fatura.numero ? ` · ${fatura.numero}` : ''}
    </span>
  )
}

// Numa lista de vendas (produtos ou vouchers): mostra o estado da fatura
// ou, se ainda não foi pedida, deixa pedi-la ali mesmo — abre um
// formulário pequeno com o nome e o NIF de quem comprou.
export default function FaturaDaVenda({
  slug,
  receitaId,
  fatura,
  nomeSugerido,
  ancora,
  action,
}: {
  slug: string
  receitaId: string
  fatura: EstadoDaFatura | undefined
  // Nome já conhecido de quem comprou (cliente ou comprador do voucher).
  nomeSugerido: string | null
  ancora: 'vendas' | 'vouchers'
  action: (formData: FormData) => void
}) {
  // Um pedido rejeitado não impede de pedir outra vez.
  if (fatura && fatura.estado !== 'rejeitada') return <EstadoFatura fatura={fatura} />
  return (
    // O formulário abre dentro da própria linha (não por cima): a tabela
    // corta tudo o que saia dela, e assim nunca fica escondido.
    <details className="text-right">
      <summary className="inline-block cursor-pointer list-none whitespace-nowrap rounded-full border border-border-strong bg-surface px-3 py-1 text-xs font-bold text-foreground hover:bg-foreground/[.06] [&::-webkit-details-marker]:hidden">
        Pedir fatura
      </summary>
      <form
        action={action}
        className="ml-auto mt-1.5 flex w-56 flex-col gap-1.5 rounded-2xl border border-border-subtle bg-surface shadow-card p-2.5 text-left"
      >
        <input type="hidden" name="estudio_slug" value={slug} />
        <input type="hidden" name="receita_id" value={receitaId} />
        <input type="hidden" name="ancora" value={ancora} />
        <label className="flex flex-col gap-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
          Nome na fatura
          <input name="nome_fatura" defaultValue={nomeSugerido ?? ''} maxLength={120} placeholder="Em branco = sem contribuinte" className={campoCls} />
        </label>
        <label className="flex flex-col gap-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
          NIF
          <input name="nif" inputMode="numeric" maxLength={11} placeholder="Em branco = sem contribuinte" className={campoCls} />
        </label>
        <SubmitButton pendingText="A pedir…" className="mt-1 self-start rounded-full bg-brand px-3 py-1.5 text-xs font-bold text-black hover:bg-brand-strong">
          Pedir à Administração
        </SubmitButton>
      </form>
    </details>
  )
}
