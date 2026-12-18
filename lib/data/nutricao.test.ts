import { describe, expect, it } from 'vitest'
import { fimDoMesSeguinte, horariosLivres, lerPedidoMarcacao, montarNutricaoInfo, precoDaConsulta } from './nutricao'

const periodo = (hora_inicio: string, hora_fim: string) => ({ hora_inicio, hora_fim })
const consulta = (hora_inicio: string, duracao_min: number, estado = 'Marcada') => ({ hora_inicio, duracao_min, estado })

describe('horariosLivres', () => {
  it('parte o período em horários de 1 hora ou de 45 minutos', () => {
    expect(horariosLivres([periodo('10:00', '13:00')], [], 60)).toEqual(['10:00', '11:00', '12:00'])
    expect(horariosLivres([periodo('10:00', '13:00')], [], 45)).toEqual(['10:00', '10:45', '11:30', '12:15'])
  })

  it('salta as consultas marcadas e recomeça logo a seguir', () => {
    expect(horariosLivres([periodo('10:00', '13:00')], [consulta('10:00', 60)], 45)).toEqual(['11:00', '11:45'])
    expect(horariosLivres([periodo('10:00', '13:00')], [consulta('11:00', 45)], 60)).toEqual(['10:00', '11:45'])
  })

  it('ignora as consultas canceladas e não deixa passar do fim', () => {
    expect(horariosLivres([periodo('09:00', '10:30')], [consulta('09:00', 60, 'Cancelada')], 60)).toEqual(['09:00'])
    expect(horariosLivres([periodo('09:00', '09:30')], [], 45)).toEqual([])
  })

  it('junta vários períodos do mesmo dia', () => {
    expect(horariosLivres([periodo('14:00', '15:00'), periodo('09:00', '10:00')], [], 60)).toEqual(['09:00', '14:00'])
  })
})

describe('fimDoMesSeguinte', () => {
  it('dá o último dia do mês seguinte, também na mudança de ano', () => {
    expect(fimDoMesSeguinte('2026-12-18')).toBe('2027-01-31')
    expect(fimDoMesSeguinte('2027-01-31')).toBe('2027-02-28')
  })
})

describe('montarNutricaoInfo', () => {
  const estudios = new Map([
    [1, { slug: 'fatima', nome: 'Fátima' }],
    [2, { slug: 'leiria', nome: 'Leiria' }],
  ])
  it('só mostra de amanhã até ao fim do mês seguinte, por dia e estúdio', () => {
    const info = montarNutricaoInfo(
      [
        { id: 'a', estudio_id: 2, data: '2026-12-18', hora_inicio: '10:00', hora_fim: '12:00' },
        { id: 'b', estudio_id: 2, data: '2026-12-21', hora_inicio: '10:00', hora_fim: '12:00' },
        { id: 'c', estudio_id: 1, data: '2026-12-21', hora_inicio: '15:00', hora_fim: '16:00' },
        { id: 'd', estudio_id: 1, data: '2027-02-01', hora_inicio: '10:00', hora_fim: '12:00' },
      ],
      [{ data: '2026-12-21', hora_inicio: '10:00', duracao_min: 60, estado: 'Marcada' }],
      estudios,
      '2026-12-18',
      40
    )
    expect(info.preco).toBe(40)
    expect(info.dias).toEqual([
      // A consulta das 10:00 (marcada em Leiria) ocupa a nutricionista
      // também para Fátima à mesma hora, mas aqui Fátima é à tarde.
      { data: '2026-12-21', estudio: 'fatima', estudio_nome: 'Fátima', h60: ['15:00'], h45: ['15:00'] },
      { data: '2026-12-21', estudio: 'leiria', estudio_nome: 'Leiria', h60: ['11:00'], h45: ['11:00'] },
    ])
  })
})

describe('lerPedidoMarcacao', () => {
  it('lê o pedido da app e recusa o que vem mal', () => {
    expect(lerPedidoMarcacao('{"e":"leiria","d":"2026-12-21","h":"11:00","p":true,"m":"online"}')).toEqual({
      estudio: 'leiria',
      data: '2026-12-21',
      hora: '11:00',
      primeira: true,
      modo: 'online',
    })
    expect(lerPedidoMarcacao('{"e":"leiria","d":"21/12","h":"11:00"}')).toBeNull()
    expect(lerPedidoMarcacao('nada')).toBeNull()
  })
})

describe('precoDaConsulta', () => {
  it('usa o plano ativo mais barato', () => {
    expect(precoDaConsulta([{ valor: '50.00', ativo: true }, { valor: '40.00', ativo: true }, { valor: '30', ativo: false }])).toBe(40)
    expect(precoDaConsulta([])).toBeNull()
  })
})
