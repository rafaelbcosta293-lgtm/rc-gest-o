'use client'

import { useState } from 'react'
import SubmitButton from '@/components/SubmitButton'
import QuemFez from '@/components/QuemFez'
import { fimDoMes, validadeSugerida } from '@/lib/data/validadePagamento'
import { hojeEmLisboa } from '@/lib/data/hoje'

const campoCls =
  'rounded-md border border-black bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand/50 dark:border-white/30 dark:bg-zinc-900'

// Gastar um voucher na ficha de pagamentos de um cliente: escolhe-se o
// voucher pelo código e até quando o plano fica válido (como num
// pagamento normal: este mês ou o próximo).
export default function UsarVoucherForm({
  estudioSlug,
  clienteId,
  vouchers,
  validadeAtual,
  pessoas,
  euId,
  action,
}: {
  estudioSlug: string
  clienteId: string
  vouchers: { id: string; rotulo: string; prazoPassou: boolean }[]
  validadeAtual: string | null
  pessoas: { id: string; nome: string }[]
  euId: string | null
  action: (formData: FormData) => void
}) {
  const hoje = hojeEmLisboa()
  const [validoAte, setValidoAte] = useState(validadeSugerida(hoje, validadeAtual))
  const atalhos = [
    { label: 'Este mês', valor: fimDoMes(hoje) },
    { label: 'Próximo mês', valor: fimDoMes(hoje, 1) },
  ]

  return (
    <form action={action} className="mt-3 flex flex-wrap items-start gap-3 rounded-xl border border-violet-300 p-3 dark:border-violet-800">
      <input type="hidden" name="estudio_slug" value={estudioSlug} />
      <input type="hidden" name="cliente_id" value={clienteId} />
      <label className="flex min-w-0 flex-1 basis-64 flex-col gap-1.5 text-sm font-medium text-foreground/80">
        Voucher
        <select name="voucher_id" required defaultValue="" className={campoCls}>
          <option value="">— escolhe pelo código —</option>
          {vouchers.map((v) => (
            <option key={v.id} value={v.id}>
              {v.rotulo}
              {v.prazoPassou ? ' · prazo passou' : ''}
            </option>
          ))}
        </select>
      </label>
      <div className="flex flex-col gap-1.5 text-sm font-medium text-foreground/80">
        <label htmlFor="voucher_valido_ate">Válido até</label>
        <input
          id="voucher_valido_ate"
          name="valido_ate"
          type="date"
          required
          value={validoAte}
          onChange={(e) => setValidoAte(e.target.value)}
          className={campoCls}
        />
        <div className="flex gap-1">
          {atalhos.map((o) => (
            <button
              key={o.label}
              type="button"
              onClick={() => setValidoAte(o.valor)}
              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                validoAte === o.valor
                  ? 'border-brand bg-brand text-black'
                  : 'border-zinc-300 text-zinc-600 dark:border-white/20 dark:text-zinc-300'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>
      <QuemFez pessoas={pessoas} euId={euId} rotulo="Registado por" className="flex flex-col gap-1.5 text-sm font-medium text-foreground/80" />
      <SubmitButton
        pendingText="A guardar…"
        className="mt-[26px] rounded-full border border-border-strong bg-surface px-4 py-2 text-sm font-bold hover:bg-foreground/[.08]"
      >
        Usar voucher
      </SubmitButton>
    </form>
  )
}
