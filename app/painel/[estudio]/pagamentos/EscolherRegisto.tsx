'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check } from 'lucide-react'
import ClienteCombobox, { type ClienteOpcao } from '@/components/ClienteCombobox'
import VoucherForm, { type PedidoVoucherForm, type PlanoVoucher } from './VoucherForm'
import VendaProdutoForm, { type ProdutoVenda } from './VendaProdutoForm'

type Escolha = 'cliente' | 'voucher' | `produtos:${string}`

const labelCls = 'text-[11px] font-semibold uppercase tracking-wide text-muted'

// Página de Pagamentos: em vez de ter todos os formulários abertos,
// escolhe-se primeiro o que se vai registar e só aparece esse.
// · Pagamento de um cliente → escolhe-se o cliente e abre a ficha de
//   pagamentos dele (serviços, taxas, voucher, produtos).
// · Voucher de oferta → venda a quem pode nem ser cliente.
// · Cada categoria de produtos (Bar, Merchandising…) → venda avulsa.
export default function EscolherRegisto({
  slug,
  estudioId,
  clientes,
  planos,
  servicos,
  produtos,
  pessoas,
  euId,
  pedido,
  inicial,
  venderVoucher,
  registarVenda,
}: {
  slug: string
  estudioId: number
  clientes: ClienteOpcao[]
  planos: PlanoVoucher[]
  servicos: { id: number; nome: string }[]
  produtos: ProdutoVenda[]
  pessoas: { id: string; nome: string }[]
  euId: string | null
  pedido: PedidoVoucherForm | null
  inicial: Escolha | null
  venderVoucher: (formData: FormData) => void
  registarVenda: (formData: FormData) => void
}) {
  const router = useRouter()
  const [escolha, setEscolha] = useState<Escolha | null>(inicial)
  const categorias = [...new Set(produtos.map((p) => p.categoria))]
  const alternar = (e: Escolha) => setEscolha((atual) => (atual === e ? null : e))

  return (
    <div id="registar" className="mt-6 flex scroll-mt-24 flex-col gap-3">
      <div className="rounded-2xl border border-border-subtle bg-surface p-3 sm:p-4">
        <p className="text-sm font-semibold text-foreground">O que vais registar?</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Opcao ativa={escolha === 'cliente'} onClick={() => alternar('cliente')}>
            Pagamento de um cliente
          </Opcao>
          <Opcao ativa={escolha === 'voucher'} onClick={() => alternar('voucher')}>
            Voucher de oferta
          </Opcao>
          {categorias.map((c) => (
            <Opcao key={c} ativa={escolha === `produtos:${c}`} onClick={() => alternar(`produtos:${c}`)}>
              {c}
            </Opcao>
          ))}
        </div>
      </div>

      {escolha === 'cliente' && (
        <div className="rounded-2xl border border-border-subtle bg-surface p-3 sm:p-4">
          <label className={labelCls}>Cliente</label>
          <div className="mt-1 max-w-md">
            <ClienteCombobox
              clientes={clientes}
              placeholder="Escreve o nome do cliente"
              onSelecionar={(c) => router.push(`/painel/${slug}/pagamentos/${c.id}`)}
            />
          </div>
        </div>
      )}

      {escolha === 'voucher' && (
        <VoucherForm
          slug={slug}
          estudioId={estudioId}
          planos={planos}
          servicos={servicos}
          pessoas={pessoas}
          euId={euId}
          pedido={pedido}
          action={venderVoucher}
        />
      )}

      {escolha?.startsWith('produtos:') && (
        <VendaProdutoForm
          key={escolha}
          slug={slug}
          estudioId={estudioId}
          produtos={produtos.filter((p) => `produtos:${p.categoria}` === escolha)}
          clientes={clientes}
          action={registarVenda}
        />
      )}
    </div>
  )
}

function Opcao({ ativa, onClick, children }: { ativa: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={ativa}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors active:scale-[0.97] ${
        ativa ? 'border-brand bg-brand text-black' : 'border-border-strong bg-surface text-foreground hover:bg-foreground/[.05]'
      }`}
    >
      {ativa && <Check className="h-4 w-4" aria-hidden />}
      {children}
    </button>
  )
}
