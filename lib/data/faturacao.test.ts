import { describe, expect, it } from 'vitest'
import { metodoFaturacao, prontaAEmitir, totaisPorMetodo, type LinhaFaturacao } from './faturacao'
import { completarComConfig, ehConsumidorFinal, paraConsumidorFinal, CONSUMIDOR_FINAL, type RascunhoFatura } from './faturas'

const rascunho: RascunhoFatura = {
  cliente: { nome: 'Ana Silva', nif: '123456789', morada: 'Rua A', codigo_postal: '2495-000', cidade: 'Fátima', email: 'a@b.pt' },
  documento: { tipo: 'FR', data: '2026-12-01', metodo: 'Numerário', zsgo_metodo_id: null, notas: null, enviar_email: true },
  linhas: [
    { tipo: 'mensalidade', descricao: 'Mensalidade', produto_referencia: 'MENS', quantidade: 1, preco_com_iva: 100, iva: 23 },
    { tipo: 'seguro', descricao: 'Seguro anual', produto_referencia: null, quantidade: 1, preco_com_iva: 30, iva: 23 },
  ],
}

const linha = (x: Partial<LinhaFaturacao>): LinhaFaturacao => ({
  origem: 'pagamento',
  id: 'p1',
  estudioId: 1,
  data: '2026-12-01',
  cliente: 'Ana',
  descricao: 'Mensalidade',
  metodo: 'MB Way',
  valor: 100,
  recebidoPor: null,
  confirmado: true,
  pedido: { id: 'f1', estado: 'pendente', numero: null, pdf: null, consumidorFinal: false, temNif: true, problemas: [], erro: null },
  ...x,
})

describe('faturação', () => {
  it('consumidor final tira o nome, o NIF, a morada e o envio por email', () => {
    const cf = paraConsumidorFinal(rascunho)
    expect(cf.cliente).toEqual({ nome: CONSUMIDOR_FINAL, nif: null, morada: null, codigo_postal: null, cidade: null, email: null })
    expect(cf.documento.enviar_email).toBe(false)
    expect(cf.linhas).toEqual(rascunho.linhas)
    expect(ehConsumidorFinal(cf)).toBe(true)
    expect(ehConsumidorFinal(rascunho)).toBe(false)
  })

  it('completar só preenche o que está em branco, com o que a app já sabe', () => {
    const r = completarComConfig(rascunho, { zsgo_metodo_numerario: 'M-NUM', zsgo_produto_seguro: 'SEG', zsgo_produto_mensalidade: 'OUTRO' })
    expect(r.documento.zsgo_metodo_id).toBe('M-NUM')
    expect(r.linhas[0].produto_referencia).toBe('MENS')
    expect(r.linhas[1].produto_referencia).toBe('SEG')
    expect(completarComConfig(rascunho, {})).toEqual(rascunho)
  })

  it('o Multibanco aparece como TPA', () => {
    expect(metodoFaturacao('Multibanco')).toBe('TPA')
    expect(metodoFaturacao(null)).toBe('Sem método')
  })

  it('só está pronta a emitir se o dinheiro foi confirmado e não há nada a rever', () => {
    expect(prontaAEmitir(linha({}))).toBe(true)
    expect(prontaAEmitir(linha({ confirmado: false }))).toBe(false)
    expect(prontaAEmitir(linha({ pedido: null }))).toBe(false)
    expect(prontaAEmitir(linha({ pedido: { ...linha({}).pedido!, problemas: ['x'] } }))).toBe(false)
    expect(prontaAEmitir(linha({ pedido: { ...linha({}).pedido!, estado: 'emitida' } }))).toBe(false)
    expect(prontaAEmitir(linha({ pedido: { ...linha({}).pedido!, estado: 'erro' } }))).toBe(true)
  })

  it('totais por método contam valor e confirmados', () => {
    const t = totaisPorMetodo([linha({}), linha({ id: 'p2', valor: 50.5, confirmado: false }), linha({ id: 'p3', metodo: 'Numerário', valor: 20 })])
    expect(t).toEqual([
      { metodo: 'MB Way', valor: 150.5, n: 2, confirmados: 1 },
      { metodo: 'Numerário', valor: 20, n: 1, confirmados: 1 },
    ])
  })
})
