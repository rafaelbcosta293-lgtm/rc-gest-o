import { describe, expect, it } from 'vitest'
import { idadeEm, limiteMensal, montarLimites, montarPerfil, packSemanal, segundaDe, type PagamentoMensalidade } from './limites'

const pag = (ate: string, vezes: number | null, nome = 'Pilates 2x/semana', servico = 3): PagamentoMensalidade => ({
  servico_id: servico,
  valido_ate: ate,
  data_pagamento: '2026-12-01',
  plano: { nome, servico_id: servico, sessoes_por_semana: vezes },
})
const servicos = new Map([[3, { nome: 'Pilates' }], [2, { nome: 'Treino Acompanhado' }]])

describe('limites de reservas na app', () => {
  it('limite do mês e segunda-feira da semana', () => {
    expect(limiteMensal(2, '2026-12')).toBe(9)
    expect(limiteMensal(2, '2027-02')).toBe(8)
    expect(limiteMensal(3, '2027-01')).toBe(14)
    expect(segundaDe('2027-01-03')).toBe('2026-12-28')
    expect(segundaDe('2026-12-28')).toBe('2026-12-28')
  })

  it('soma os planos do último ciclo pago', () => {
    expect(packSemanal([pag('2026-10-31', 3), pag('2027-01-05', 2), pag('2027-01-01', 1)], 3)).toBe(3)
    expect(packSemanal([pag('2027-01-05', null)], 3)).toBe(0)
  })

  it('conta as aulas marcadas por mês e por semana', () => {
    const l = montarLimites({
      pagamentos: [pag('2027-01-20', 2)],
      inscricoes: [
        { data: '2026-12-29', servico_id: 3, estado: 'Inscrito' },
        { data: '2026-12-30', servico_id: 3, estado: 'Presente' },
        { data: '2027-01-02', servico_id: 3, estado: 'Inscrito' },
        { data: '2027-01-02', servico_id: 3, estado: 'Cancelada' },
        { data: '2027-01-02', servico_id: 2, estado: 'Inscrito' },
      ],
      servicosDoCliente: [3, 2],
      servicos,
      hoje: '2026-12-30',
    })
    expect(l).toEqual([
      { servico: 'Pilates', por_semana: 2, meses: { '2026-12': { limite: 9, marcadas: 2 }, '2027-01': { limite: 9, marcadas: 1 } }, semanas: { '2026-12-28': 3 } },
    ])
  })

  it('perfil: idade e mensalidades em vigor', () => {
    expect(idadeEm('1990-12-31', '2026-12-30')).toBe(35)
    expect(idadeEm(null, '2026-12-30')).toBeNull()
    expect(montarPerfil({ nascimento: '1990-01-01', pagamentos: [pag('2026-11-30', 2), pag('2027-01-20', 2)], servicos, hoje: '2026-12-30' })).toEqual({
      idade: 36,
      mensalidades: [{ servico: 'Pilates', plano: 'Pilates 2x/semana', valido_ate: '2027-01-20' }],
    })
  })
})
