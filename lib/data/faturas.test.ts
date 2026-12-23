import { describe, it, expect } from 'vitest'
import {
  artigoDaConfig,
  completarComConfig,
  dataDaFatura,
  montarRascunho,
  montarRascunhoDeVenda,
  CONSUMIDOR_FINAL,
  nifValido,
  precoSemIva,
  totalRascunho,
  problemasParaEmitir,
  chaveMetodo,
} from './faturas'

const config = {
  taxa_inscricao: '45,00',
  seguro_anual: '18,50',
  taxa_reativacao: '20,00',
  zsgo_produto_mensalidade: 'MENS',
  zsgo_metodo_mb_way: '7',
}
const cliente = { nome: 'Ana', nif: '123 456 789', morada: null, codigo_postal: null, cidade: null, email: null }
const pagamento = {
  valor: 113.5,
  desconto: 0,
  metodo: 'MB Way',
  data_pagamento: '2026-11-11',
  valido_ate: '2026-11-30',
  inclui_inscricao: true,
  inclui_seguro: true,
  inclui_reativacao: false,
  nota: null,
}

describe('montarRascunho', () => {
  it('a mensalidade de cada serviço usa o artigo desse serviço (sem cair no do PT)', () => {
    const base = { pagamento: { ...pagamento, inclui_inscricao: false, inclui_seguro: false }, cliente }
    const pt = montarRascunho({ ...base, plano: { nome: 'Express 4', valor: 110, servicoChave: 'pt' }, config })
    expect(pt.linhas[0].produto_referencia).toBe('MENS')
    const pilatesSemArtigo = montarRascunho({ ...base, plano: { nome: 'Pilates 1×', valor: 60, servicoChave: 'pilates' }, config })
    expect(pilatesSemArtigo.linhas[0]).toMatchObject({ produto_referencia: null, servico_chave: 'pilates' })
    const pilates = montarRascunho({
      ...base,
      plano: { nome: 'Pilates 1×', valor: 60, servicoChave: 'pilates' },
      config: { ...config, zsgo_produto_mensalidade_pilates: 'PIL' },
    })
    expect(pilates.linhas[0].produto_referencia).toBe('PIL')
  })

  it('cria uma linha por opção escolhida, com o preço de tabela de cada uma', () => {
    const r = montarRascunho({ pagamento, plano: { nome: 'TA 2x', valor: 69 }, cliente, config })
    expect(r.linhas.map((l) => [l.tipo, l.preco_com_iva])).toEqual([
      ['mensalidade', 69],
      ['inscricao', 45],
      ['seguro', 18.5],
    ])
    expect(r.linhas[0].produto_referencia).toBe('MENS')
    expect(r.linhas[0].descricao).toBe('Mensalidade TA 2x — novembro 2026')
    expect(totalRascunho(r)).toBe(132.5)
    expect(r.documento).toMatchObject({ tipo: 'FR', zsgo_metodo_id: '7' })
    expect(r.cliente.nif).toBe('123456789')
  })

  it('sem nenhuma opção escolhida usa o valor pago numa única linha', () => {
    const r = montarRascunho({
      pagamento: { ...pagamento, valor: 30, inclui_inscricao: false, inclui_seguro: false },
      plano: null,
      cliente,
      config,
    })
    expect(r.linhas).toHaveLength(1)
    expect(r.linhas[0]).toMatchObject({ tipo: 'mensalidade', preco_com_iva: 30 })
  })

  it('desconta o desconto do pagamento ao preço de tabela da mensalidade', () => {
    const r = montarRascunho({
      pagamento: { ...pagamento, desconto: 40, inclui_inscricao: false, inclui_seguro: false },
      plano: { nome: 'Express 8', valor: 220 },
      cliente,
      config,
    })
    expect(r.linhas).toEqual([
      expect.objectContaining({ tipo: 'mensalidade', preco_com_iva: 180 }),
    ])
  })
})

describe('pagamento só do seguro', () => {
  it('fatura só o seguro, pelo valor pago — o plano que lá está não foi pago agora', () => {
    const r = montarRascunho({
      pagamento: { ...pagamento, valor: 20, inclui_inscricao: false, inclui_seguro: true, mensalidade: false },
      plano: { nome: 'Express 4', valor: 110, servicoChave: 'pt' },
      cliente,
      config,
    })
    expect(r.linhas).toHaveLength(1)
    expect(r.linhas[0]).toMatchObject({ tipo: 'seguro', preco_com_iva: 20 })
    expect(totalRascunho(r)).toBe(20)
  })
})

describe('taxas com o valor pago (registo novo)', () => {
  it('usa o valor pago de cada taxa e a mensalidade é o total sem as taxas', () => {
    const r = montarRascunho({
      pagamento: { ...pagamento, valor: 359.5, desconto: 0, valor_inscricao: 30, valor_seguro: 18.5, valor_reativacao: null },
      plano: { nome: 'Express 8', valor: 330 },
      cliente,
      config,
    })
    expect(r.linhas.map((l) => [l.tipo, l.preco_com_iva])).toEqual([
      ['mensalidade', 311],
      ['inscricao', 30],
      ['seguro', 18.5],
    ])
    expect(totalRascunho(r)).toBe(359.5)
  })

  it('só taxas: uma linha por taxa, com o valor pago', () => {
    const r = montarRascunho({
      pagamento: {
        ...pagamento,
        valor: 63.5,
        mensalidade: false,
        valor_inscricao: 45,
        valor_seguro: 18.5,
        valor_reativacao: null,
      },
      plano: { nome: 'Express 8', valor: 330 },
      cliente,
      config,
    })
    expect(r.linhas.map((l) => [l.tipo, l.preco_com_iva])).toEqual([
      ['inscricao', 45],
      ['seguro', 18.5],
    ])
  })
})

describe('montarRascunhoDeVenda', () => {
  const venda = { descricao: 'Água 0,5 L', valor: 1.5, quantidade: 1, metodo: 'MB Way', data: '2026-12-01' }
  it('produto a quem não é cliente: consumidor final, uma linha "outro" por escolher', () => {
    const r = montarRascunhoDeVenda({ venda, comprador: { nome: null, nif: null }, config })
    expect(r.cliente).toMatchObject({ nome: CONSUMIDOR_FINAL, nif: null })
    expect(r.linhas).toEqual([
      { tipo: 'outro', descricao: 'Água 0,5 L', produto_referencia: null, quantidade: 1, preco_com_iva: 1.5, iva: 23 },
    ])
    expect(r.documento).toMatchObject({ tipo: 'FR', data: '2026-12-01', metodo: 'MB Way', zsgo_metodo_id: '7' })
  })
  it('várias unidades: quantidade e preço unitário quando a conta dá certa', () => {
    const r = montarRascunhoDeVenda({
      venda: { ...venda, descricao: '3 × Água 0,5 L', valor: 4.5, quantidade: 3 },
      comprador: { nome: 'Rui', nif: '123456789' },
      config,
    })
    expect(r.linhas[0]).toMatchObject({ descricao: 'Água 0,5 L', quantidade: 3, preco_com_iva: 1.5 })
    expect(totalRascunho(r)).toBe(4.5)
    expect(r.cliente).toMatchObject({ nome: 'Rui', nif: '123456789' })
  })
  it('várias unidades com total acertado à mão: uma linha com o total', () => {
    const r = montarRascunhoDeVenda({
      venda: { ...venda, descricao: '3 × Água 0,5 L', valor: 4, quantidade: 3 },
      comprador: { nome: null, nif: null },
      config,
    })
    expect(r.linhas[0]).toMatchObject({ descricao: '3 × Água 0,5 L', quantidade: 1, preco_com_iva: 4 })
  })
  it('voucher: usa o artigo da mensalidade do serviço do plano e o nome de quem comprou', () => {
    const r = montarRascunhoDeVenda({
      venda: { descricao: 'V26-0001 · Express 4 · comprado por Ana', valor: 100, quantidade: 1, metodo: 'Numerário', data: '2026-12-01' },
      voucher: { codigo: 'V26-0001', plano: 'Express 4', servicoChave: 'pt' },
      comprador: { nome: 'Ana', nif: null },
      config,
    })
    expect(r.linhas[0]).toMatchObject({
      tipo: 'mensalidade',
      descricao: 'Voucher V26-0001 — Express 4',
      produto_referencia: 'MENS',
      preco_com_iva: 100,
      servico_chave: 'pt',
    })
    expect(r.documento.zsgo_metodo_id).toBeNull()
  })
})

describe('validações', () => {
  it('valida NIF português', () => {
    expect(nifValido('123456789')).toBe(true)
    expect(nifValido('123456780')).toBe(false)
  })

  it('converte preço com IVA para sem IVA com 4 casas', () => {
    expect(precoSemIva(69, 23)).toBe(56.0976)
  })

  it('obriga a escolher o artigo do ZS Go em cada linha', () => {
    const r = montarRascunho({ pagamento, plano: { nome: 'X', valor: 60 }, cliente, config })
    expect(problemasParaEmitir(r).some((p) => p.startsWith('Linha 2'))).toBe(true)
  })

  it('gera chaves de método sem acentos', () => {
    expect(chaveMetodo('Numerário')).toBe('zsgo_metodo_numerario')
  })
})

describe('dataDaFatura', () => {
  it('nunca sai com data anterior a hoje', () => {
    expect(dataDaFatura('2026-11-15', '2026-12-23')).toBe('2026-12-23')
    expect(dataDaFatura('2026-12-22', '2026-12-23')).toBe('2026-12-23')
    expect(dataDaFatura('2026-12-23', '2026-12-23')).toBe('2026-12-23')
    expect(dataDaFatura(null, '2026-12-23')).toBe('2026-12-23')
  })
})

describe('método de pagamento da fatura', () => {
  it('vem de Administração → Acessos, mesmo que o rascunho tenha outro', () => {
    const r = {
      cliente: { nome: 'X', nif: null, morada: null, codigo_postal: null, cidade: null, email: null },
      documento: { tipo: 'FR' as const, data: '2026-12-23', metodo: 'MB Way', zsgo_metodo_id: 'codigo-transferencia', notas: null, enviar_email: false },
      linhas: [],
    }
    expect(completarComConfig(r, { zsgo_metodo_mb_way: 'codigo-mbway' }).documento.zsgo_metodo_id).toBe('codigo-mbway')
    expect(completarComConfig(r, {}).documento.zsgo_metodo_id).toBe('codigo-transferencia')
  })
})

describe('artigo de cada mensalidade', () => {
  const linha = { tipo: 'mensalidade' as const, descricao: 'Mensalidade Express 4 — dezembro 2026', produto_referencia: 'PTE8', quantidade: 1, preco_com_iva: 50, iva: 23, servico_chave: 'pt', plano_id: 'p1' }
  const r = {
    cliente: { nome: 'X', nif: null, morada: null, codigo_postal: null, cidade: null, email: null },
    documento: { tipo: 'FR' as const, data: '2026-12-23', metodo: null, zsgo_metodo_id: null, notas: null, enviar_email: false },
    linhas: [linha],
  }
  it('o artigo do plano manda, mesmo nos pendentes com outro guardado', () => {
    expect(completarComConfig(r, { zsgo_produto_plano_p1: 'PTE4' }).linhas[0].produto_referencia).toBe('PTE4')
  })
  it('sem artigo do plano, fica o que estava, ou o do serviço', () => {
    expect(completarComConfig(r, { zsgo_produto_mensalidade: 'PT' }).linhas[0].produto_referencia).toBe('PTE8')
    expect(artigoDaConfig({ tipo: 'mensalidade', servico_chave: 'pt', plano_id: 'p1' }, { zsgo_produto_mensalidade: 'PT' })).toBe('PT')
  })
})
