import { describe, expect, it } from 'vitest'
import { composicao, idadeMetabolicaVsReal, tomDaVariacao, variacoes, zonaImc, zonaVisceral, type AvaliacaoCompleta } from './avaliacao'

const av = (data: string, peso: number, gorda: number | null): AvaliacaoCompleta => ({
  id: data, data, peso_kg: peso, altura_cm: null, massa_gorda_pct: gorda, massa_gorda_kg: null, massa_magra_kg: null, massa_muscular_kg: null,
  gordura_visceral: null, hidratacao_pct: null, metabolismo_kcal: null, idade_metabolica: null, imc: null, proxima_reavaliacao: null,
})

describe('avaliação detalhada', () => {
  it('variações desde a anterior e desde a primeira', () => {
    const l = [av('2026-12-01', 80, 20), av('2026-10-01', 82, 22), av('2026-08-01', 85, 25)]
    expect(variacoes(l, 'peso_kg')).toEqual({ atual: 80, anterior: -2, primeira: -5 })
    expect(variacoes(l.slice(0, 2), 'peso_kg')).toEqual({ atual: 80, anterior: -2, primeira: null })
    expect(variacoes([av('2026-12-01', 80, null)], 'massa_gorda_pct')).toEqual({ atual: null, anterior: null, primeira: null })
  })
  it('sentido bom da variação', () => {
    expect(tomDaVariacao(-1, 'descer')).toBe('ok')
    expect(tomDaVariacao(1, 'descer')).toBe('aviso')
    expect(tomDaVariacao(1)).toBe('neutro')
  })
  it('referências', () => {
    expect(zonaImc(22)?.tom).toBe('ok')
    expect(zonaImc(27)?.tom).toBe('aviso')
    expect(zonaVisceral(13)?.tom).toBe('aviso')
    expect(idadeMetabolicaVsReal(30, 35)?.texto).toBe('5 anos abaixo da sua idade')
    expect(idadeMetabolicaVsReal(36, 35)?.texto).toBe('1 ano acima da sua idade')
  })
  it('composição do peso a partir da percentagem', () => {
    expect(composicao(av('2026-12-01', 80, 25))).toEqual({ gorda: 20, magra: 60, pctGorda: 25 })
    expect(composicao(av('2026-12-01', 80, null))).toBeNull()
  })
})
