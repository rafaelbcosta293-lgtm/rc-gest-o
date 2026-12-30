import { describe, expect, it } from 'vitest'
import { contagemEmFalta, datasDaContagem, descreverAgenda, diaNoMes, type AgendaInventario } from './inventarioAgenda'

const base: AgendaInventario = { estudio_id: 1, meses: 3, regra: 'semana', dia: null, ordem: 1, dia_semana: 1, desde: '2027-01-01' }

describe('agenda do inventário', () => {
  it('acha a 1.ª segunda e a última sexta do mês', () => {
    expect(diaNoMes(base, 2027, 1)).toBe('2027-01-04')
    expect(diaNoMes({ ...base, ordem: 5, dia_semana: 5 }, 2027, 1)).toBe('2027-01-29')
    expect(diaNoMes({ ...base, regra: 'dia', dia: 15 }, 2027, 2)).toBe('2027-02-15')
  })

  it('conta de 3 em 3 meses a partir do mês inicial', () => {
    expect(datasDaContagem(base, '2026-12-30')).toEqual({ devida: null, proxima: '2027-01-04' })
    expect(datasDaContagem(base, '2027-02-10')).toEqual({ devida: '2027-01-04', proxima: '2027-04-05' })
    expect(descreverAgenda(base)).toBe('De 3 em 3 meses, na 1.ª segunda-feira do mês')
  })

  it('pede contagem até haver uma completa desde o dia marcado', () => {
    expect(contagemEmFalta(base, '2027-01-03', null)).toBeNull()
    expect(contagemEmFalta(base, '2027-01-04', null)).toBe('2027-01-04')
    expect(contagemEmFalta(base, '2027-01-06', '2027-01-02T10:00:00Z')).toBe('2027-01-04')
    expect(contagemEmFalta(base, '2027-01-06', '2027-01-05T10:00:00Z')).toBeNull()
  })
})
