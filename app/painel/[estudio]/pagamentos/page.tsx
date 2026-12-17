import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug } from '@/lib/data/estudios'
import { fmt } from '@/lib/data/presencas'
import { segurosPorPagar } from '@/lib/data/clientes'
import SubmitButton from '@/components/SubmitButton'
import ConfirmarAcao from '@/components/ConfirmarAcao'
import VendaProdutoForm, { type ProdutoVenda } from './VendaProdutoForm'
import VoucherForm, { type PedidoVoucherForm, type PlanoVoucher } from './VoucherForm'
import { lerPedidoVoucher, resumoPedidoVoucher } from '@/lib/appClientes/pedidos'
import { anularVendaProduto, anularVoucher, pedirFaturaDaVenda, registarVendaProduto, venderVoucher } from './actions'
import FaturaDaVenda from './FaturaDaVenda'
import { estadosDasFaturas } from '@/lib/data/pedidosFatura'
import { estadoDoVoucher, voucherDisponivel } from '@/lib/data/vouchers'
import { carregarServicos } from '@/lib/data/servicos'
import { dadosQuemFez } from '@/lib/data/quemFez'
import ListaPagamentos, { type LinhaPagamentoAtraso, type LinhaSeguro, type LinhaInativo } from './ListaPagamentos'
import type { EstadoCliente } from '@/lib/supabase/database.types'
import { hojeEmLisboa } from '@/lib/data/hoje'

type PagamentoDetalhe = {
  cliente_id: string
  data_pagamento: string
  valido_ate: string
}

type ClientePagamento = {
  cliente_id: string
  nome: string
  valido_ate: string | null
  dataPagamento: string | null
  em_dia: boolean
  estado: EstadoCliente
}

export default async function PagamentosPage({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string }>
  searchParams: Promise<{ venda?: string; erroVenda?: string; voucher?: string; erroVoucher?: string; fatura?: string; pedidoVoucher?: string }>
}) {
  const { estudio: slug } = await params
  const { venda, erroVenda, voucher: voucherFeito, erroVoucher, fatura: faturaPedida, pedidoVoucher } = await searchParams

  const supabase = await createClient()
  const estudio = await getEstudioPorSlug(supabase, slug)
  if (!estudio) {
    notFound()
  }

  // Tudo o que a página precisa sai de uma só volta à base de dados —
  // nenhuma destas consultas depende do resultado de outra:
  // · todos os clientes do estúdio, independentemente do estado (um
  //   cliente inativo ou suspenso pode voltar a treinar, e é preciso
  //   conseguir encontrá-lo aqui para lhe registar um pagamento, o que,
  //   por si só, já o reativa);
  // · os produtos à venda e as vendas de hoje deste estúdio;
  // · o último pagamento de cada cliente;
  // · os pagamentos com seguro e com reativação (para o seguro a renovar);
  // · os planos (o que um voucher pode valer) e os vouchers por usar.
  const hojeLisboa = hojeEmLisboa()
  const quemFezAVir = dadosQuemFez()
  const [
    { data, error },
    { data: produtosData },
    { data: vendasData },
    { data: pagamentosData, error: erroPagamentosDetalhe },
    { data: segurosPagosData, error: erroSegurosPagos },
    { data: reativacoesData, error: erroReativacoesSeguro },
    { data: planosData },
    { data: vouchersData },
    servicos,
  ] = await Promise.all([
    supabase.from('clientes').select('id, nome, estado, inicio_contrato, cliente_pt').eq('estudio_id', estudio.id).order('nome'),
    supabase.from('produtos').select('id, nome, valor, categoria:produto_categorias(nome, ordem)').eq('ativo', true).order('nome'),
    supabase
      .from('receitas_outras')
      .select('id, descricao, categoria, valor, metodo, quantidade, criado_em, cliente:clientes(nome)')
      .eq('estudio_id', estudio.id)
      .eq('origem', 'venda')
      .eq('data', hojeLisboa)
      .is('anulado_em', null)
      .order('criado_em', { ascending: false }),
    supabase
      .from('v_resumo_pagamentos_cliente')
      .select('cliente_id, data_pagamento:ultimo_pagamento, valido_ate:ultimo_valido_ate')
      .eq('estudio_id', estudio.id),
    supabase
      .from('pagamentos_ativos')
      .select('cliente_id, data_pagamento, clientes!inner(estudio_id)')
      .eq('clientes.estudio_id', estudio.id)
      .eq('inclui_seguro', true),
    supabase
      .from('pagamentos_ativos')
      .select('cliente_id, data_pagamento, clientes!inner(estudio_id)')
      .eq('clientes.estudio_id', estudio.id)
      .eq('inclui_reativacao', true),
    supabase.from('planos').select('id, nome, valor, servico_id').eq('ativo', true).order('valor'),
    supabase
      .from('vouchers')
      .select('id, codigo, valor, data_venda, comprador_nome, comprador_telefone, beneficiario_nome, usar_ate, nota, usado_em, anulado_em, receita_id, plano:planos(nome)')
      .eq('estudio_id', estudio.id)
      .is('usado_em', null)
      .is('anulado_em', null)
      .order('data_venda', { ascending: false })
      .order('codigo', { ascending: false }),
    carregarServicos(supabase),
  ])
  const { pessoas, euId } = await quemFezAVir

  if (error || erroPagamentosDetalhe || erroSegurosPagos || erroReativacoesSeguro) {
    throw new Error((error ?? erroPagamentosDetalhe ?? erroSegurosPagos ?? erroReativacoesSeguro)!.message)
  }

  const clientesBase = data ?? []
  const umDe = <T,>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v)
  const produtos: ProdutoVenda[] = (produtosData ?? [])
    .map((p) => {
      const c = umDe(p.categoria as unknown as { nome: string; ordem: number } | { nome: string; ordem: number }[] | null)
      return { id: p.id, nome: p.nome, valor: Number(p.valor), categoria: c?.nome ?? 'Produtos', ordem: c?.ordem ?? 99 }
    })
    .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome, 'pt'))
  const vendasHoje = (vendasData ?? []).map((v) => ({
    id: v.id as string,
    descricao: (v.descricao as string | null) ?? v.categoria,
    categoria: v.categoria as string,
    valor: Number(v.valor),
    metodo: (v.metodo as string | null) ?? '—',
    hora: new Date(v.criado_em).toLocaleTimeString('pt-PT', { timeZone: 'Europe/Lisbon', hour: '2-digit', minute: '2-digit' }),
    cliente: umDe(v.cliente as unknown as { nome: string } | { nome: string }[] | null)?.nome ?? null,
  }))
  const totalVendasHoje = vendasHoje.reduce((s, v) => s + v.valor, 0)
  // Voucher pedido na app do cliente (faixa violeta → "Registar a venda"):
  // o formulário vem preenchido com quem compra, para quem e a mensagem.
  let pedidoDoVoucher: PedidoVoucherForm | null = null
  if (pedidoVoucher && /^[0-9a-f-]{36}$/i.test(pedidoVoucher)) {
    const { data: pv } = await supabase
      .from('app_clientes_pedidos')
      .select('id, nota, cliente:clientes(nome, telefone)')
      .eq('id', pedidoVoucher)
      .eq('tipo', 'voucher')
      .eq('estado', 'em_analise')
      .eq('estudio_id', estudio.id)
      .maybeSingle()
    const v = lerPedidoVoucher((pv?.nota as string | null) ?? null)
    const cli = umDe(pv?.cliente as unknown as { nome: string; telefone: string | null } | { nome: string; telefone: string | null }[] | null)
    if (pv && v) {
      pedidoDoVoucher = {
        id: pv.id as string,
        comprador: cli?.nome ?? '',
        telefone: cli?.telefone ?? '',
        para: v.para,
        nota: v.mensagem ? `Pedido na app. Mensagem: ${v.mensagem}` : 'Pedido na app.',
        metodo: v.pagamento === 'MB Way' ? 'MB Way' : '',
        resumo: resumoPedidoVoucher(v),
      }
    }
  }
  const planosVoucher: PlanoVoucher[] = (planosData ?? []).map((p) => ({
    id: p.id as string,
    nome: p.nome as string,
    valor: Number(p.valor),
    servico_id: p.servico_id as number,
  }))
  const vouchersPorUsar = (vouchersData ?? []).filter(voucherDisponivel).map((v) => ({
    id: v.id as string,
    codigo: v.codigo as string,
    valor: Number(v.valor),
    dataVenda: v.data_venda as string,
    comprador: v.comprador_nome as string,
    telefone: v.comprador_telefone as string | null,
    beneficiario: v.beneficiario_nome as string | null,
    usarAte: v.usar_ate as string | null,
    nota: v.nota as string | null,
    plano: umDe(v.plano as unknown as { nome: string } | { nome: string }[] | null)?.nome ?? '—',
    prazoPassou: estadoDoVoucher(v, hojeLisboa) === 'expirado',
    receitaId: v.receita_id as string | null,
  }))
  // Fatura de cada venda de hoje e de cada voucher por usar.
  const faturas = await estadosDasFaturas(supabase, 'receita_id', [
    ...vendasHoje.map((v) => v.id),
    ...vouchersPorUsar.flatMap((v) => (v.receitaId ? [v.receitaId] : [])),
  ])
  const hoje = hojeLisboa

  const ultimoPagamentoPorCliente = new Map<string, PagamentoDetalhe>()
  for (const p of (pagamentosData ?? []) as unknown as PagamentoDetalhe[]) {
    if (!ultimoPagamentoPorCliente.has(p.cliente_id)) {
      ultimoPagamentoPorCliente.set(p.cliente_id, p)
    }
  }

  // Quem só faz outros serviços (aulas de grupo, nutrição) não tem
  // mensalidades de PT: conta a validade mais longa dos seus serviços.
  const soOutros = clientesBase.filter((c) => c.cliente_pt === false).map((c) => c.id)
  if (soOutros.length > 0) {
    const { data: deOutros } = await supabase
      .from('pagamentos')
      .select('cliente_id, data_pagamento, valido_ate')
      .in('cliente_id', soOutros)
      .is('anulado_em', null)
      .eq('mensalidade', true)
      .order('valido_ate', { ascending: false })
    for (const p of (deOutros ?? []) as PagamentoDetalhe[]) {
      if (!ultimoPagamentoPorCliente.has(p.cliente_id)) ultimoPagamentoPorCliente.set(p.cliente_id, p)
    }
  }

  const clientesComResumo: ClientePagamento[] = clientesBase.map((c) => {
    const pagamento = ultimoPagamentoPorCliente.get(c.id)
    if (!pagamento) {
      return {
        cliente_id: c.id,
        nome: c.nome,
        valido_ate: null,
        dataPagamento: null,
        em_dia: false,
        estado: c.estado,
      }
    }
    return {
      cliente_id: c.id,
      nome: c.nome,
      valido_ate: pagamento.valido_ate,
      dataPagamento: pagamento.data_pagamento,
      em_dia: pagamento.valido_ate >= hoje,
      estado: c.estado,
    }
  })

  // Um cliente Inativo está sem pagar há muito tempo e, na prática,
  // já não vai voltar a pagar nem a treinar — por isso não entra nos
  // "atrasados" (que devem refletir dívida real, não histórico morto)
  // nem no "seguro a renovar" (não faz sentido renovar o seguro de
  // quem não treina). Fica à parte, só para continuar a ser
  // encontrável se um dia voltar a pagar.
  const emDia = clientesComResumo.filter((c) => c.em_dia)
  const atrasados = clientesComResumo.filter((c) => !c.em_dia && c.estado !== 'Inativo')
  const inativos = clientesComResumo.filter((c) => !c.em_dia && c.estado === 'Inativo')

  const inicioContratoPorCliente = new Map(clientesBase.map((c) => [c.id, c.inicio_contrato]))
  const clientesParaSeguro = clientesBase
    .filter((c) => c.estado !== 'Inativo')
    .map((c) => ({
      id: c.id,
      nome: c.nome,
      inicio_contrato: inicioContratoPorCliente.get(c.id) ?? null,
    }))
  const segurosARenovar = segurosPorPagar(
    clientesParaSeguro,
    new Date(),
    segurosPagosData ?? [],
    reativacoesData ?? []
  )

  const paraLinha = (c: ClientePagamento, variante: 'atrasado' | 'emDia'): LinhaPagamentoAtraso => ({
    clienteId: c.cliente_id,
    nome: c.nome,
    estado: c.estado,
    variante,
    situacaoLabel:
      variante === 'atrasado'
        ? c.valido_ate
          ? `venceu em ${fmt(c.valido_ate)}`
          : 'sem pagamentos'
        // "Em dia" já não mostra este texto — a lista passou a ter as
        // colunas "Pagamento"/"Validade" com as datas em separado.
        : `válido até ${fmt(c.valido_ate)}`,
    dataReferencia: c.valido_ate,
    dataPagamento: c.dataPagamento,
  })
  const linhasAtrasados = atrasados.map((c) => paraLinha(c, 'atrasado'))
  const linhasEmDia = emDia.map((c) => paraLinha(c, 'emDia'))
  const estadoPorCliente = new Map(clientesBase.map((c) => [c.id, c.estado]))
  const linhasSeguros: LinhaSeguro[] = segurosARenovar.map((c) => ({
    clienteId: c.id,
    nome: c.nome,
    estado: estadoPorCliente.get(c.id) ?? 'Ativo',
    dataReferencia: c.dataRenovacao,
  }))
  const linhasInativos: LinhaInativo[] = inativos.map((c) => ({
    clienteId: c.cliente_id,
    nome: c.nome,
    estado: c.estado,
    semPagarDesdeLabel: c.valido_ate ? `sem pagar desde ${fmt(c.valido_ate)}` : 'sem pagamentos',
  }))

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">

      <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground">Pagamentos</h1>
      <p className="mt-1 text-sm text-muted">
        {estudio.nome} · {atrasados.length} {atrasados.length === 1 ? 'atrasado' : 'atrasados'} de{' '}
        {clientesBase.length - inativos.length} clientes
        {segurosARenovar.length > 0 &&
          ` · ${segurosARenovar.length} ${segurosARenovar.length === 1 ? 'seguro' : 'seguros'} a renovar`}
        .
      </p>

      <ListaPagamentos
        slug={slug}
        atrasados={linhasAtrasados}
        emDia={linhasEmDia}
        segurosARenovar={linhasSeguros}
        inativos={linhasInativos}
      />

      <section id="vouchers" className="mt-10 scroll-mt-24">
        <h2 className="text-lg font-bold text-foreground">Vouchers de oferta</h2>
        <p className="mt-1 text-sm text-muted">Oferta para outra pessoa, que não precisa de ser cliente.</p>
        {erroVoucher && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{erroVoucher}</p>}
        {voucherFeito === 'anulado' && <p className="mt-3 rounded-md bg-teal-50 px-3 py-2 text-sm text-teal-700">Voucher anulado.</p>}
        {voucherFeito === 'fatura' && (
          <p className="mt-3 rounded-md bg-teal-50 px-3 py-2 text-sm text-teal-700">Fatura pedida à Administração.</p>
        )}
        {voucherFeito && voucherFeito !== 'anulado' && voucherFeito !== 'fatura' && (
          <p className="mt-3 rounded-md bg-teal-50 px-3 py-2 text-sm text-teal-700">
            Voucher vendido. Código: <strong className="font-mono">{voucherFeito}</strong> — escreve-o no voucher que entregas.
            {faturaPedida === 'pedida' && ' Fatura pedida à Administração.'}
          </p>
        )}

        <div className="mt-3">
          <VoucherForm
            slug={slug}
            estudioId={estudio.id}
            planos={planosVoucher}
            servicos={servicos}
            pessoas={pessoas}
            euId={euId}
            pedido={pedidoDoVoucher}
            action={venderVoucher}
          />
        </div>

        {vouchersPorUsar.length > 0 && (
          <div className="mt-4 overflow-x-auto rounded-xl border border-border-subtle bg-surface">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-border-subtle text-left text-xs uppercase tracking-wider text-muted">
                  <th className="px-4 py-2 font-semibold">Por usar ({vouchersPorUsar.length})</th>
                  <th className="px-4 py-2 font-semibold">Vale</th>
                  <th className="px-4 py-2 font-semibold">Comprou</th>
                  <th className="px-4 py-2 font-semibold">Para</th>
                  <th className="px-4 py-2 font-semibold">Vendido</th>
                  <th className="px-4 py-2 text-right font-semibold">Pago</th>
                  <th className="px-4 py-2 text-right font-semibold">Fatura</th>
                  <th className="px-4 py-2" />
                </tr>
              </thead>
              <tbody>
                {vouchersPorUsar.map((v) => (
                  <tr key={v.id} className="border-b border-border-subtle/60 last:border-0">
                    <td className="px-4 py-2 font-mono font-semibold text-foreground">{v.codigo}</td>
                    <td className="px-4 py-2 text-foreground">
                      {v.plano}
                      {v.nota && <span className="block text-xs text-muted">{v.nota}</span>}
                    </td>
                    <td className="px-4 py-2 text-muted">
                      {v.comprador}
                      {v.telefone && <span className="block text-xs">{v.telefone}</span>}
                    </td>
                    <td className="px-4 py-2 text-muted">{v.beneficiario ?? '—'}</td>
                    <td className="px-4 py-2 text-muted">
                      {fmt(v.dataVenda)}
                      {v.usarAte && (
                        <span className={`block text-xs ${v.prazoPassou ? 'font-semibold text-red-600' : ''}`}>
                          {v.prazoPassou ? 'prazo passou em' : 'usar até'} {fmt(v.usarAte)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-right font-mono font-semibold text-foreground">{v.valor.toFixed(2).replace('.', ',')} €</td>
                    <td className="px-4 py-2 text-right">
                      {v.receitaId && (
                        <FaturaDaVenda
                          slug={slug}
                          receitaId={v.receitaId}
                          fatura={faturas.get(v.receitaId)}
                          nomeSugerido={v.comprador}
                          ancora="vouchers"
                          action={pedirFaturaDaVenda}
                        />
                      )}
                    </td>
                    <td className="px-4 py-2 text-right">
                      <ConfirmarAcao
                        action={anularVoucher}
                        confirmacao={`Anular o voucher ${v.codigo} (${v.valor.toFixed(2).replace('.', ',')} €)? A venda deixa de contar nas contas e a administração recebe um alerta.`}
                        className="flex items-center justify-end gap-1.5"
                      >
                        <input type="hidden" name="estudio_slug" value={slug} />
                        <input type="hidden" name="id" value={v.id} />
                        <input
                          name="motivo"
                          required
                          placeholder="Motivo"
                          aria-label={`Motivo para anular o voucher ${v.codigo}`}
                          className="w-28 rounded-md border border-border-subtle bg-surface px-2 py-1 text-xs outline-none focus:border-brand"
                        />
                        <SubmitButton pendingText="…" className="rounded-full border border-border-strong bg-surface px-3 py-1 text-xs font-bold text-red-700 hover:bg-red-50">
                          Anular
                        </SubmitButton>
                      </ConfirmarAcao>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="vendas" className="mt-10 scroll-mt-24">
        <h2 className="text-lg font-bold text-foreground">Venda de produtos</h2>
        <p className="mt-1 text-sm text-muted">Bar, merchandising e outros produtos.</p>
        {erroVenda && <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{erroVenda}</p>}
        {venda === 'ok' && <p className="mt-3 rounded-md bg-teal-50 px-3 py-2 text-sm text-teal-700">Venda registada.</p>}
        {venda === 'anulada' && <p className="mt-3 rounded-md bg-teal-50 px-3 py-2 text-sm text-teal-700">Venda anulada.</p>}
        {venda === 'fatura' && <p className="mt-3 rounded-md bg-teal-50 px-3 py-2 text-sm text-teal-700">Fatura pedida à Administração.</p>}

        <div className="mt-3">
          {produtos.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border-subtle p-5 text-sm text-muted">
              Ainda não há produtos. A administração cria-os em Administração → Serviços / Produtos.
            </p>
          ) : (
            <VendaProdutoForm
              slug={slug}
              estudioId={estudio.id}
              produtos={produtos}
              clientes={clientesBase.map((c) => ({ id: c.id, nome: c.nome }))}
              action={registarVendaProduto}
            />
          )}
        </div>

        {vendasHoje.length > 0 && (
          <div className="mt-4 overflow-x-auto rounded-xl border border-border-subtle bg-surface">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border-subtle text-left text-xs uppercase tracking-wider text-muted">
                  <th className="px-4 py-2 font-semibold">Vendas de hoje</th>
                  <th className="px-4 py-2 font-semibold">Categoria</th>
                  <th className="px-4 py-2 font-semibold">Cliente</th>
                  <th className="px-4 py-2 font-semibold">Método</th>
                  <th className="px-4 py-2 text-right font-semibold">Valor</th>
                  <th className="px-4 py-2 text-right font-semibold">Fatura</th>
                  <th className="px-4 py-2" />
                </tr>
              </thead>
              <tbody>
                {vendasHoje.map((v) => (
                  <tr key={v.id} className="border-b border-border-subtle/60 last:border-0">
                    <td className="px-4 py-2 text-foreground">
                      {v.descricao} <span className="text-xs text-muted">· {v.hora}</span>
                    </td>
                    <td className="px-4 py-2 text-muted">{v.categoria}</td>
                    <td className="px-4 py-2 text-muted">{v.cliente ?? '—'}</td>
                    <td className="px-4 py-2 text-muted">{v.metodo}</td>
                    <td className="px-4 py-2 text-right font-mono font-semibold text-foreground">{v.valor.toFixed(2).replace('.', ',')} €</td>
                    <td className="px-4 py-2 text-right">
                      <FaturaDaVenda
                        slug={slug}
                        receitaId={v.id}
                        fatura={faturas.get(v.id)}
                        nomeSugerido={v.cliente}
                        ancora={v.categoria === 'Voucher' ? 'vouchers' : 'vendas'}
                        action={pedirFaturaDaVenda}
                      />
                    </td>
                    <td className="px-4 py-2 text-right">
                      <ConfirmarAcao action={anularVendaProduto} confirmacao={`Anular a venda de ${v.descricao}?`}>
                        <input type="hidden" name="estudio_slug" value={slug} />
                        <input type="hidden" name="id" value={v.id} />
                        <SubmitButton pendingText="…" className="rounded-full border border-border-strong bg-surface px-3 py-1 text-xs font-bold text-red-700 hover:bg-red-50">
                          Anular
                        </SubmitButton>
                      </ConfirmarAcao>
                    </td>
                  </tr>
                ))}
                <tr className="bg-foreground/[.03] font-bold">
                  <td className="px-4 py-2" colSpan={4}>
                    Total de hoje
                  </td>
                  <td className="px-4 py-2 text-right font-mono">{totalVendasHoje.toFixed(2).replace('.', ',')} €</td>
                  <td colSpan={2} />
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
