import { Check, Clock } from 'lucide-react'
import SubmitButton from '@/components/SubmitButton'
import { ROTULO_ESTADO_PEDIDO, type EstadoPedidoFatura } from '@/lib/data/faturas'
import type { EstadoDaFatura } from '@/lib/data/pedidosFatura'

const campoCls = 'campo campo-denso normal-case tracking-normal font-normal'

// O estado da fatura de um pagamento ou venda ("Fatura pedida", "Fatura
// emitida FR 2026/12"…), ou nada se nunca foi pedida.
export function EstadoFatura({ fatura }: { fatura: EstadoDaFatura | undefined }) {
  if (!fatura) return null
  const emitida = fatura.estado === 'emitida'
  const rejeitada = fatura.estado === 'rejeitada'
  return (
    <span
      className={`etiqueta ${emitida ? 'etiqueta-sucesso' : rejeitada ? 'etiqueta-neutra' : 'etiqueta-marca'}`}
    >
      {emitida ? <Check aria-hidden /> : !rejeitada ? <Clock aria-hidden /> : null}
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
    <details className="abre-suave text-right">
      <summary className="botao botao-secundario botao-pequeno cursor-pointer list-none [&::-webkit-details-marker]:hidden">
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
        <SubmitButton pendingText="A pedir…" className="botao botao-primario botao-pequeno mt-1 self-start">
          Pedir à Administração
        </SubmitButton>
      </form>
    </details>
  )
}
