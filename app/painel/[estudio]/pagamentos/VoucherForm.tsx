'use client'

import { useState } from 'react'
import SubmitButton from '@/components/SubmitButton'
import QuemFez from '@/components/QuemFez'
import EscolhaFatura from '@/components/EscolhaFatura'
import { agruparPorServico } from '@/lib/data/servicos'

export type PlanoVoucher = { id: string; nome: string; valor: number; servico_id: number }
// Voucher pedido na app do cliente: preenche o formulário e, ao vender,
// o pedido fecha-se e o cliente recebe o código na app.
export type PedidoVoucherForm = { id: string; comprador: string; telefone: string; para: string; nota: string; metodo: string; resumo: string }

const METODOS = ['Numerário', 'Multibanco', 'MB Way', 'Transferência']
const inputCls =
  'rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-brand'
const labelCls = 'text-[11px] font-semibold uppercase tracking-wide text-muted'

// Venda de um voucher de oferta. Quem compra normalmente não é cliente e
// quem o vai receber ainda não tem ficha — por isso aqui só se escrevem
// nomes; o voucher liga-se a um cliente mais tarde, quando for usado.
export default function VoucherForm({
  slug,
  estudioId,
  planos,
  servicos,
  pessoas,
  euId,
  pedido = null,
  action,
}: {
  slug: string
  estudioId: number
  planos: PlanoVoucher[]
  servicos: { id: number; nome: string }[]
  pessoas: { id: string; nome: string }[]
  euId: string | null
  pedido?: PedidoVoucherForm | null
  action: (formData: FormData) => void
}) {
  const [planoId, setPlanoId] = useState('')
  // null = o preço do plano; escrever no campo passa a mandar.
  const [valorManual, setValorManual] = useState<string | null>(null)
  const plano = planos.find((p) => p.id === planoId)
  const opcao = (p: PlanoVoucher) => (
    <option key={p.id} value={p.id}>
      {p.nome} · {p.valor}€
    </option>
  )

  return (
    <form key={pedido?.id ?? 'novo'} action={action} className="rounded-xl border border-violet-300 bg-surface p-4 dark:border-violet-800">
      <input type="hidden" name="estudio_slug" value={slug} />
      {pedido && (
        <>
          <input type="hidden" name="pedido_id" value={pedido.id} />
          <p className="mb-3 rounded-lg bg-violet-100 px-3 py-2 text-sm text-violet-950 dark:bg-violet-950 dark:text-violet-100">
            Pedido na app: <strong>{pedido.comprador}</strong> quer oferecer {pedido.resumo}. Ao vender, recebe o código na app.
          </p>
        </>
      )}
      <input type="hidden" name="estudio_id" value={estudioId} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-0.5 lg:col-span-2">
          <label htmlFor="voucher_plano" className={labelCls}>
            O voucher vale
          </label>
          <select
            id="voucher_plano"
            name="plano_id"
            required
            value={planoId}
            onChange={(e) => {
              setPlanoId(e.target.value)
              setValorManual(null)
            }}
            className={inputCls}
          >
            <option value="">— escolhe o plano oferecido —</option>
            {servicos.length > 0
              ? agruparPorServico(planos, servicos).map((g) => (
                  <optgroup key={g.servico.id} label={g.servico.nome}>
                    {g.itens.map(opcao)}
                  </optgroup>
                ))
              : planos.map(opcao)}
          </select>
        </div>
        <div className="flex flex-col gap-0.5">
          <label htmlFor="voucher_valor" className={labelCls}>
            Valor pago (€)
          </label>
          <input
            id="voucher_valor"
            name="valor"
            inputMode="decimal"
            required
            value={valorManual ?? (plano ? String(plano.valor).replace('.', ',') : '')}
            onChange={(e) => setValorManual(e.target.value)}
            placeholder="0,00"
            className={inputCls}
          />
        </div>
        <div className="flex flex-col gap-0.5">
          <label htmlFor="voucher_metodo" className={labelCls}>
            Método
          </label>
          <select id="voucher_metodo" name="metodo" required defaultValue={pedido?.metodo ?? ''} className={inputCls}>
            <option value="">— escolhe —</option>
            {METODOS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-0.5">
          <label htmlFor="voucher_comprador" className={labelCls}>
            Quem compra
          </label>
          <input id="voucher_comprador" name="comprador_nome" required maxLength={120} defaultValue={pedido?.comprador} placeholder="Nome de quem paga" className={inputCls} />
        </div>
        <div className="flex flex-col gap-0.5">
          <label htmlFor="voucher_telefone" className={labelCls}>
            Telemóvel (opcional)
          </label>
          <input id="voucher_telefone" name="comprador_telefone" inputMode="tel" maxLength={30} defaultValue={pedido?.telefone} placeholder="De quem compra" className={inputCls} />
        </div>
        <div className="flex flex-col gap-0.5">
          <label htmlFor="voucher_beneficiario" className={labelCls}>
            Para quem é (opcional)
          </label>
          <input id="voucher_beneficiario" name="beneficiario_nome" maxLength={120} defaultValue={pedido?.para} placeholder="Nome de quem vai receber" className={inputCls} />
        </div>
        <div className="flex flex-col gap-0.5">
          <label htmlFor="voucher_usar_ate" className={labelCls}>
            Usar até (opcional)
          </label>
          <input id="voucher_usar_ate" name="usar_ate" type="date" className={inputCls} />
        </div>

        <div className="flex flex-col gap-0.5 sm:col-span-2">
          <label htmlFor="voucher_nota" className={labelCls}>
            Nota (opcional)
          </label>
          <input id="voucher_nota" name="nota" maxLength={300} defaultValue={pedido?.nota} placeholder="Ex.: prenda de Natal" className={inputCls} />
        </div>
        <EscolhaFatura className="sm:col-span-2 lg:col-span-4" />

        <QuemFez
          pessoas={pessoas}
          euId={euId}
          rotulo="Vendido por"
          className={`flex flex-col gap-0.5 ${labelCls}`}
          campoCls={`${inputCls} font-normal normal-case tracking-normal text-foreground`}
        />
        <div className="flex items-end">
          <SubmitButton pendingText="A registar…" className="rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-black hover:bg-brand-strong">
            Vender voucher
          </SubmitButton>
        </div>
      </div>
    </form>
  )
}
