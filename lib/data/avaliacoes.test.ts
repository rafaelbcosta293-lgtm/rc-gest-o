import { describe, expect, it } from 'vitest'
import { alturaEmCm, alturaEmMetros, calcularDerivados, lerNumero } from './avaliacoes'

describe('calcularDerivados', () => {
  it('massa gorda em kg = peso × % / 100, a 2 casas', () => {
    expect(calcularDerivados(72.4, 28.3, null).massaGordaKg).toBe(20.49)
  })
  it('IMC a partir do peso e da altura', () => {
    expect(calcularDerivados(70, null, 175).imc).toBe(22.86)
  })
  it('sem dados suficientes fica vazio', () => {
    expect(calcularDerivados(null, 20, 170)).toEqual({ massaGordaKg: null, imc: null })
    expect(calcularDerivados(70, null, 0).imc).toBeNull()
  })
})

describe('altura em metros', () => {
  it('aceita metros com vírgula ou ponto e guarda em centímetros', () => {
    expect(alturaEmCm('1,63')).toBe(163)
    expect(alturaEmCm('1.75')).toBe(175)
    expect(alturaEmCm(' 1,6 ')).toBe(160)
    expect(alturaEmCm('1,655')).toBe(165.5)
  })
  it('continua a aceitar centímetros', () => {
    expect(alturaEmCm('163')).toBe(163)
    expect(alturaEmCm('170,5')).toBe(170.5)
  })
  it('vazio ou inválido fica sem altura', () => {
    expect(alturaEmCm('')).toBeNull()
    expect(alturaEmCm('abc')).toBeNull()
    expect(alturaEmCm('0')).toBeNull()
    expect(alturaEmCm(null)).toBeNull()
  })
  it('mostra em metros', () => {
    expect(alturaEmMetros(163)).toBe('1,63')
    expect(alturaEmMetros(160)).toBe('1,60')
    expect(alturaEmMetros(null)).toBe('')
  })
  it('lê números com vírgula', () => {
    expect(lerNumero('76,1')).toBe(76.1)
    expect(lerNumero('35.9')).toBe(35.9)
    expect(lerNumero('')).toBeNull()
  })
})
