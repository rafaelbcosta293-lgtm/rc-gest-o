import { describe, expect, it } from 'vitest'
import { avisoDeLimite, type LimiteConta } from './vistas'

const l: LimiteConta[] = [{ servico: 'Pilates', por_semana: 2, meses: { '2027-01': { limite: 9, marcadas: 5 } }, semanas: { '2027-01-04': 2 } }]

describe('aviso de limite antes de reservar', () => {
  it('não avisa dentro do plano nem noutros serviços', () => {
    expect(avisoDeLimite({ servico: 'Pilates', data: '2027-01-12' }, l)).toBeNull()
    expect(avisoDeLimite({ servico: 'Treino Acompanhado', data: '2027-01-06' }, l)).toBeNull()
    expect(avisoDeLimite({ servico: 'Pilates', data: '2027-01-06' }, null)).toBeNull()
  })
  it('pede confirmação acima do número da semana', () => {
    const a = avisoDeLimite({ servico: 'Pilates', data: '2027-01-08' }, l)
    expect(a?.tipo).toBe('semana')
    expect(a && 'titulo' in a && a.titulo).toBe('Marcar a 3.ª aula desta semana?')
    expect(a && a.texto).toContain('fica só com 3 aulas para o resto de janeiro')
  })
  it('bloqueia com o mês cheio', () => {
    const cheio = [{ ...l[0], meses: { '2027-01': { limite: 9, marcadas: 9 } } }]
    expect(avisoDeLimite({ servico: 'Pilates', data: '2027-01-20' }, cheio)?.tipo).toBe('mes_cheio')
  })
})
