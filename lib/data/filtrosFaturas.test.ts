import { describe, expect, it } from 'vitest'
import { filtrosDoEndereco, opcoesDeFiltro, passaFiltros, SEM_METODO, type DadosFiltro } from './filtrosFaturas'

const a: DadosFiltro = { metodo: 'MB Way', pack: 'Express 4', mes: '2026-12', estudioId: 1, semNif: true }
const b: DadosFiltro = { metodo: null, pack: 'Express 12', mes: '2026-11', estudioId: 2, semNif: false }

describe('filtros da faturação', () => {
  it('sem filtros passa tudo', () => {
    expect(passaFiltros(a, {})).toBe(true)
    expect(passaFiltros(b, filtrosDoEndereco({}))).toBe(true)
  })
  it('várias opções na mesma categoria', () => {
    const f = filtrosDoEndereco({ metodo: ['MB Way', 'Transferência'], mes: ['2026-11', '2026-12'] })
    expect(passaFiltros(a, f)).toBe(true)
    expect(passaFiltros(b, f)).toBe(false)
    expect(passaFiltros(b, { metodos: [SEM_METODO] })).toBe(true)
  })
  it('estúdio, pack e contribuinte', () => {
    expect(passaFiltros(a, filtrosDoEndereco({ est: '2' }))).toBe(false)
    expect(passaFiltros(a, filtrosDoEndereco({ est: ['1', '2'], pack: 'Express 4' }))).toBe(true)
    expect(passaFiltros(a, filtrosDoEndereco({ nif: 'com' }))).toBe(false)
    expect(passaFiltros(b, filtrosDoEndereco({ nif: ['com', 'sem'] }))).toBe(true)
  })
  it('opções só com o que existe', () => {
    expect(opcoesDeFiltro([a, b])).toEqual({ metodos: [SEM_METODO, 'MB Way'], packs: ['Express 4', 'Express 12'], meses: ['2026-12', '2026-11'] })
  })
})
