import { describe, it, expect } from 'vitest'
import { colunasDasTaxas, lerEuros, nomeDasTaxas, precosDasTaxas, somarTaxas, taxasDoFormulario } from './taxas'
import { descricaoPagamento } from './fechoCaixa'

const form = (campos: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(campos)) f.set(k, v)
  return f
}

describe('taxas', () => {
  it('lê euros com vírgula ou ponto', () => {
    expect(lerEuros('18,50')).toBe(18.5)
    expect(lerEuros(' 45 ')).toBe(45)
    expect(lerEuros('')).toBeNull()
    expect(lerEuros('abc')).toBeNull()
  })

  it('preços de tabela vêm da configuração (0 se faltar)', () => {
    expect(precosDasTaxas({ taxa_inscricao: '45,00', seguro_anual: '18,50' })).toEqual({ inscricao: 45, seguro: 18.5, reativacao: 0 })
  })

  it('só conta as taxas escolhidas, cada uma com o seu valor (com desconto)', () => {
    const { taxas, erro } = taxasDoFormulario(form({ taxa_inscricao: '30', taxa_seguro: '18.5' }))
    expect(erro).toBeNull()
    expect(taxas).toEqual({ inscricao: 30, seguro: 18.5 })
    expect(somarTaxas(taxas)).toBe(48.5)
    expect(colunasDasTaxas(taxas)).toEqual({
      inclui_inscricao: true,
      inclui_seguro: true,
      inclui_reativacao: false,
      valor_inscricao: 30,
      valor_seguro: 18.5,
      valor_reativacao: null,
    })
  })

  it('recusa um valor inválido', () => {
    expect(taxasDoFormulario(form({ taxa_seguro: '-3' })).erro).toMatch(/seguro/)
    expect(taxasDoFormulario(form({ taxa_inscricao: 'x' })).erro).toMatch(/inscrição/)
  })

  it('nome e descrição de um pagamento só de taxas', () => {
    const p = { plano: { nome: 'Express 8' }, inclui_inscricao: true, inclui_seguro: true, inclui_reativacao: false }
    expect(nomeDasTaxas(p)).toBe('Inscrição + Seguro')
    expect(descricaoPagamento({ ...p, mensalidade: false })).toBe('Inscrição + Seguro')
    expect(descricaoPagamento({ ...p, mensalidade: true })).toBe('Express 8 + inscrição + seguro')
  })
})
