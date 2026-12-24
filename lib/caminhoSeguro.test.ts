import { describe, expect, it } from 'vitest'
import { caminhoSeguro } from './caminhoSeguro'

describe('caminhoSeguro', () => {
  it('aceita caminhos da app', () => {
    expect(caminhoSeguro('/painel/admin/faturas?x=1', '/')).toBe('/painel/admin/faturas?x=1')
  })
  it('recusa outros sites e valores vazios', () => {
    expect(caminhoSeguro('//mau.com', '/painel')).toBe('/painel')
    expect(caminhoSeguro('/\\mau.com', '/painel')).toBe('/painel')
    expect(caminhoSeguro('https://mau.com', '/painel')).toBe('/painel')
    expect(caminhoSeguro('', '/painel')).toBe('/painel')
    expect(caminhoSeguro(null, '/painel')).toBe('/painel')
  })
})
