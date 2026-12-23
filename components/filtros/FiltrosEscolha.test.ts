import { describe, expect, it } from 'vitest'
import { opcoesDe, palavrasDe, passaFiltro } from './FiltrosEscolha'

describe('filtros de escolha múltipla', () => {
  it('sem escolhas, passa tudo', () => {
    expect(passaFiltro({}, [], { metodo: 'MB Way' }, '')).toBe(true)
    expect(passaFiltro({ metodo: [] }, [], { metodo: 'MB Way' }, '')).toBe(true)
  })

  it('várias escolhas na mesma categoria valem como "ou"', () => {
    const v = { metodo: ['MB Way', 'Numerário'] }
    expect(passaFiltro(v, [], { metodo: 'Numerário' }, '')).toBe(true)
    expect(passaFiltro(v, [], { metodo: 'Multibanco' }, '')).toBe(false)
  })

  it('categorias diferentes valem como "e"', () => {
    const v = { metodo: ['MB Way'], estudio: ['Leiria'] }
    expect(passaFiltro(v, [], { metodo: 'MB Way', estudio: 'Leiria' }, '')).toBe(true)
    expect(passaFiltro(v, [], { metodo: 'MB Way', estudio: 'Fátima' }, '')).toBe(false)
  })

  it('uma linha com vários valores passa se um deles estiver escolhido', () => {
    expect(passaFiltro({ taxas: ['Com seguro'] }, [], { taxas: ['Sem inscrição', 'Com seguro'] }, '')).toBe(true)
  })

  it('a pesquisa exige todas as palavras, sem acentos', () => {
    const p = palavrasDe('otilia  leiria')
    expect(passaFiltro({}, p, {}, 'Otília Marques · Leiria')).toBe(true)
    expect(passaFiltro({}, p, {}, 'Otília Marques · Fátima')).toBe(false)
  })

  it('opções sem repetidos, por ordem, com nome para vazios', () => {
    expect(opcoesDe(['b', null, 'a', 'b', ' '], 'Sem')).toEqual([
      { valor: 'a', nome: 'a' },
      { valor: 'b', nome: 'b' },
      { valor: 'Sem', nome: 'Sem' },
    ])
  })
})
