import { carregarServicos } from '@/lib/data/servicos'
import { dadosQuemFez } from '@/lib/data/quemFez'
import AtalhosDoCliente from '@/components/AtalhosDoCliente'
import Link from '@/components/LinkRapido'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug } from '@/lib/data/estudios'
import { fmt } from '@/lib/data/presencas'
import { criarPagamento, anularPagamento, pedirFaturaDoPagamento, registarVendaProduto, usarVoucher } from '../actions'
import { EstadoFatura } from '../FaturaDaVenda'
import { estadosDasFaturas } from '@/lib/data/pedidosFatura'
import { estadoDoVoucher, rotuloVoucher } from '@/lib/data/vouchers'
import RegistarPagamento from '../RegistarPagamento'
import type { ProdutoVenda } from '../VendaProdutoForm'
import SubmitButton from '@/components/SubmitButton'
import ConfirmarAcao from '@/components/ConfirmarAcao'
import type { Pagamento, Plano } from '@/lib/supabase/database.types'
import { ArrowLeft } from 'lucide-react'
import { hojeEmLisboa, horaDoRegisto } from '@/lib/data/hoje'
import { nomeDasTaxas } from '@/lib/data/taxas'

type PagamentoComExtras = Pagamento & {
  plano: { nome: string } | null
  registado: { nome: string } | null
  // A pessoa que recebeu o pagamento (escolhida no formulário).
  quem: { nome: string } | null
  anulado: { nome: string } | null
}

export default async function PagamentosClientePage({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string; clienteId: string }>
  searchParams: Promise<{ error?: string; pago?: string; venda?: string }>
}) {
  const { estudio: slug, clienteId } = await params
  const { error, pago, venda } = await searchParams
  const hoje = hojeEmLisboa()

  const supabase = await createClient()
  const quemFezAVir = dadosQuemFez()
  const [
    estudio,
    { data: cliente },
    { data: pagamentosData, error: erroPagamentos },
    { data: planosData },
    { data: vouchersData },
    { data: produtosData },
  ] = await Promise.all([
    getEstudioPorSlug(supabase, slug),
    supabase.from('clientes').select('id, nome, estudio_id, nif').eq('id', clienteId).maybeSingle(),
    supabase
      .from('pagamentos')
      .select('*, plano:planos(nome), registado:perfis!registado_por(nome), quem:perfis!quem_fez(nome), anulado:perfis!anulado_por(nome)')
      .eq('cliente_id', clienteId)
      .order('data_pagamento', { ascending: false }),
    supabase.from('planos').select('*').eq('ativo', true).order('valor'),
    // Vouchers por usar (a RLS já só deixa ver os dos estúdios da conta;
    // filtra-se pelo estúdio do cliente mais abaixo).
    supabase
      .from('vouchers')
      .select('id, codigo, estudio_id, comprador_nome, beneficiario_nome, usar_ate, usado_em, anulado_em, plano:planos(nome)')
      .is('usado_em', null)
      .is('anulado_em', null)
      .order('data_venda', { ascending: false }),
    supabase.from('produtos').select('id, nome, valor, categoria:produto_categorias(nome, ordem)').eq('ativo', true).order('nome'),
  ])
  const { pessoas, euId } = await quemFezAVir
  const servicos = await carregarServicos(supabase)

  if (!estudio || !cliente || cliente.estudio_id !== estudio.id) {
    notFound()
  }

  if (erroPagamentos) {
    throw new Error(erroPagamentos.message)
  }

  const pagamentos = (pagamentosData ?? []) as unknown as PagamentoComExtras[]
  const faturas = await estadosDasFaturas(supabase, 'pagamento_id', pagamentos.map((p) => p.id))
  const planosTodos = (planosData ?? []) as Plano[]
  // Mensalidades de um lado; inscrição, seguro e reativação (planos com
  // "taxa") do outro — aparecem no grupo "Taxas" do formulário.
  const planos = planosTodos.filter((p) => !p.taxa)
  const planosTaxa = planosTodos.filter((p) => p.taxa).sort((a, b) => a.ordem - b.ordem)
  // Um pagamento anulado não conta para a validade — é como se nunca
  // tivesse existido para efeitos de "em dia/atrasado".
  const validoAte = pagamentos.reduce<string | null>(
    (max, p) => (!p.anulado_em && (!max || p.valido_ate > max) ? p.valido_ate : max),
    null
  )
  const emDia = validoAte !== null && validoAte >= hoje
  const vouchers = (vouchersData ?? [])
    .filter((v) => v.estudio_id === estudio.id)
    .map((v) => {
      const plano = v.plano as unknown as { nome: string } | { nome: string }[] | null
      return {
        id: v.id as string,
        rotulo: rotuloVoucher(v, (Array.isArray(plano) ? plano[0]?.nome : plano?.nome) ?? null),
        prazoPassou: estadoDoVoucher(v, hoje) === 'expirado',
      }
    })

  const produtos: ProdutoVenda[] = (produtosData ?? [])
    .map((p) => {
      const cat = p.categoria as unknown as { nome: string; ordem: number } | { nome: string; ordem: number }[] | null
      const c = Array.isArray(cat) ? (cat[0] ?? null) : cat
      return { id: p.id as string, nome: p.nome as string, valor: Number(p.valor), categoria: c?.nome ?? 'Produtos', ordem: c?.ordem ?? 99 }
    })
    .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, 'pt'))
  const valorPago = pago && /^\d+(\.\d{1,2})?$/.test(pago) ? Number(pago) : null

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Link
        href={`/painel/${slug}/pagamentos`}
        className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Pagamentos
      </Link>
      <AtalhosDoCliente slug={slug} clienteId={clienteId} atual="pagamentos" />

      <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground">
        {cliente.nome}
      </h1>
      <p
        className={`mt-1 text-sm font-medium ${emDia ? 'text-teal-700 dark:text-teal-400' : 'text-red-600'}`}
      >
        {validoAte
          ? emDia
            ? `Em dia · válido até ${fmt(validoAte)}`
            : `Atrasado desde ${fmt(validoAte)}`
          : 'Sem pagamentos registados'}
      </p>

      {error && (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}

      {valorPago !== null && (
        <p className="mt-4 rounded-md bg-teal-50 px-3 py-2 text-sm text-teal-700 dark:bg-teal-950 dark:text-teal-300">
          Pagamento de {valorPago.toFixed(2).replace('.', ',')} € registado.
        </p>
      )}
      {(venda === 'ok' || venda === 'fatura') && (
        <p className="mt-4 rounded-md bg-teal-50 px-3 py-2 text-sm text-teal-700 dark:bg-teal-950 dark:text-teal-300">
          Venda registada.
        </p>
      )}

      <h2 className="mt-8 text-xs font-semibold uppercase tracking-wider text-muted">
        Registar pagamento
      </h2>
      <RegistarPagamento
        key={`${pago ?? ''}${venda ?? ''}${pagamentos.length}`}
        estudioSlug={slug}
        estudioId={estudio.id}
        clienteId={clienteId}
        clienteNome={cliente.nome}
        planos={planos}
        servicos={servicos}
        planosTaxa={planosTaxa}
        vouchers={vouchers}
        produtos={produtos}
        clienteNif={cliente.nif}
        validadeAtual={validoAte}
        pessoas={pessoas}
        euId={euId}
        criarPagamento={criarPagamento}
        usarVoucher={usarVoucher}
        registarVenda={registarVendaProduto}
      />

      <h2 className="mt-8 text-xs font-semibold uppercase tracking-wider text-muted">
        Histórico ({pagamentos.length})
      </h2>
      {pagamentos.length === 0 && (
        <div className="mt-3 rounded-xl border border-dashed border-border-subtle p-6 text-center text-sm text-muted">
          Ainda não há pagamentos registados.
        </div>
      )}
      <div className="mt-3 flex flex-col gap-2">
        {pagamentos.map((p) => (
          <div
            key={p.id}
            className={`flex flex-wrap items-center gap-2 rounded-2xl border border-border-subtle bg-surface shadow-card p-3 text-sm ${p.anulado_em ? 'opacity-50' : ''}`}
          >
            <span className={`font-medium text-foreground ${p.anulado_em ? 'line-through' : ''}`}>
              {soTaxas(p) ? nomeDasTaxas(p) : (p.plano?.nome ?? 'sem plano')}
            </span>
            <span className="font-mono text-xs font-semibold text-foreground">{Number(p.valor).toFixed(2).replace('.', ',')} €</span>
            {p.voucher && (
              <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-semibold text-violet-800 dark:bg-violet-950 dark:text-violet-200">
                Voucher{p.voucher_oferecido_por ? ` · oferecido por ${p.voucher_oferecido_por}` : ''}
              </span>
            )}
            <span className="text-xs text-muted">{p.metodo}</span>
            <span className="text-xs text-muted">
              pago {fmt(p.data_pagamento)}
              {horaDoRegisto(p.criado_em, p.data_pagamento) && ` às ${horaDoRegisto(p.criado_em, p.data_pagamento)}`}
              {!soTaxas(p) && ` · válido até ${fmt(p.valido_ate)}`}
            </span>
            {!soTaxas(p) && (p.inclui_inscricao || p.inclui_seguro || p.inclui_reativacao) && (
              <span className="text-xs text-muted">+ {nomeDasTaxas(p).toLowerCase().replaceAll(' + ', ', ')}</span>
            )}
            {(p.quem ?? p.registado) && (
              <span className="text-xs text-muted">· {p.quem ? `recebido por ${p.quem.nome}` : p.registado!.nome}</span>
            )}
            <EstadoFatura fatura={faturas.get(p.id)} />
            {/* Qualquer pagamento pode pedir fatura — também os que foram
                registados sem ela, ou cujo pedido foi rejeitado. Menos os
                feitos com voucher (a fatura é da venda do voucher). */}
            {!p.anulado_em && !p.voucher && Number(p.valor) > 0 && (!faturas.get(p.id) || faturas.get(p.id)!.estado === 'rejeitada') && (
              <form action={pedirFaturaDoPagamento}>
                <input type="hidden" name="estudio_slug" value={slug} />
                <input type="hidden" name="cliente_id" value={clienteId} />
                <input type="hidden" name="id" value={p.id} />
                <SubmitButton
                  pendingText="A pedir…"
                  className="rounded-full border border-border-strong bg-surface px-2.5 py-0.5 text-[11px] font-bold hover:bg-foreground/[.08]"
                >
                  Pedir fatura
                </SubmitButton>
              </form>
            )}
            {p.nota && (
              <span className="w-full text-xs text-muted">{p.nota}</span>
            )}
            {p.anulado_em ? (
              <span className="w-full text-xs font-medium text-red-600">
                Anulado{p.anulado ? ` por ${p.anulado.nome}` : ''} em {fmt(p.anulado_em.slice(0, 10))}
                {p.motivo_anulacao ? ` · ${p.motivo_anulacao}` : ''}
              </span>
            ) : (
              <ConfirmarAcao
                action={anularPagamento}
                confirmacao={`Anular o pagamento de ${fmt(p.data_pagamento)} (${soTaxas(p) ? nomeDasTaxas(p) : (p.plano?.nome ?? 'sem plano')})? Fica registado quem anulou e porquê, e a administração recebe sempre um alerta — não pode ser desfeito.`}
                className="ml-auto flex items-center gap-1.5"
              >
                <input type="hidden" name="estudio_slug" value={slug} />
                <input type="hidden" name="cliente_id" value={clienteId} />
                <input type="hidden" name="id" value={p.id} />
                <input
                  name="motivo"
                  required
                  placeholder="Motivo da anulação"
                  className="w-40 rounded-md border border-border-strong bg-white px-2 py-1 text-xs outline-none focus:ring-2 focus:ring-brand/50 dark:bg-zinc-900"
                />
                <SubmitButton
                  pendingText="…"
                  aria-label="Anular"
                  className="text-lg text-zinc-400 hover:text-red-600"
                >
                  ×
                </SubmitButton>
              </ConfirmarAcao>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

// Pagamento só de taxas (inscrição, seguro, reativação), sem mensalidade.
function soTaxas(p: Pagamento): boolean {
  return p.mensalidade === false && (p.inclui_inscricao || p.inclui_seguro || p.inclui_reativacao)
}
