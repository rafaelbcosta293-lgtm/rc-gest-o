import { describe, expect, it } from 'vitest'
import { avaliarConfirmarConsulta, avaliarDesmarcarConsulta, montarConsultasApp, type ConsultaGestaoApp } from './nutricao'

const base: ConsultaGestaoApp = {
  id: 'c1',
  cliente_id: 'cli',
  estudio_id: 1,
  data: '2027-06-10',
  hora_inicio: '10:00:00',
  duracao_min: 45,
  modo: 'presencial',
  primeira: false,
  estado: 'Marcada',
  confirmacao: null,
  ajustada_em: null,
}

describe('consultas na app', () => {
  it('copia só marcadas e feitas, com o nome do estúdio e sem dados internos', () => {
    const r = montarConsultasApp(
      [
        { ...base, id: 'b', hora_inicio: '11:00:00', modo: 'online', ajustada_em: '2027-06-01T10:00:00Z' },
        { ...base, id: 'a' },
        { ...base, id: 'x', estado: 'Cancelada' },
      ],
      new Map([[1, 'Fátima']])
    )
    expect(r.map((c) => c.id)).toEqual(['a', 'b'])
    expect(r[0]).toEqual({
      id: 'a',
      data: '2027-06-10',
      hora_inicio: '10:00',
      duracao_min: 45,
      modo: 'presencial',
      estudio_nome: 'Fátima',
      primeira: false,
      estado: 'Marcada',
      confirmacao: null,
      ajustada: false,
    })
    expect(r[1].ajustada).toBe(true)
    expect(r[1].modo).toBe('online')
  })

  it('desmarca até 24 horas antes', () => {
    const c = { cliente_id: 'cli', estado: 'Marcada', data: '2027-06-10', hora_inicio: '10:00:00' }
    expect(avaliarDesmarcarConsulta(c, 'cli', new Date('2027-06-09T08:00:00Z'))).toBeNull() // 9:00 em Lisboa, 25 h antes
    expect(avaliarDesmarcarConsulta(c, 'cli', new Date('2027-06-09T10:00:00Z'))).toMatch(/menos de 24 horas/)
    expect(avaliarDesmarcarConsulta(c, 'outro', new Date('2027-06-01T10:00:00Z'))).toBe('Consulta não encontrada.')
    expect(avaliarDesmarcarConsulta({ ...c, estado: 'Cancelada' }, 'cli', new Date('2027-06-01T10:00:00Z'))).toMatch(/já não está marcada/)
  })

  it('confirma na véspera, mesmo a menos de 24 horas, mas não depois de começar', () => {
    const c = { cliente_id: 'cli', estado: 'Marcada', data: '2027-06-10', hora_inicio: '10:00:00' }
    expect(avaliarConfirmarConsulta(c, 'cli', new Date('2027-06-09T18:00:00Z'))).toBeNull()
    expect(avaliarConfirmarConsulta(c, 'cli', new Date('2027-06-10T09:30:00Z'))).toMatch(/já começou/)
  })
})
