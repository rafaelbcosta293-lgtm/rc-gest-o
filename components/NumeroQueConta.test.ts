import { describe, expect, it } from 'vitest'
import { escreverNumero, lerNumero } from './NumeroQueConta'

describe('NumeroQueConta', () => {
  it('lê euros com milhares e decimais e volta a escrever no mesmo formato', () => {
    const n = lerNumero('8 420,50 €')!
    expect(n.valor).toBe(8420.5)
    expect(n.decimais).toBe(2)
    expect(escreverNumero(n, 8420.5)).toBe('8 420,50')
    expect(escreverNumero(n, 512.3)).toBe('512,30')
  })
  it('lê números simples e percentagens', () => {
    expect(lerNumero('66')!.valor).toBe(66)
    expect(lerNumero('85%')!.valor).toBe(85)
    expect(escreverNumero(lerNumero('85%')!, 42.4)).toBe('42')
  })
  it('mantém o separador de milhares usado (espaço fino ou ponto)', () => {
    const n = lerNumero('12\u202f345 €')!
    expect(n.valor).toBe(12345)
    expect(escreverNumero(n, 12345)).toBe('12\u202f345')
    expect(escreverNumero(lerNumero('1.250')!, 1250)).toBe('1.250')
  })
  it('não mexe em datas, horas ou frações', () => {
    expect(lerNumero('21/12')).toBeNull()
    expect(lerNumero('10:30')).toBeNull()
    expect(lerNumero('3 de 5')).toBeNull()
    expect(lerNumero('—')).toBeNull()
  })
})
