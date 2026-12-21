import { describe, expect, it } from 'vitest'
import { funilCurto, grelhaOcupacao, intervaloPeriodo, saudacao, somaPorMes, variacaoPct, HORA_INICIO } from './visaoGeral'

describe('intervaloPeriodo', () => {
  it('mês: até hoje, contra o mês anterior até ao mesmo dia', () => {
    expect(intervaloPeriodo('2026-12-21', 'mes')).toMatchObject({
      de: '2026-12-01', ate: '2026-12-21', deAnterior: '2026-11-01', ateAnterior: '2026-11-21', rotulo: 'dezembro', rotuloAnterior: 'novembro',
    })
  })
  it('mês: a 31 de março compara com fevereiro inteiro; em janeiro, com dezembro do ano antes', () => {
    expect(intervaloPeriodo('2027-03-31', 'mes').ateAnterior).toBe('2027-02-28')
    expect(intervaloPeriodo('2027-01-10', 'mes')).toMatchObject({ deAnterior: '2026-12-01', ateAnterior: '2026-12-10' })
  })
  it('trimestre: o mesmo pedaço do trimestre anterior', () => {
    expect(intervaloPeriodo('2026-12-21', 'trimestre')).toMatchObject({
      de: '2026-10-01', deAnterior: '2026-07-01', ateAnterior: '2026-09-21', rotulo: '4.º trimestre', rotuloAnterior: '3.º trimestre',
    })
    expect(intervaloPeriodo('2027-02-15', 'trimestre')).toMatchObject({ de: '2027-01-01', deAnterior: '2026-10-01', ateAnterior: '2026-11-15' })
  })
  it('ano: até hoje, contra o ano anterior até ao mesmo dia', () => {
    expect(intervaloPeriodo('2026-12-21', 'ano')).toMatchObject({ de: '2026-01-01', deAnterior: '2025-01-01', ateAnterior: '2025-12-21' })
  })
})

describe('contas', () => {
  it('variação: sem valor anterior não há percentagem', () => {
    expect(variacaoPct(106, 100)).toBe(6)
    expect(variacaoPct(5, 0)).toBeNull()
  })
  it('soma por mês ignora o que está fora dos meses pedidos', () => {
    expect(somaPorMes([{ data: '2026-11-03', valor: 10 }, { data: '2026-11-30', valor: 5.5 }, { data: '2025-01-01', valor: 99 }], ['2026-11', '2026-12'])).toEqual([15.5, 0])
  })
  it('ocupação: segunda primeiro, por hora de início', () => {
    const g = grelhaOcupacao([{ data: '2026-12-21', hora: '18:30:00' }, { data: '2026-12-21', hora: '18:00:00' }, { data: '2026-12-20', hora: '09:00:00' }, { data: '2026-12-21', hora: '06:00:00' }, { data: '2026-12-21', hora: '05:30:00' }, { data: '2026-12-21', hora: '22:00:00' }])
    expect(g[0][18 - HORA_INICIO]).toBe(2) // segunda, 18h
    expect(g[6][9 - HORA_INICIO]).toBe(1) // domingo, 9h
    expect(g[0][6 - HORA_INICIO]).toBe(1) // segunda, 6h (há treinos às 6h)
    expect(g.flat().reduce((s, v) => s + v, 0)).toBe(4) // antes das 6h e depois das 21h ficam de fora
  })
  it('funil curto pelas etapas a que cada lead chegou', () => {
    const h = (lead_id: string, estado_novo: string) => ({ lead_id, estado_anterior: null, estado_novo, criado_em: '2026-12-01T10:00:00Z' })
    const f = funilCurto(['a', 'b', 'c'], [h('a', 'Nova'), h('a', 'Contactada'), h('a', 'Experimental agendada'), h('a', 'Ganha'), h('b', 'Nova'), h('b', 'Contactada'), h('c', 'Nova'), h('x', 'Ganha')])
    expect(f.map((e) => e.total)).toEqual([3, 2, 1, 1])
  })
  it('saudação pela hora de Lisboa', () => {
    expect(saudacao(9)).toBe('Bom dia')
    expect(saudacao(15)).toBe('Boa tarde')
    expect(saudacao(22)).toBe('Boa noite')
  })
})
