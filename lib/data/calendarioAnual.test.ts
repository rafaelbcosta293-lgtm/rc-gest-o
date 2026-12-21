import { describe, expect, it } from 'vitest'
import { calendarioAnual, resumoFeriasDoAno, type PedidoDoAno } from './calendarioAnual'

describe('calendarioAnual', () => {
  it('tem 12 meses, cada um com os seus dias', () => {
    const meses = calendarioAnual({ ano: 2027, slug: 'fatima', fechados: {}, pedidos: [] })
    expect(meses).toHaveLength(12)
    expect(meses.map((m) => m.dias.length)).toEqual([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31])
    expect(meses[0].nome).toBe('Janeiro')
  })

  it('marca feriados nacionais, o municipal do estúdio e os fins de semana', () => {
    const fatima = calendarioAnual({ ano: 2027, slug: 'fatima', fechados: {}, pedidos: [] })
    const leiria = calendarioAnual({ ano: 2027, slug: 'leiria', fechados: {}, pedidos: [] })
    expect(fatima[11].dias[24].feriado).toBe('Natal')
    expect(fatima[5].dias[19].feriado).toBe('Feriado municipal (Ourém)')
    expect(leiria[5].dias[19].feriado).toBeNull()
    expect(leiria[4].dias[21].feriado).toBe('Feriado municipal (Leiria)')
    // 2 de janeiro de 2027 é sábado.
    expect(fatima[0].dias[1]).toMatchObject({ semana: 6, fimDeSemana: true })
    expect(fatima[0].dias[3]).toMatchObject({ semana: 1, fimDeSemana: false })
  })

  it('mostra os dias fechados com o motivo e as férias de cada pessoa', () => {
    const pedidos: PedidoDoAno[] = [
      { perfil_id: 'a', nome: 'Ana', estado: 'Pendente', dias: ['2027-08-10'] },
      { perfil_id: 'a', nome: 'Ana', estado: 'Aprovado', dias: ['2027-08-10', '2027-08-11'] },
      { perfil_id: 'b', nome: 'Bruno', estado: 'Pendente', dias: ['2027-08-10', '2026-12-31'] },
    ]
    const meses = calendarioAnual({ ano: 2027, slug: 'leiria', fechados: { '2027-08-15': 'Férias do estúdio' }, pedidos })
    const dia10 = meses[7].dias[9]
    expect(dia10.ferias).toEqual([
      { perfilId: 'a', nome: 'Ana', estado: 'Aprovado' },
      { perfilId: 'b', nome: 'Bruno', estado: 'Pendente' },
    ])
    expect(meses[7].dias[14].fechado).toBe('Férias do estúdio')
    expect(meses[7].dias[13].fechado).toBeNull()
  })
})

describe('resumoFeriasDoAno', () => {
  it('conta só dias úteis e junta períodos seguidos por cima do fim de semana', () => {
    const pedidos: PedidoDoAno[] = [
      // Sexta 6 e segunda 9 de agosto de 2027: um só período.
      { perfil_id: 'a', nome: 'Ana', estado: 'Aprovado', dias: ['2027-08-06', '2027-08-07', '2027-08-08', '2027-08-09'] },
      { perfil_id: 'a', nome: 'Ana', estado: 'Pendente', dias: ['2027-10-20'] },
      { perfil_id: 'b', nome: 'Bruno', estado: 'Aprovado', dias: ['2026-12-30'] },
    ]
    const r = resumoFeriasDoAno(pedidos, 2027, 'fatima')
    expect(r).toEqual([
      {
        perfilId: 'a',
        nome: 'Ana',
        aprovados: 2,
        pendentes: 1,
        periodos: [
          { de: '2027-08-06', ate: '2027-08-09', estado: 'Aprovado' },
          { de: '2027-10-20', ate: '2027-10-20', estado: 'Pendente' },
        ],
      },
    ])
  })
})
