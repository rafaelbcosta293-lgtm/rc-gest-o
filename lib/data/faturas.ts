import { hojeEmLisboa } from '@/lib/data/hoje'
// Pedidos de fatura (ZS Go) — lógica pura, sem acesso à base de dados.
//
// Fluxo: o instrutor carrega em "Pedir fatura" no registo do pagamento →
// nasce um pedido "pendente" com um rascunho pré-preenchido (montado aqui)
// → a administração revê/edita o rascunho e decide: emitir no ZS Go ou
// rejeitar. Nada é enviado às Finanças sem essa validação.

export type EstadoPedidoFatura = 'pendente' | 'a_emitir' | 'emitida' | 'rejeitada' | 'erro'

export type TipoLinhaFatura = 'mensalidade' | 'inscricao' | 'seguro' | 'reativacao' | 'outro'

// Tipos de documento aceites pela API do ZS Go que fazem sentido aqui:
// FR = Fatura-Recibo (já pago, o caso normal), FA = Fatura.
export type TipoDocumentoFatura = 'FR' | 'FA'

export type LinhaRascunho = {
  tipo: TipoLinhaFatura
  descricao: string
  produto_referencia: string | null
  quantidade: number
  // Preço unitário COM IVA (o que o cliente paga). A API do ZS Go recebe
  // o preço sem IVA — a conversão é feita só no momento de emitir.
  preco_com_iva: number
  iva: number
  // Serviço da mensalidade (pt, acompanhado, pilates…) — cada serviço
  // tem o seu artigo no ZS Go, lembrado à parte.
  servico_chave?: string | null
  // Plano da mensalidade: cada plano (Express 4, Premium 8…) pode ter o
  // seu artigo no ZS Go, escolhido em Serviços / Produtos.
  plano_id?: string | null
}

export type RascunhoFatura = {
  cliente: {
    nome: string
    nif: string | null
    morada: string | null
    codigo_postal: string | null
    cidade: string | null
    email: string | null
  }
  documento: {
    tipo: TipoDocumentoFatura
    data: string
    metodo: string | null
    zsgo_metodo_id: string | null
    notas: string | null
    enviar_email: boolean
  }
  linhas: LinhaRascunho[]
}

export const IVA_POR_OMISSAO = 23

export const ROTULO_TIPO_LINHA: Record<TipoLinhaFatura, string> = {
  mensalidade: 'Mensalidade',
  inscricao: 'Inscrição',
  seguro: 'Seguro',
  reativacao: 'Reativação',
  outro: 'Outro',
}

export const ROTULO_ESTADO_PEDIDO: Record<EstadoPedidoFatura, string> = {
  pendente: 'Fatura pedida',
  a_emitir: 'A emitir…',
  emitida: 'Fatura emitida',
  rejeitada: 'Pedido rejeitado',
  erro: 'Fatura pedida',
}

const MESES_PT = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]

// "45,00" / "18.5" / null → número (0 se não der para ler).
export function numeroConfig(valor: string | null | undefined): number {
  if (!valor) return 0
  const n = Number(valor.replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : 0
}

export function arredondar(n: number, casas = 2): number {
  const f = 10 ** casas
  return Math.round((n + Number.EPSILON) * f) / f
}

// Chave de config para lembrar o produto do ZS Go escolhido por tipo de
// linha. A mensalidade é lembrada por serviço (cada serviço tem o seu
// artigo no ZS Go); a do Treino Personalizado mantém a chave de sempre.
export function chaveProduto(tipo: TipoLinhaFatura, servicoChave?: string | null): string {
  if (tipo === 'mensalidade' && servicoChave && servicoChave !== 'pt') return `zsgo_produto_mensalidade_${servicoChave}`
  return `zsgo_produto_${tipo}`
}

// Quantas faturas se emitem de uma vez com "Emitir selecionadas" (cada
// uma demora alguns segundos no ZS Go; o servidor tem 5 minutos).
export const MAXIMO_EMITIR_SELECIONADAS = 40

// Artigo do ZS Go de um plano (mensalidade), escolhido em Serviços /
// Produtos. Vazio = usa o artigo do serviço.
export function chavePlano(planoId: string): string {
  return `zsgo_produto_plano_${planoId}`
}

// Artigo de uma linha pelo que está em config: o do plano, se houver;
// senão o do tipo de linha (e serviço, na mensalidade).
export function artigoDaConfig(
  l: Pick<LinhaRascunho, 'tipo' | 'servico_chave' | 'plano_id'>,
  config: Record<string, string | null>
): string | null {
  if (l.tipo === 'mensalidade' && l.plano_id && config[chavePlano(l.plano_id)]) return config[chavePlano(l.plano_id)] || null
  return config[chaveProduto(l.tipo, l.tipo === 'mensalidade' ? l.servico_chave : null)] || null
}

// Chave de config para lembrar o método de pagamento do ZS Go por método da app.
export function chaveMetodo(metodo: string): string {
  const slug = metodo
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
  return `zsgo_metodo_${slug}`
}

// Validação do NIF português (9 dígitos + dígito de controlo).
export function nifValido(nif: string): boolean {
  const d = nif.replace(/\s/g, '')
  if (!/^\d{9}$/.test(d)) return false
  if (!'1235689'.includes(d[0])) return false
  const soma = d
    .slice(0, 8)
    .split('')
    .reduce((acc, c, i) => acc + Number(c) * (9 - i), 0)
  const resto = soma % 11
  const controlo = resto < 2 ? 0 : 11 - resto
  return controlo === Number(d[8])
}

export function normalizarNif(nif: string | null | undefined): string | null {
  if (!nif) return null
  const d = nif.replace(/[^\d]/g, '')
  return d === '' ? null : d
}

export type DadosParaRascunho = {
  pagamento: {
    valor: number
    desconto: number
    metodo: string | null
    data_pagamento: string
    valido_ate: string
    inclui_inscricao: boolean
    inclui_seguro: boolean
    inclui_reativacao: boolean
    // Valor pago de cada taxa (pagamentos novos). Vazio nos antigos, em
    // que a taxa só estava marcada e se usa o preço de tabela.
    valor_inscricao?: number | null
    valor_seguro?: number | null
    valor_reativacao?: number | null
    nota: string | null
    // false = pagamento só de um extra (ex.: "registar só o seguro"): o
    // plano que lá está é só o do último pagamento, não foi pago agora.
    mensalidade?: boolean
  }
  plano: { id?: string | null; nome: string; valor: number; servicoChave?: string | null } | null
  cliente: {
    nome: string
    nif: string | null
    morada: string | null
    codigo_postal: string | null
    cidade: string | null
    email: string | null
  }
  // Linhas de "config" (preços de inscrição/seguro/reativação e
  // produtos/métodos do ZS Go já escolhidos antes).
  config: Record<string, string | null>
}

// Monta o rascunho pré-preenchido a partir do pagamento registado.
// Uma linha por cada opção escolhida no registo do pagamento — pacote
// (plano), inscrição, seguro, reativação — cada uma com o seu preço de
// tabela (a mensalidade já com o desconto registado nesse pagamento
// descontado). Não se tenta dividir mais nenhuma diferença: se mesmo
// assim o valor pago não bater certo, o editor da Administração
// mostra-a e pode-se acertar à mão.
export function montarRascunho(d: DadosParaRascunho): RascunhoFatura {
  const { pagamento: p, config } = d
  // A mensalidade usa o artigo do serviço do plano (sem cair no do PT:
  // se ainda não houver um escolhido para esse serviço, fica por escolher).
  const servicoChave = d.plano?.servicoChave ?? null
  const planoId = d.plano?.id ?? null
  const linha = (tipo: TipoLinhaFatura, descricao: string, preco: number): LinhaRascunho => ({
    tipo,
    descricao,
    produto_referencia: artigoDaConfig({ tipo, servico_chave: servicoChave, plano_id: tipo === 'mensalidade' ? planoId : null }, config),
    quantidade: 1,
    preco_com_iva: arredondar(preco),
    iva: IVA_POR_OMISSAO,
    ...(tipo === 'mensalidade' && servicoChave ? { servico_chave: servicoChave } : {}),
    ...(tipo === 'mensalidade' && planoId ? { plano_id: planoId } : {}),
  })

  const [ano, mes] = p.data_pagamento.split('-').map(Number)
  const periodo = `${MESES_PT[(mes ?? 1) - 1]} ${ano}`

  // Pagamento novo: cada taxa tem o valor que foi mesmo pago (com o
  // desconto que tiver tido) e o "valor" é o total.
  const comValoresDasTaxas = p.valor_inscricao != null || p.valor_seguro != null || p.valor_reativacao != null
  const taxas = () => {
    if (p.inclui_inscricao) linhas.push(linha('inscricao', 'Taxa de inscrição', p.valor_inscricao ?? numeroConfig(config.taxa_inscricao)))
    if (p.inclui_seguro) linhas.push(linha('seguro', 'Seguro anual', p.valor_seguro ?? numeroConfig(config.seguro_anual)))
    if (p.inclui_reativacao) linhas.push(linha('reativacao', 'Taxa de reativação', p.valor_reativacao ?? numeroConfig(config.taxa_reativacao)))
  }

  const linhas: LinhaRascunho[] = []
  if (p.mensalidade === false) {
    if (comValoresDasTaxas) taxas()
    // Só o extra, pelo valor que foi mesmo pago.
    else linhas.push(p.inclui_seguro ? linha('seguro', 'Seguro anual', Number(p.valor)) : linha('outro', p.nota || 'Pagamento', Number(p.valor)))
  } else {
    if (d.plano) {
      const precoComDesconto = comValoresDasTaxas
        ? Number(p.valor) - Number(p.valor_inscricao ?? 0) - Number(p.valor_seguro ?? 0) - Number(p.valor_reativacao ?? 0)
        : Number(d.plano.valor) - (p.desconto || 0)
      linhas.push(linha('mensalidade', `Mensalidade ${d.plano.nome} — ${periodo}`, precoComDesconto))
    }
    taxas()
  }
  // Sem nada selecionado (não devia acontecer): uma linha com o valor pago.
  if (linhas.length === 0) linhas.push(linha('mensalidade', `Mensalidade — ${periodo}`, Number(p.valor)))

  return {
    cliente: {
      nome: d.cliente.nome,
      nif: normalizarNif(d.cliente.nif),
      morada: d.cliente.morada,
      codigo_postal: d.cliente.codigo_postal,
      cidade: d.cliente.cidade,
      email: d.cliente.email,
    },
    documento: {
      tipo: 'FR',
      data: p.data_pagamento,
      metodo: p.metodo,
      zsgo_metodo_id: p.metodo ? config[chaveMetodo(p.metodo)] || null : null,
      notas: null,
      enviar_email: false,
    },
    linhas,
  }
}

// Nome que vai na fatura quando quem compra não quis dizer quem é.
export const CONSUMIDOR_FINAL = 'Consumidor final'

// Fatura em "Consumidor final": sem nome, NIF nem morada de ninguém (a
// escolha do registo do pagamento quando o cliente não quer contribuinte).
export function paraConsumidorFinal(r: RascunhoFatura): RascunhoFatura {
  return {
    ...r,
    cliente: { nome: CONSUMIDOR_FINAL, nif: null, morada: null, codigo_postal: null, cidade: null, email: null },
    documento: { ...r.documento, enviar_email: false },
  }
}

export function ehConsumidorFinal(r: Pick<RascunhoFatura, 'cliente'>): boolean {
  return !normalizarNif(r.cliente.nif) && r.cliente.nome.trim() === CONSUMIDOR_FINAL
}

// Completa um rascunho com o artigo e o método do ZS Go que a app já
// aprendeu (escolhidos numa emissão anterior), só onde ainda estão em
// branco — nunca troca o que já lá está. Serve para emitir em lote os
// pedidos antigos, feitos antes de essas escolhas estarem guardadas.
export function completarComConfig(r: RascunhoFatura, config: Record<string, string | null>): RascunhoFatura {
  return {
    ...r,
    documento: {
      ...r.documento,
      // O método do ZS Go vem sempre de Administração → Acessos (um por
      // método da app), mesmo que o rascunho tenha guardado outro quando
      // foi criado: corrigir lá corrige também os pedidos pendentes.
      zsgo_metodo_id: (r.documento.metodo ? config[chaveMetodo(r.documento.metodo)] || null : null) || r.documento.zsgo_metodo_id || null,
    },
    linhas: r.linhas.map((l) => {
      // O artigo escolhido para o plano manda sempre, também nos pedidos
      // pendentes que já tinham outro guardado.
      const doPlano = l.tipo === 'mensalidade' && l.plano_id ? config[chavePlano(l.plano_id)] || null : null
      if (doPlano) return { ...l, produto_referencia: doPlano }
      return l.produto_referencia || l.tipo === 'outro' ? l : { ...l, produto_referencia: artigoDaConfig(l, config) }
    }),
  }
}

export type DadosParaRascunhoDeVenda = {
  venda: { descricao: string; valor: number; quantidade: number; metodo: string | null; data: string }
  // Voucher: vende-se já o plano, por isso usa o artigo da mensalidade
  // desse serviço. Produto (bar, merchandising…): artigo a escolher.
  voucher?: { codigo: string; plano: string; servicoChave: string | null; planoId?: string | null } | null
  comprador: {
    nome: string | null
    nif: string | null
    morada?: string | null
    codigo_postal?: string | null
    cidade?: string | null
    email?: string | null
  }
  config: Record<string, string | null>
}

// Rascunho da fatura de uma venda que não é um pagamento de cliente
// (produto ou voucher): uma linha só, com o que foi pago.
export function montarRascunhoDeVenda(d: DadosParaRascunhoDeVenda): RascunhoFatura {
  const { venda: v, config } = d
  const total = arredondar(Number(v.valor))
  // Divide pela quantidade só quando dá um preço certo ao cêntimo.
  const unitario = arredondar(total / (v.quantidade || 1))
  const certo = v.quantidade > 1 && arredondar(unitario * v.quantidade) === total
  const linha: LinhaRascunho = d.voucher
    ? {
        tipo: 'mensalidade',
        descricao: `Voucher ${d.voucher.codigo} — ${d.voucher.plano}`,
        produto_referencia: artigoDaConfig({ tipo: 'mensalidade', servico_chave: d.voucher.servicoChave, plano_id: d.voucher.planoId ?? null }, config),
        quantidade: 1,
        preco_com_iva: total,
        iva: IVA_POR_OMISSAO,
        ...(d.voucher.servicoChave ? { servico_chave: d.voucher.servicoChave } : {}),
        ...(d.voucher.planoId ? { plano_id: d.voucher.planoId } : {}),
      }
    : {
        tipo: 'outro',
        // "2 × Água" → "Água" quando a quantidade vai na sua coluna.
        descricao: certo ? v.descricao.replace(/^\d+\s*×\s*/, '') : v.descricao,
        produto_referencia: null,
        quantidade: certo ? v.quantidade : 1,
        preco_com_iva: certo ? unitario : total,
        iva: IVA_POR_OMISSAO,
      }
  return {
    cliente: {
      nome: d.comprador.nome?.trim() || CONSUMIDOR_FINAL,
      nif: normalizarNif(d.comprador.nif),
      morada: d.comprador.morada ?? null,
      codigo_postal: d.comprador.codigo_postal ?? null,
      cidade: d.comprador.cidade ?? null,
      email: d.comprador.email ?? null,
    },
    documento: {
      tipo: 'FR',
      data: v.data,
      metodo: v.metodo,
      zsgo_metodo_id: v.metodo ? config[chaveMetodo(v.metodo)] || null : null,
      notas: null,
      enviar_email: false,
    },
    linhas: [linha],
  }
}

// A fatura nunca sai com data anterior a hoje (pedido do Rafael, 23 dez
// 2026): um pagamento de um mês que o contabilista já fechou não pode
// cair nesse mês, e o ZS Go exige datas por ordem dentro da série. A data
// real do pagamento e o mês a que se refere continuam na app (lista e
// descrição da linha), só para informação.
export function dataDaFatura(data: string | null | undefined, hoje: string): string {
  return !data || data < hoje ? hoje : data
}

export function totalRascunho(r: Pick<RascunhoFatura, 'linhas'>): number {
  return arredondar(r.linhas.reduce((s, l) => s + l.quantidade * l.preco_com_iva, 0))
}

// Preço sem IVA, como a API do ZS Go espera (unit_price_net). Usa 4
// casas para o total com IVA calculado pelo ZS Go bater ao cêntimo.
export function precoSemIva(precoComIva: number, iva: number): number {
  return arredondar(precoComIva / (1 + iva / 100), 4)
}

// Lê e valida o rascunho vindo do formulário do editor (Administração).
export function rascunhoDoFormulario(fd: FormData): RascunhoFatura {
  const txt = (k: string) => {
    const v = fd.get(k)
    return typeof v === 'string' && v.trim() !== '' ? v.trim() : null
  }
  const lista = (k: string) => fd.getAll(k).map((v) => (typeof v === 'string' ? v.trim() : ''))

  const tipos = lista('linha_tipo')
  const descricoes = lista('linha_descricao')
  const produtos = lista('linha_produto')
  const quantidades = lista('linha_quantidade')
  const precos = lista('linha_preco')
  const ivas = lista('linha_iva')
  const servicos = lista('linha_servico')
  const planos = lista('linha_plano')

  const linhas: LinhaRascunho[] = descricoes.map((descricao, i) => ({
    tipo: (Object.keys(ROTULO_TIPO_LINHA).includes(tipos[i]) ? tipos[i] : 'outro') as TipoLinhaFatura,
    descricao,
    produto_referencia: produtos[i] || null,
    quantidade: Number((quantidades[i] || '1').replace(',', '.')) || 0,
    preco_com_iva: arredondar(Number((precos[i] || '0').replace(',', '.')) || 0),
    iva: Number((ivas[i] || String(IVA_POR_OMISSAO)).replace(',', '.')),
    ...(servicos[i] ? { servico_chave: servicos[i] } : {}),
    ...(planos[i] ? { plano_id: planos[i] } : {}),
  }))

  const tipoDoc = txt('documento_tipo')
  return {
    cliente: {
      nome: txt('cliente_nome') ?? '',
      nif: normalizarNif(txt('cliente_nif')),
      morada: txt('cliente_morada'),
      codigo_postal: txt('cliente_codigo_postal'),
      cidade: txt('cliente_cidade'),
      email: txt('cliente_email'),
    },
    documento: {
      tipo: tipoDoc === 'FA' ? 'FA' : 'FR',
      data: txt('documento_data') ?? hojeEmLisboa(),
      metodo: txt('documento_metodo'),
      zsgo_metodo_id: txt('documento_zsgo_metodo_id'),
      notas: txt('documento_notas'),
      enviar_email: fd.get('documento_enviar_email') === 'on',
    },
    linhas,
  }
}

// Problemas que impedem a emissão (lista vazia = pode emitir).
export function problemasParaEmitir(r: RascunhoFatura): string[] {
  const p: string[] = []
  if (!r.cliente.nome.trim()) p.push('Falta o nome do cliente.')
  if (r.cliente.nif && !nifValido(r.cliente.nif)) p.push(`O NIF ${r.cliente.nif} não é válido.`)
  if (r.linhas.length === 0) p.push('A fatura não tem linhas.')
  r.linhas.forEach((l, i) => {
    const n = i + 1
    if (!l.produto_referencia) p.push(`Linha ${n}: escolhe o artigo do ZS Go.`)
    if (!(l.quantidade > 0)) p.push(`Linha ${n}: a quantidade tem de ser maior que 0.`)
    if (!(l.preco_com_iva >= 0)) p.push(`Linha ${n}: preço inválido.`)
    if (![0, 6, 13, 23].includes(l.iva)) p.push(`Linha ${n}: taxa de IVA ${l.iva}% não é uma taxa portuguesa válida.`)
  })
  if (r.documento.tipo === 'FR' && !r.documento.zsgo_metodo_id) {
    p.push('Fatura-Recibo: escolhe o método de pagamento do ZS Go.')
  }
  if (r.documento.enviar_email && !r.cliente.email) p.push('Pediste envio por email mas o cliente não tem email.')
  // Sem NIF a AT só aceita faturas até 1000 € (consumidor final).
  if (!r.cliente.nif && totalRascunho(r) >= 1000) p.push('Sem NIF, a fatura tem de ser inferior a 1000 €.')
  return p
}
