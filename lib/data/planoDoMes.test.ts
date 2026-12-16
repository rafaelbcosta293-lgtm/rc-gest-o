import { describe, expect, it } from 'vitest'
import { estadoPlanoDoMes, tituloPlanoDoMes } from './planoDoMes'

const p = (id: string, data: string, na_app: boolean, agenda: string | null = null) => ({ id, data, na_app, agenda_evento_id: agenda })

describe('plano do mês (Treino Acompanhado)', () => {
  const hoje = '2026-12-16'
  it('título com o nome do mês', () => {
    expect(tituloPlanoDoMes(hoje)).toBe('Plano de dezembro')
  })
  it('o plano deste mês na app manda', () => {
    expect(estadoPlanoDoMes([p('a', '2026-11-03', true), p('b', '2026-12-07', true)], hoje)).toEqual({ tipo: 'na_app', id: 'b', data: '2026-12-07' })
  })
  it('um plano deste mês fora da app pede para o pôr na app', () => {
    expect(estadoPlanoDoMes([p('a', '2026-11-03', true), p('b', '2026-12-07', false)], hoje)).toEqual({ tipo: 'fora', id: 'b', data: '2026-12-07' })
  })
  it('planos ligados a treinos da Agenda não contam como plano do mês', () => {
    expect(estadoPlanoDoMes([p('b', '2026-12-07', false, 'ev1')], hoje)).toEqual({ tipo: 'nenhum' })
  })
  it('só planos de meses anteriores na app', () => {
    expect(estadoPlanoDoMes([p('a', '2026-11-03', true)], hoje)).toEqual({ tipo: 'antigo', mes: 'novembro' })
  })
})
