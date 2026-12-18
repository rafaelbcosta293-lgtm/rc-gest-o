import { describe, expect, it } from 'vitest'
import { mesPago, porReporHoje, porSemanaNoMes, resumoDoMes, type PagamentoResumo, type PresencaResumo, type TreinoResumo } from './resumoTreinos'

const pag = (data: string, ate: string, spw: number, servico = 1): PagamentoResumo => ({
  data_pagamento: data,
  valido_ate: ate,
  servico_id: servico,
  sessoes_por_semana: spw,
})

describe('porSemanaNoMes', () => {
  it('soma as duas mensalidades do mesmo ciclo (Dual 2× + individual 1×)', () => {
    const p = [pag('2026-12-07', '2026-12-31', 2), pag('2026-12-07', '2026-12-31', 1), pag('2026-11-02', '2026-11-30', 1)]
    expect(porSemanaNoMes(p, 2026, 12)).toBe(3)
  })

  it('usa o ciclo pago até ao fim desse mês', () => {
    const p = [pag('2026-11-02', '2026-11-30', 1), pag('2026-11-02', '2026-11-30', 2), pag('2026-12-07', '2026-12-31', 2)]
    expect(porSemanaNoMes(p, 2026, 11)).toBe(3)
    expect(porSemanaNoMes(p, 2026, 12)).toBe(2)
  })

  it('o mês seguinte ainda por pagar usa o último ciclo', () => {
    expect(porSemanaNoMes([pag('2026-12-07', '2026-12-31', 2)], 2027, 1)).toBe(2)
  })

  it('um ciclo que acabou há mais de um mês já não conta', () => {
    expect(porSemanaNoMes([pag('2026-03-02', '2026-04-01', 2)], 2026, 7)).toBeNull()
  })

  it('sem mensalidades com plano: null', () => {
    expect(porSemanaNoMes([], 2026, 12)).toBeNull()
  })
})

describe('mesPago', () => {
  it('cobre o mês pago e o seguinte; não os meses depois', () => {
    const p = [{ data_pagamento: '2026-03-02', valido_ate: '2026-04-01', servico_id: 1, sessoes_por_semana: null }]
    expect(mesPago(p, 2026, 3)).toBe(true)
    expect(mesPago(p, 2026, 5)).toBe(true)
    expect(mesPago(p, 2026, 7)).toBe(false)
    expect(mesPago(p, 2026, 2)).toBe(false)
  })
})

describe('resumoDoMes', () => {
  const treinos: TreinoResumo[] = [
    { id: 't1', data: '2026-12-01', estado: 'Concluído', motivo_cancelamento: null, foi_remarcado: false },
    { id: 't2', data: '2026-12-03', estado: 'Cancelado', motivo_cancelamento: 'Doença', foi_remarcado: false },
    { id: 't3', data: '2026-12-08', estado: 'Cancelado', motivo_cancelamento: 'Não avisou', foi_remarcado: false },
    { id: 't4', data: '2026-12-10', estado: 'Cancelado', motivo_cancelamento: 'Série interrompida', foi_remarcado: false },
    { id: 't5', data: '2026-12-22', estado: 'Agendado', motivo_cancelamento: null, foi_remarcado: false },
    { id: 't6', data: '2026-12-15', estado: 'Cancelado', motivo_cancelamento: 'Trabalho', foi_remarcado: true },
  ]
  const presencas: PresencaResumo[] = [
    { id: 'p1', data: '2026-12-01', estado: 'Presente', agenda_evento_id: 't1' },
    // Desmarcado com "conta como realizado".
    { id: 'p2', data: '2026-12-08', estado: 'Presente', agenda_evento_id: 't3' },
    { id: 'p3', data: '2026-12-05', estado: 'Presente', agenda_evento_id: null },
  ]
  const r = resumoDoMes(2026, 12, { presencas, treinos, pagamentos: [pag('2026-12-01', '2026-12-31', 2)], frequenciaSemanal: null, hoje: '2026-12-18' })

  it('conta realizados sem os desmarcados que contam como feitos', () => {
    expect(r.realizados).toBe(2)
  })

  it('lista as faltas da Agenda, sem a série interrompida', () => {
    expect(r.faltas.map((f) => [f.data, f.estado, f.contaComoFeito])).toEqual([
      ['2026-12-15', 'Remarcado', false],
      ['2026-12-08', 'Faltou', true],
      ['2026-12-03', 'Faltou (avisou)', false],
    ])
    expect(r.faltasQueContam).toBe(1)
  })

  it('previstos, marcados e saldo', () => {
    // 2 × 31 / 7 = 8,86 → 9; 9 − 2 realizados − 1 que conta − 1 marcado = 5
    expect(r).toMatchObject({ porSemana: 2, previstos: 9, marcados: 1, saldo: 5 })
  })

  it('sem pack usa a frequência da ficha; sem nada, sem saldo', () => {
    const presencas: PresencaResumo[] = [{ id: 'p', data: '2026-12-02', estado: 'Presente', agenda_evento_id: null }]
    const base = { presencas, treinos: [], pagamentos: [], hoje: '2026-12-18' }
    expect(resumoDoMes(2026, 12, { ...base, frequenciaSemanal: 1 }).previstos).toBe(4)
    expect(resumoDoMes(2026, 12, { ...base, frequenciaSemanal: null }).saldo).toBeNull()
  })

  it('antes de novembro de 2026 (início dos registos) não há previstos', () => {
    const presencas: PresencaResumo[] = [{ id: 'p', data: '2026-10-12', estado: 'Presente', agenda_evento_id: null }]
    const r = resumoDoMes(2026, 10, { presencas, treinos: [], pagamentos: [pag('2026-10-01', '2026-10-31', 2)], frequenciaSemanal: 2, hoje: '2026-12-18' })
    expect(r.realizados).toBe(1)
    expect(r.previstos).toBeNull()
  })

  it('um mês sem mensalidade nem treinos não tem previstos', () => {
    const r = resumoDoMes(2027, 3, { presencas: [], treinos: [], pagamentos: [], frequenciaSemanal: 2, hoje: '2026-12-18' })
    expect(r.previstos).toBeNull()
    expect(r.saldo).toBeNull()
  })

  it('registos antigos "Faltou" da ficha também contam como faltas', () => {
    const x = resumoDoMes(2026, 10, {
      presencas: [{ id: 'a', data: '2026-10-09', estado: 'Faltou (avisou)', agenda_evento_id: null }],
      treinos: [],
      pagamentos: [],
      frequenciaSemanal: 1,
      hoje: '2026-12-18',
    })
    expect(x.faltas).toHaveLength(1)
    expect(x.faltas[0].daFicha).toBe(true)
  })
})

describe('porReporHoje', () => {
  const mes = (saldo: number | null) => ({ ano: 2026, mes: 12, porSemana: 2, previstos: 9, realizados: 0, faltas: [], faltasQueContam: 0, marcados: 0, saldo })

  it('soma o que falta dos dois meses', () => {
    expect(porReporHoje(mes(1), mes(2))).toEqual({ total: 3, doAnterior: 1, desteMes: 2 })
  })

  it('treinos a mais este mês descontam o que vinha de trás', () => {
    expect(porReporHoje(mes(2), mes(-1))).toEqual({ total: 1, doAnterior: 1, desteMes: 0 })
  })

  it('um mês passado com treinos a mais não tira nada a este', () => {
    expect(porReporHoje(mes(-3), mes(2))).toEqual({ total: 2, doAnterior: 0, desteMes: 2 })
  })

  it('sem pack em nenhum dos meses: null', () => {
    expect(porReporHoje(mes(null), mes(null))).toBeNull()
  })
})
