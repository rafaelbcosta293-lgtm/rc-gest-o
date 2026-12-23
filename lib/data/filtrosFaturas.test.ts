import { describe, expect, it } from 'vitest'
import { opcoesDeFiltro, passaFiltros, SEM_METODO, type DadosFiltro } from './filtrosFaturas'

const a: DadosFiltro = { metodo: 'MB Way', pack: 'Express 4', mes: '2026-12', estudioId: 1, semNif: true }
const b: DadosFiltro = { metodo: null, pack: 'Express 12', mes: '2026-11', estudioId: 2, semNif: false }

describe('filtros da faturação', () => {
  it('sem filtros passa tudo', () => {
    expect(passaFiltros(a, {})).toBe(true)
  })
  it('filtra por cada campo', () => {
    expect(passaFiltros(a, { metodo: 'MB Way', pack: 'Express 4', mes: '2026-12', estudio: 1, semNif: true })).toBe(true)
    expect(passaFiltros(a, { metodo: 'Numerário' })).toBe(false)
    expect(passaFiltros(b, { semNif: true })).toBe(false)
    expect(passaFiltros(b, { metodo: SEM_METODO })).toBe(true)
    expect(passaFiltros(b, { estudio: 1 })).toBe(false)
  })
  it('opções só com o que existe', () => {
    expect(opcoesDeFiltro([a, b])).toEqual({ metodos: [SEM_METODO, 'MB Way'], packs: ['Express 4', 'Express 12'], meses: ['2026-12', '2026-11'] })
  })
})
