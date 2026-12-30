import { describe, expect, it } from 'vitest'
import { diaAnterior, resumirAgenda } from './resumoDoDia'

describe('resumo do dia', () => {
  it('dia anterior atravessa meses e anos', () => {
    expect(diaAnterior('2027-01-01')).toBe('2026-12-31')
    expect(diaAnterior('2026-03-01')).toBe('2026-02-28')
  })

  it('treino de grupo conta uma vez e as experimentais vêm por hora', () => {
    const r = resumirAgenda([
      { id: 'a', grupo_id: 'g', tipo: 'Treino', pt_id: null, hora_inicio: '09:00:00', titulo: null },
      { id: 'b', grupo_id: 'g', tipo: 'Treino', pt_id: null, hora_inicio: '09:00:00', titulo: null },
      { id: 'c', grupo_id: null, tipo: 'Treino', pt_id: 'p', hora_inicio: '10:00:00', titulo: null },
      { id: 'd', grupo_id: null, tipo: 'Sessão experimental', pt_id: 'p', hora_inicio: '18:00:00', titulo: 'Ana' },
      { id: 'e', grupo_id: null, tipo: 'Sessão experimental', pt_id: 'p', hora_inicio: '08:30:00', titulo: 'Rui' },
      { id: 'f', grupo_id: null, tipo: 'Avaliação', pt_id: 'p', hora_inicio: '11:00:00', titulo: null },
    ])
    expect(r.treinos).toBe(2)
    expect(r.semInstrutor).toBe(1)
    expect(r.avaliacoes).toBe(1)
    expect(r.experimentais).toEqual([
      { hora: '08:30', nome: 'Rui' },
      { hora: '18:00', nome: 'Ana' },
    ])
  })
})
