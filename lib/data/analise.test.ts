import { describe, expect, it } from 'vitest'
import { intervaloAnterior, deslocarDia, intervaloDoPeriodo, lerDia, lerPeriodo, lerVista, tituloDoPeriodo, variacao, mesesDoGrafico } from './analise'

describe('análise: períodos', () => {
  it('intervalo do dia, mês e ano', () => {
    expect(intervaloDoPeriodo('dia', '2026-12-31')).toEqual({ inicio: '2026-12-31', fimExclusivo: '2027-01-01' })
    expect(intervaloDoPeriodo('mes', '2026-12-22')).toEqual({ inicio: '2026-12-01', fimExclusivo: '2027-01-01' })
    expect(intervaloDoPeriodo('mes', '2026-02-10')).toEqual({ inicio: '2026-02-01', fimExclusivo: '2026-03-01' })
    expect(intervaloDoPeriodo('ano', '2026-06-15')).toEqual({ inicio: '2026-01-01', fimExclusivo: '2027-01-01' })
  })

  it('desloca sem saltar meses curtos', () => {
    expect(deslocarDia('mes', '2026-03-31', -1)).toBe('2026-02-28')
    expect(deslocarDia('mes', '2026-12-22', 1)).toBe('2027-01-22')
    expect(deslocarDia('dia', '2026-01-01', -1)).toBe('2025-12-31')
    expect(deslocarDia('ano', '2028-02-29', -1)).toBe('2027-02-28')
  })

  it('lê filtros com valores por omissão', () => {
    expect(lerPeriodo(undefined)).toBe('mes')
    expect(lerPeriodo('ano')).toBe('ano')
    expect(lerVista('financeiro')).toBe('financeiro')
    expect(lerVista('xpto')).toBe('tudo')
    expect(lerDia('2030-01-01', '2026-12-22')).toBe('2026-12-22')
    expect(lerDia('2026-05-03', '2026-12-22')).toBe('2026-05-03')
  })

  it('compara um período a decorrer até ao mesmo dia', () => {
    expect(intervaloAnterior('mes', '2026-12-22', '2026-12-22')).toEqual({ inicio: '2026-11-01', fimExclusivo: '2026-11-23' })
    expect(intervaloAnterior('mes', '2026-10-05', '2026-12-22')).toEqual({ inicio: '2026-09-01', fimExclusivo: '2026-10-01' })
    expect(intervaloAnterior('ano', '2026-12-22', '2026-12-22')).toEqual({ inicio: '2025-01-01', fimExclusivo: '2025-12-23' })
    expect(intervaloAnterior('dia', '2026-12-22', '2026-12-22')).toEqual({ inicio: '2026-12-21', fimExclusivo: '2026-12-22' })
  })

  it('títulos e variação', () => {
    expect(tituloDoPeriodo('mes', '2026-12-22')).toBe('Dezembro 2026')
    expect(tituloDoPeriodo('ano', '2026-12-22')).toBe('2026')
    expect(variacao(12, 10)).toBe(20)
    expect(variacao(5, 0)).toBeNull()
  })
})

describe('mesesDoGrafico', () => {
  it('no mês dá os 12 meses até ao escolhido, a passar o ano', () => {
    const m = mesesDoGrafico('mes', '2026-03-10', '2026-12-22')
    expect(m).toHaveLength(12)
    expect(m[0]).toBe('2025-04')
    expect(m[11]).toBe('2026-03')
  })
  it('no ano corrente para no mês de hoje', () => {
    expect(mesesDoGrafico('ano', '2026-05-01', '2026-12-22')).toHaveLength(12)
    expect(mesesDoGrafico('ano', '2027-01-01', '2027-03-02')).toEqual(['2027-01', '2027-02', '2027-03'])
  })
})
