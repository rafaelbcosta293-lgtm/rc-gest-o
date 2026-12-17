'use server'

import { SERVICO_PT } from '@/lib/data/servicos'
import { lerQuemFez } from '@/lib/data/quemFez'
import { getSessaoAtual } from '@/lib/data/sessao'
import { respostaVoucherPronto } from '@/lib/appClientes/pedidos'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { criarPedidoFatura, criarPedidoFaturaDeVenda } from '@/lib/data/pedidosFatura'
import { normalizarNif, nifValido } from '@/lib/data/faturas'
import { calcularTransicaoAutomatica } from '@/lib/data/estadoClientes'
import { hojeEmLisboa } from '@/lib/data/hoje'

function campoOuNull(formData: FormData, nome: string) {
  const v = formData.get(nome)
  if (typeof v !== 'string' || v.trim() === '') return null
  return v.trim()
}

export async function criarPagamento(formData: FormData) {
  const estudioSlug = formData.get('estudio_slug') as string
  const clienteId = formData.get('cliente_id') as string

  // Plano, valor, método, data de pagamento e válido até são sempre
  // obrigatórios — o formulário já impede isto com "required", mas
  // confirma-se aqui também (nunca confiar só na validação do browser).
  const planoId = campoOuNull(formData, 'plano_id')
  const valorBruto = campoOuNull(formData, 'valor')
  const descontoBruto = campoOuNull(formData, 'desconto')
  const metodo = campoOuNull(formData, 'metodo')
  const dataPagamento = campoOuNull(formData, 'data_pagamento')
  const validoAte = campoOuNull(formData, 'valido_ate')
  if (!planoId || !valorBruto || !metodo || !dataPagamento || !validoAte) {
    redirect(
      `/painel/${estudioSlug}/pagamentos/${clienteId}?error=${encodeURIComponent(
        'Plano, valor, método, data de pagamento e válido até são obrigatórios.'
      )}`
    )
  }

  // A fatura pede-se sempre: só se escolhe com ou sem contribuinte.
  const fatura = faturaDoFormulario(formData)
  if (fatura.erro) {
    redirect(`/painel/${estudioSlug}/pagamentos/${clienteId}?error=${encodeURIComponent(fatura.erro)}`)
  }

  const supabase = await createClient()
  const { data: userData } = await supabase.auth.getUser()
  // Quem recebeu (a pessoa, não a conta do estúdio).
  const quemFez = await lerQuemFez(formData)

  const [{ data: inserido, error }, { data: plano }] = await Promise.all([
    supabase.from('pagamentos').insert({
      cliente_id: clienteId,
      plano_id: planoId,
      valor: Number(valorBruto),
      desconto: descontoBruto ? Number(descontoBruto) : 0,
      metodo,
      data_pagamento: dataPagamento,
      valido_ate: validoAte,
      inclui_inscricao: formData.get('inclui_inscricao') === 'on',
      inclui_seguro: formData.get('inclui_seguro') === 'on',
      inclui_reativacao: formData.get('inclui_reativacao') === 'on',
      nota: campoOuNull(formData, 'nota'),
      registado_por: userData.user?.id ?? null,
      quem_fez: quemFez,
    }).select('id').single(),
    supabase.from('planos').select('sessoes_por_semana, servico_id').eq('id', planoId).maybeSingle(),
  ])

  if (error) {
    redirect(
      `/painel/${estudioSlug}/pagamentos/${clienteId}?error=${encodeURIComponent(error.message)}`
    )
  }

  // Uma mensalidade paga é o sinal mais forte de que o cliente está
  // ativo: reativa sempre, mesmo que o estado tivesse sido alterado à
  // mão antes (essa exceção manual só vale até ao pagamento seguinte).
  // O plano escolhido já diz quantas vezes por semana a pessoa treina —
  // ajusta sempre a frequência do cliente a esse valor, para nunca ficar
  // desatualizada quando o cliente muda de pacote.
  //
  // Pagamento de outro serviço (aulas de grupo, nutrição): ativa a
  // inscrição nesse serviço e não mexe no estado nem na frequência de PT.
  await ativarPeloPlano(supabase, clienteId, plano, dataPagamento)

  // Pedido de fatura: só cria um pedido pendente — nunca emite nada
  // daqui (emite-se na Faturação). O NIF indicado fica na ficha; em
  // "Sem contribuinte" a ficha não muda.
  let erroFatura: string | null = null
  if (inserido?.id) {
    if (!fatura.consumidorFinal && fatura.nif) await supabase.from('clientes').update({ nif: fatura.nif }).eq('id', clienteId)
    erroFatura = await criarPedidoFatura(supabase, {
      pagamentoId: inserido.id,
      pedidoPor: userData.user?.id ?? null,
      nota: fatura.nota,
      consumidorFinal: fatura.consumidorFinal,
    })
  }

  revalidatePath(`/painel/${estudioSlug}/pagamentos`)
  revalidatePath(`/painel/${estudioSlug}/pagamentos/${clienteId}`)
  revalidatePath(`/painel/${estudioSlug}/clientes`)
  revalidatePath(`/painel/${estudioSlug}/clientes/${clienteId}`)
  revalidatePath('/painel/admin', 'layout')
  if (erroFatura) {
    redirect(
      `/painel/${estudioSlug}/pagamentos/${clienteId}?error=${encodeURIComponent(
        `Pagamento registado, mas o pedido de fatura falhou: ${erroFatura}`
      )}`
    )
  }
  redirect(`/painel/${estudioSlug}/pagamentos/${clienteId}`)
}

// Regista só a renovação do seguro, sem exigir uma mensalidade junto
// (ao contrário de criarPagamento, que serve para o pagamento completo).
// Não mexe no estado da mensalidade do cliente: reaproveita o plano e o
// "válido até" do último pagamento já existente (ou, não havendo
// nenhum, usa a própria data deste pagamento) — nunca pior do que já
// estava, só acrescenta o seguro.
export async function registarPagamentoSeguro(formData: FormData) {
  const estudioSlug = formData.get('estudio_slug') as string
  const clienteId = formData.get('cliente_id') as string
  const valor = Number(formData.get('valor'))
  const dataPagamento =
    campoOuNull(formData, 'data_pagamento') ?? hojeEmLisboa()
  const fatura = faturaDoFormulario(formData)
  if (fatura.erro) {
    redirect(`/painel/${estudioSlug}/pagamentos/${clienteId}?error=${encodeURIComponent(fatura.erro)}`)
  }
  const supabase = await createClient()
  const { data: userData } = await supabase.auth.getUser()
  const quemFez = await lerQuemFez(formData)

  const { data: ultimoPagamento, error: erroUltimo } = await supabase
    .from('pagamentos_ativos')
    .select('plano_id, valido_ate')
    .eq('cliente_id', clienteId)
    .eq('mensalidade', true)
    .order('data_pagamento', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (erroUltimo) {
    redirect(`/painel/${estudioSlug}/pagamentos/${clienteId}?error=${encodeURIComponent(erroUltimo.message)}`)
  }

  const { data: inserido, error } = await supabase.from('pagamentos').insert({
    cliente_id: clienteId,
    plano_id: ultimoPagamento?.plano_id ?? null,
    valor,
    data_pagamento: dataPagamento,
    valido_ate: ultimoPagamento?.valido_ate ?? dataPagamento,
    inclui_seguro: true,
    // Um seguro é um extra: conta em euros, nunca como mensalidade
    // (não faz de ninguém um cliente ativo ou pagante).
    mensalidade: false,
    nota: 'Pagamento do seguro',
    registado_por: userData.user?.id ?? null,
    quem_fez: quemFez,
  }).select('id').single()

  if (error) {
    redirect(
      `/painel/${estudioSlug}/pagamentos/${clienteId}?error=${encodeURIComponent(error.message)}`
    )
  }

  // Fatura do seguro: só o pedido (emite-se na Faturação).
  let erroFatura: string | null = null
  if (inserido?.id) {
    if (!fatura.consumidorFinal && fatura.nif) await supabase.from('clientes').update({ nif: fatura.nif }).eq('id', clienteId)
    erroFatura = await criarPedidoFatura(supabase, {
      pagamentoId: inserido.id,
      pedidoPor: userData.user?.id ?? null,
      consumidorFinal: fatura.consumidorFinal,
    })
  }

  revalidatePath(`/painel/${estudioSlug}/pagamentos`)
  revalidatePath(`/painel/${estudioSlug}/pagamentos/${clienteId}`)
  revalidatePath('/painel/admin', 'layout')
  if (erroFatura) {
    redirect(
      `/painel/${estudioSlug}/pagamentos/${clienteId}?error=${encodeURIComponent(
        `Seguro registado, mas o pedido de fatura falhou: ${erroFatura}`
      )}`
    )
  }
  redirect(`/painel/${estudioSlug}/pagamentos/${clienteId}`)
}

// "Pedir fatura" de um pagamento que já estava registado sem ela (ou
// cujo pedido foi rejeitado) — a partir do histórico do cliente.
export async function pedirFaturaDoPagamento(formData: FormData) {
  const estudioSlug = formData.get('estudio_slug') as string
  const clienteId = formData.get('cliente_id') as string
  const id = formData.get('id') as string
  const supabase = await createClient()
  const { data: userData } = await supabase.auth.getUser()
  const erro = await criarPedidoFatura(supabase, { pagamentoId: id, pedidoPor: userData.user?.id ?? null })
  revalidatePath(`/painel/${estudioSlug}/pagamentos/${clienteId}`)
  revalidatePath('/painel/admin', 'layout')
  redirect(`/painel/${estudioSlug}/pagamentos/${clienteId}${erro ? `?error=${encodeURIComponent(erro)}` : ''}`)
}

// Nunca apaga a sério — fica a linha, marcada como anulada (quem,
// quando, porquê), para nunca desaparecer dinheiro sem deixar rasto.
// Qualquer PT/funcionário consegue (decisão do dono: a restrição à
// gestão trocou-se por um alerta sempre enviado à administração em
// vez de bloquear a ação); um gatilho na base de dados impede quem
// não é gestão de alterar outra coisa no pagamento além disto.
export async function anularPagamento(formData: FormData) {
  const estudioSlug = formData.get('estudio_slug') as string
  const clienteId = formData.get('cliente_id') as string
  const id = formData.get('id') as string
  const motivo = campoOuNull(formData, 'motivo')
  const supabase = await createClient()
  const { data: userData } = await supabase.auth.getUser()

  const { data: cliente } = await supabase
    .from('clientes')
    .select('nome, estudio_id, estado, estado_automatico')
    .eq('id', clienteId)
    .maybeSingle()

  const { error } = await supabase
    .from('pagamentos')
    .update({
      anulado_em: new Date().toISOString(),
      anulado_por: userData.user?.id ?? null,
      motivo_anulacao: motivo,
    })
    .eq('id', id)

  if (error) {
    redirect(
      `/painel/${estudioSlug}/pagamentos/${clienteId}?error=${encodeURIComponent(error.message)}`
    )
  }

  // Anular um pagamento pode deixar o cliente sem nenhuma mensalidade
  // em dia (ex.: foi o único pagamento, ou o mais recente) — sem isto,
  // o cliente ficava "Ativo" até ao cron da noite recalcular, e
  // aparecia entretanto como pagamento em dia (ex.: em Presenças).
  // Reaproveita-se a mesma regra do cron (calcularTransicaoAutomatica):
  // nunca mexe em quem está Suspenso/Inativo nem em quem teve o estado
  // alterado à mão, e nunca reativa — só pode andar para trás.
  if (cliente?.estado_automatico) {
    const { data: ultimoAtivo } = await supabase
      .from('pagamentos_ativos')
      .select('valido_ate')
      .eq('cliente_id', clienteId)
      .eq('mensalidade', true)
      .order('valido_ate', { ascending: false })
      .limit(1)
      .maybeSingle()

    const novoEstado = calcularTransicaoAutomatica(
      {
        id: clienteId,
        estado: cliente.estado,
        estadoAutomatico: cliente.estado_automatico,
        validoAte: ultimoAtivo?.valido_ate ?? null,
      },
      hojeEmLisboa()
    )
    if (novoEstado) {
      await supabase.from('clientes').update({ estado: novoEstado }).eq('id', clienteId)
    }
  }

  if (cliente) {
    const { error: erroAlerta } = await supabase.from('alerts').insert({
      estudio_id: cliente.estudio_id,
      regra_chave: 'pagamento_anulado',
      severidade: 'Crítico' as const,
      titulo: `${cliente.nome}: pagamento anulado`,
      descricao: motivo
        ? `Motivo indicado: ${motivo}. Confirma na ficha do cliente quem anulou e quando.`
        : 'Sem motivo indicado. Confirma na ficha do cliente quem anulou e quando.',
      cliente_id: clienteId,
    })
    // Este aviso esteve muito tempo a falhar sem ninguém dar por isso
    // (faltava a regra na base de dados): que fique ao menos nos registos.
    if (erroAlerta) console.error(`Alerta de pagamento anulado não criado: ${erroAlerta.message}`)
  }

  revalidatePath(`/painel/${estudioSlug}/pagamentos`)
  revalidatePath(`/painel/${estudioSlug}/pagamentos/${clienteId}`)
  revalidatePath(`/painel/${estudioSlug}/clientes`)
  revalidatePath(`/painel/${estudioSlug}/clientes/${clienteId}`)
  revalidatePath(`/painel/${estudioSlug}/presencas`)
  revalidatePath('/painel/admin', 'layout')
  redirect(`/painel/${estudioSlug}/pagamentos/${clienteId}`)
}

// ── Venda de produtos (bar, merchandising…) ──────────────────────────
// Fica em receitas_outras com a categoria do produto: entra nas contas
// em euros e no fecho de caixa, nunca como mensalidade nem como cliente.

const METODOS_VENDA = ['Numerário', 'Multibanco', 'MB Way', 'Transferência']

function voltarVendas(slug: string, params: Record<string, string> = {}): never {
  const qs = new URLSearchParams(params).toString()
  revalidatePath(`/painel/${slug}/pagamentos`)
  revalidatePath(`/painel/${slug}/fecho-caixa`)
  redirect(`/painel/${slug}/pagamentos${qs ? `?${qs}` : ''}#vendas`)
}

export async function registarVendaProduto(formData: FormData) {
  const slug = formData.get('estudio_slug') as string
  const estudioId = Number(formData.get('estudio_id'))
  const produtoId = campoOuNull(formData, 'produto_id')
  const quantidade = Math.floor(Number(formData.get('quantidade')))
  const metodo = campoOuNull(formData, 'metodo')
  const clienteId = campoOuNull(formData, 'cliente_id')
  const valorTexto = campoOuNull(formData, 'valor')
  if (!estudioId || !produtoId || !metodo || !(quantidade >= 1 && quantidade <= 999)) {
    voltarVendas(slug, { erroVenda: 'Escolhe o produto, a quantidade e o método de pagamento.' })
  }
  if (!METODOS_VENDA.includes(metodo)) voltarVendas(slug, { erroVenda: 'Método de pagamento inválido.' })

  const supabase = await createClient()
  const { data: produto, error: erroProduto } = await supabase
    .from('produtos')
    .select('id, nome, valor, ativo, categoria:produto_categorias(nome)')
    .eq('id', produtoId)
    .maybeSingle()
  if (erroProduto || !produto || !produto.ativo) voltarVendas(slug, { erroVenda: 'Produto não encontrado.' })

  const precoTabela = Math.round(Number(produto.valor) * quantidade * 100) / 100
  const valor = valorTexto ? Number(valorTexto.replace(/\s/g, '').replace(',', '.')) : precoTabela
  if (!Number.isFinite(valor) || valor < 0) voltarVendas(slug, { erroVenda: 'O total não é um valor válido.' })

  const categoria = produto.categoria as unknown as { nome: string } | { nome: string }[] | null
  const nomeCategoria = (Array.isArray(categoria) ? categoria[0]?.nome : categoria?.nome) ?? 'Produtos'
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(new Date())

  const fatura = faturaDoFormulario(formData)
  if (fatura.erro) voltarVendas(slug, { erroVenda: fatura.erro })

  const { data: inserida, error } = await supabase.from('receitas_outras').insert({
    estudio_id: estudioId,
    data: hoje,
    categoria: nomeCategoria,
    descricao: quantidade > 1 ? `${quantidade} × ${produto.nome}` : produto.nome,
    valor: Math.round(valor * 100) / 100,
    metodo,
    origem: 'venda',
    produto_id: produto.id,
    quantidade,
    cliente_id: clienteId,
  }).select('id').single()
  if (error) voltarVendas(slug, { erroVenda: error.message })

  if (inserida?.id) {
    const erroFatura = await pedirFaturaDeVenda(supabase, inserida.id, clienteId, fatura)
    if (erroFatura) voltarVendas(slug, { erroVenda: `Venda registada, mas o pedido de fatura falhou: ${erroFatura}` })
    voltarVendas(slug, { venda: 'fatura' })
  }
  voltarVendas(slug, { venda: 'ok' })
}

// A escolha da fatura (componente EscolhaFatura): "Com contribuinte",
// com o NIF (obrigatório e validado), ou "Sem contribuinte". Sem a
// escolha (botões antigos de "Pedir fatura" nas listas) vale o NIF que
// vier, se vier. O nome serve às vendas a quem não é cliente.
type FaturaDoFormulario = { consumidorFinal: boolean; nome: string | null; nif: string | null; nota: string | null; erro: string | null }
function faturaDoFormulario(formData: FormData): FaturaDoFormulario {
  const tipo = formData.get('fatura_tipo')
  const nota = campoOuNull(formData, 'nota_fatura')?.slice(0, 300) ?? null
  if (tipo === 'cf') return { consumidorFinal: true, nome: null, nif: null, nota, erro: null }
  const nif = normalizarNif(campoOuNull(formData, 'nif'))
  const nome = campoOuNull(formData, 'nome_fatura')?.slice(0, 120) ?? null
  const erro =
    tipo === 'nif' && !nif
      ? 'Escreve o NIF do cliente ou escolhe "Sem contribuinte".'
      : nif && !nifValido(nif)
        ? `O NIF ${nif} não é válido — corrige-o ou escolhe "Sem contribuinte".`
        : null
  return { consumidorFinal: false, nome, nif, nota, erro }
}

// Cria o pedido de fatura de uma venda. Se a venda ficou associada a um
// cliente e foi indicado um NIF, esse NIF fica também na ficha.
async function pedirFaturaDeVenda(
  supabase: Awaited<ReturnType<typeof createClient>>,
  receitaId: string,
  clienteId: string | null,
  fatura: Pick<FaturaDoFormulario, 'nome' | 'nif' | 'nota' | 'consumidorFinal'>
) {
  const { data: userData } = await supabase.auth.getUser()
  if (clienteId && fatura.nif && !fatura.consumidorFinal) await supabase.from('clientes').update({ nif: fatura.nif }).eq('id', clienteId)
  return criarPedidoFaturaDeVenda(supabase, {
    receitaId,
    pedidoPor: userData.user?.id ?? null,
    nome: fatura.nome,
    nif: fatura.nif,
    nota: fatura.nota,
    consumidorFinal: fatura.consumidorFinal,
  })
}

// "Pedir fatura" de uma venda já registada (produto ou voucher) — a
// partir das listas de Pagamentos.
export async function pedirFaturaDaVenda(formData: FormData) {
  const slug = formData.get('estudio_slug') as string
  const receitaId = formData.get('receita_id') as string
  const paraVouchers = formData.get('ancora') === 'vouchers'
  const voltar = paraVouchers ? voltarVouchers : voltarVendas
  const chaveErro = paraVouchers ? 'erroVoucher' : 'erroVenda'
  const fatura = faturaDoFormulario(formData)
  if (fatura.erro) voltar(slug, { [chaveErro]: fatura.erro })

  const supabase = await createClient()
  const { data: venda } = await supabase.from('receitas_outras').select('cliente_id').eq('id', receitaId).maybeSingle()
  const erro = await pedirFaturaDeVenda(supabase, receitaId, (venda?.cliente_id as string | null) ?? null, fatura)
  if (erro) voltar(slug, { [chaveErro]: erro })
  voltar(slug, paraVouchers ? { voucher: 'fatura' } : { venda: 'fatura' })
}

export async function anularVendaProduto(formData: FormData) {
  const slug = formData.get('estudio_slug') as string
  const id = formData.get('id') as string
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  // A venda de um voucher anula-se pelo voucher (que só se deixa anular
  // enquanto não foi usado) — nunca só a linha do dinheiro.
  const { data: voucher } = await supabase.from('vouchers').select('id').eq('receita_id', id).maybeSingle()
  if (voucher) {
    const { error: erroVoucher } = await supabase.rpc('anular_voucher', { p_voucher: voucher.id, p_motivo: 'Venda anulada' })
    if (erroVoucher) voltarVendas(slug, { erroVenda: erroVoucher.message })
    voltarVendas(slug, { venda: 'anulada' })
  }
  const { error } = await supabase
    .from('receitas_outras')
    .update({ anulado_em: new Date().toISOString(), anulado_por: user?.id ?? null, motivo_anulacao: 'Venda anulada' })
    .eq('id', id)
    .eq('origem', 'venda')
  if (error) voltarVendas(slug, { erroVenda: error.message })
  voltarVendas(slug, { venda: 'anulada' })
}

// ── Vouchers de oferta ───────────────────────────────────────────────
// Vendem-se a quem normalmente não é cliente: fica o nome de quem compra
// e (se se souber) de quem vai receber. O dinheiro conta no dia da venda
// (receitas_outras, categoria Voucher). Mais tarde, na ficha de quem o
// vem usar, o voucher vira um pagamento do plano a 0 €.

function voltarVouchers(slug: string, params: Record<string, string> = {}): never {
  const qs = new URLSearchParams(params).toString()
  revalidatePath(`/painel/${slug}/pagamentos`)
  revalidatePath(`/painel/${slug}/fecho-caixa`)
  revalidatePath('/painel/admin', 'layout')
  redirect(`/painel/${slug}/pagamentos${qs ? `?${qs}` : ''}#vouchers`)
}

const dataOuNull = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)

export async function venderVoucher(formData: FormData) {
  const slug = formData.get('estudio_slug') as string
  const estudioId = Number(formData.get('estudio_id'))
  const planoId = campoOuNull(formData, 'plano_id')
  const metodo = campoOuNull(formData, 'metodo')
  const comprador = campoOuNull(formData, 'comprador_nome')
  const valorTexto = campoOuNull(formData, 'valor')
  if (!estudioId || !planoId || !metodo || !comprador || !valorTexto) {
    voltarVouchers(slug, { erroVoucher: 'Escolhe o plano, o valor, o método e o nome de quem compra.' })
  }
  if (!METODOS_VENDA.includes(metodo)) voltarVouchers(slug, { erroVoucher: 'Método de pagamento inválido.' })
  const valor = Number(valorTexto.replace(/\s/g, '').replace(',', '.'))
  if (!Number.isFinite(valor) || valor < 0) voltarVouchers(slug, { erroVoucher: 'O valor não é válido.' })
  const fatura = faturaDoFormulario(formData)
  if (fatura.erro) voltarVouchers(slug, { erroVoucher: fatura.erro })

  const supabase = await createClient()
  const quemFez = await lerQuemFez(formData)
  const { data: codigo, error } = await supabase.rpc('vender_voucher', {
    p_estudio: estudioId,
    p_plano: planoId,
    p_valor: Math.round(valor * 100) / 100,
    p_metodo: metodo,
    p_comprador: comprador.slice(0, 120),
    p_telefone: campoOuNull(formData, 'comprador_telefone')?.slice(0, 30) ?? null,
    p_beneficiario: campoOuNull(formData, 'beneficiario_nome')?.slice(0, 120) ?? null,
    p_usar_ate: dataOuNull(campoOuNull(formData, 'usar_ate')),
    p_nota: campoOuNull(formData, 'nota')?.slice(0, 300) ?? null,
    p_quem_fez: quemFez,
  })
  if (error) voltarVouchers(slug, { erroVoucher: error.message })

  // Voucher pedido na app do cliente: o pedido fecha-se e o cliente
  // recebe o código na app na próxima sincronização (segundos).
  const pedidoId = campoOuNull(formData, 'pedido_id')
  if (pedidoId) {
    const sessao = await getSessaoAtual()
    const { error: erroPedido } = await supabase
      .from('app_clientes_pedidos')
      .update({
        estado: 'aceite',
        resposta: respostaVoucherPronto(String(codigo), campoOuNull(formData, 'beneficiario_nome')?.slice(0, 60) ?? null),
        tratado_em: new Date().toISOString(),
        tratado_por: sessao.perfil?.id ?? null,
      })
      .eq('id', pedidoId)
      .eq('tipo', 'voucher')
      .eq('estado', 'em_analise')
    if (erroPedido) console.error(`Pedido de voucher da app não fechado: ${erroPedido.message}`)
  }

  // Fatura a quem comprou: o pedido nasce da venda (a pessoa pode nem
  // ter ficha) — o nome é o de quem compra, o NIF é o que foi indicado.
  {
    const { data: vendido } = await supabase.from('vouchers').select('receita_id').eq('codigo', String(codigo)).maybeSingle()
    const erroFatura = vendido?.receita_id
      ? await pedirFaturaDeVenda(supabase, vendido.receita_id as string, null, { ...fatura, nome: comprador })
      : 'não foi possível encontrar a venda do voucher.'
    if (erroFatura) {
      voltarVouchers(slug, { voucher: String(codigo), erroVoucher: `Voucher vendido, mas o pedido de fatura falhou: ${erroFatura}` })
    }
    voltarVouchers(slug, { voucher: String(codigo), fatura: 'pedida' })
  }
  voltarVouchers(slug, { voucher: String(codigo) })
}

export async function anularVoucher(formData: FormData) {
  const slug = formData.get('estudio_slug') as string
  const id = formData.get('id') as string
  const motivo = campoOuNull(formData, 'motivo')
  const supabase = await createClient()
  const { data: voucher } = await supabase
    .from('vouchers')
    .select('codigo, estudio_id, valor, comprador_nome')
    .eq('id', id)
    .maybeSingle()
  const { error } = await supabase.rpc('anular_voucher', { p_voucher: id, p_motivo: motivo })
  if (error) voltarVouchers(slug, { erroVoucher: error.message })

  // Como num pagamento anulado: a administração fica sempre a saber.
  if (voucher) {
    const { error: erroAlerta } = await supabase.from('alerts').insert({
      estudio_id: voucher.estudio_id,
      regra_chave: 'pagamento_anulado',
      severidade: 'Crítico' as const,
      titulo: `Voucher ${voucher.codigo} anulado (${Number(voucher.valor).toFixed(2).replace('.', ',')} €)`,
      descricao: `Comprado por ${voucher.comprador_nome}. ${motivo ? `Motivo indicado: ${motivo}.` : 'Sem motivo indicado.'} A venda deixou de contar no fecho de caixa.`,
    })
    if (erroAlerta) console.error(`Alerta de voucher anulado não criado: ${erroAlerta.message}`)
  }
  voltarVouchers(slug, { voucher: 'anulado' })
}

// Na ficha de pagamentos do cliente: gasta um voucher por usar e dá ao
// cliente o plano que o voucher vale, válido até à data indicada.
export async function usarVoucher(formData: FormData) {
  const estudioSlug = formData.get('estudio_slug') as string
  const clienteId = formData.get('cliente_id') as string
  const voucherId = campoOuNull(formData, 'voucher_id')
  const validoAte = dataOuNull(campoOuNull(formData, 'valido_ate'))
  function voltar(erro?: string): never {
    redirect(`/painel/${estudioSlug}/pagamentos/${clienteId}${erro ? `?error=${encodeURIComponent(erro)}` : ''}`)
  }
  if (!voucherId || !validoAte) voltar('Escolhe o voucher e até quando fica válido.')

  const supabase = await createClient()
  const quemFez = await lerQuemFez(formData)
  const [{ data: cliente }, { data: voucher }] = await Promise.all([
    supabase.from('clientes').select('estudio_id').eq('id', clienteId).maybeSingle(),
    supabase
      .from('vouchers')
      .select('estudio_id, plano:planos(sessoes_por_semana, servico_id)')
      .eq('id', voucherId)
      .maybeSingle(),
  ])
  if (!cliente || !voucher) voltar('Voucher não encontrado.')
  if (voucher.estudio_id !== cliente.estudio_id) voltar('Este voucher foi vendido noutro estúdio.')

  const { error } = await supabase.rpc('usar_voucher', {
    p_voucher: voucherId,
    p_cliente: clienteId,
    p_valido_ate: validoAte,
    p_quem_fez: quemFez,
  })
  if (error) voltar(error.message)

  const plano = voucher.plano as unknown as
    | { sessoes_por_semana: number | null; servico_id: number | null }
    | { sessoes_por_semana: number | null; servico_id: number | null }[]
    | null
  await ativarPeloPlano(supabase, clienteId, Array.isArray(plano) ? (plano[0] ?? null) : plano, hojeEmLisboa())

  revalidatePath(`/painel/${estudioSlug}/pagamentos`)
  revalidatePath(`/painel/${estudioSlug}/pagamentos/${clienteId}`)
  revalidatePath(`/painel/${estudioSlug}/clientes`)
  revalidatePath(`/painel/${estudioSlug}/clientes/${clienteId}`)
  revalidatePath('/painel/admin', 'layout')
  voltar()
}

// O que um pagamento de mensalidade faz ao cliente (seja pago na hora,
// seja com um voucher): Treino Personalizado → fica Ativo e com a
// frequência do plano; outro serviço → ativa a inscrição nesse serviço.
async function ativarPeloPlano(
  supabase: Awaited<ReturnType<typeof createClient>>,
  clienteId: string,
  plano: { sessoes_por_semana: number | null; servico_id: number | null } | null,
  dataPagamento: string
) {
  const servicoId = plano?.servico_id ?? SERVICO_PT
  if (servicoId === SERVICO_PT) {
    await supabase
      .from('clientes')
      .update({
        estado: 'Ativo',
        estado_automatico: true,
        cliente_pt: true,
        ...(plano?.sessoes_por_semana != null ? { frequencia_semanal: plano.sessoes_por_semana } : {}),
      })
      .eq('id', clienteId)
  } else {
    await ativarNoServico(supabase, clienteId, servicoId, dataPagamento)
  }
}

// Ativa (ou cria) a inscrição de um cliente noutro serviço, ao pagar a
// mensalidade desse serviço. Quem não é cliente de PT fica também com o
// estado geral Ativo (é o que as listas gerais mostram).
async function ativarNoServico(
  supabase: Awaited<ReturnType<typeof createClient>>,
  clienteId: string,
  servicoId: number,
  dataPagamento: string
) {
  const { data: atual } = await supabase
    .from('clientes_servicos')
    .select('inicio')
    .eq('cliente_id', clienteId)
    .eq('servico_id', servicoId)
    .maybeSingle()
  await supabase.from('clientes_servicos').upsert(
    {
      cliente_id: clienteId,
      servico_id: servicoId,
      estado: 'Ativo',
      estado_automatico: true,
      inicio: atual?.inicio ?? dataPagamento,
      saiu_em: null,
    },
    { onConflict: 'cliente_id,servico_id' }
  )
  await supabase.from('clientes').update({ estado: 'Ativo' }).eq('id', clienteId).eq('cliente_pt', false)
}
