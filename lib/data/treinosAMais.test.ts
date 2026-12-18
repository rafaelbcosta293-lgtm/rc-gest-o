import { describe, expect, it } from 'vitest'
import { avaliarTreinosAMais, avisosTreinosAMais, limiteDeTreinos, mesesDoPeriodo, textoAviso, type LinhaTreinosPack } from './treinosAMais'

const linha = (porSemana: number, mes: number, anterior: number, nome = 'Ana'): LinhaTreinosPack => ({
  cliente_id: nome,
  nome,
  servico_id: 1,
  servico: 'Treino Personalizado',
  sessoes_por_semana: porSemana,
  treinos_mes: mes,
  treinos_anterior: anterior,
})

describe('limiteDeTreinos', () => {
  it('arredonda a média para cima, sem erros de vírgula', () => {
    expect(limiteDeTreinos(2, 31)).toBe(9) // 8,86
    expect(limiteDeTreinos(2, 30)).toBe(9) // 8,57
    expect(limiteDeTreinos(2, 28)).toBe(8)
    expect(limiteDeTreinos(1, 28)).toBe(4)
    expect(limiteDeTreinos(3, 31)).toBe(14) // 13,29
  })
})

describe('avaliarTreinosAMais (dezembro de 2026)', () => {
  it('dentro da média do mês: sem aviso', () => {
    expect(avaliarTreinosAMais(linha(2, 9, 0), 2026, 12)).toBeNull()
  })

  it('acima da média, sem mês anterior: aviso', () => {
    const a = avaliarTreinosAMais(linha(2, 10, 0), 2026, 12)
    expect(a).toMatchObject({ marcados: 10, limite: 9, anterior: 0, mes: 'dezembro', mesAnterior: 'novembro' })
  })

  it('a repor um treino de novembro: sem aviso', () => {
    // novembro 8 de 9, dezembro 10 de 9 → 18 nos dois meses, máximo 18
    expect(avaliarTreinosAMais(linha(2, 10, 8), 2026, 12)).toBeNull()
  })

  it('acima da média nos dois meses: aviso', () => {
    const a = avaliarTreinosAMais(linha(2, 14, 12), 2026, 12)
    expect(a).toMatchObject({ marcados: 14, limite: 9, anterior: 12, limiteAnterior: 9 })
  })

  it('reposição de mais de 2 treinos: aviso, mesmo com o mês anterior em falta', () => {
    // novembro 2, dezembro 13 → 15 de 18, mas 4 acima da média de dezembro
    expect(avaliarTreinosAMais(linha(2, 13, 2), 2026, 12)).not.toBeNull()
    // 2 acima da média, a repor: sem aviso
    expect(avaliarTreinosAMais(linha(2, 11, 6), 2026, 12)).toBeNull()
  })

  it('o 1.º mês do ano compara com dezembro do ano anterior', () => {
    const a = avaliarTreinosAMais(linha(1, 8, 6), 2027, 1)
    expect(a).toMatchObject({ limite: 5, limiteAnterior: 5, mes: 'janeiro', mesAnterior: 'dezembro' })
  })

  it('sem plano com sessões por semana: sem aviso', () => {
    expect(avaliarTreinosAMais(linha(0, 20, 0), 2026, 12)).toBeNull()
  })
})

describe('avisosTreinosAMais', () => {
  it('põe primeiro quem tem mais treinos a mais', () => {
    const avisos = avisosTreinosAMais([linha(1, 6, 0, 'Bia'), linha(2, 9, 0, 'Rui'), linha(1, 9, 0, 'Ana')], 2026, 12)
    expect(avisos.map((a) => a.nome)).toEqual(['Ana', 'Bia'])
  })
})

describe('textoAviso', () => {
  it('mostra o mês anterior só quando houve treinos', () => {
    expect(textoAviso(avaliarTreinosAMais(linha(2, 14, 12), 2026, 12)!)).toBe('14 marcados (máx. 9) · novembro: 12 (máx. 9)')
    expect(textoAviso(avaliarTreinosAMais(linha(2, 10, 0), 2026, 12)!)).toBe('10 marcados (máx. 9)')
  })
})

describe('mesesDoPeriodo', () => {
  it('uma semana que passa de mês devolve os dois meses', () => {
    expect(mesesDoPeriodo('2026-12-28', '2027-01-04')).toEqual(['2026-12-01', '2027-01-01'])
    expect(mesesDoPeriodo('2026-12-14', '2026-12-21')).toEqual(['2026-12-01'])
    expect(mesesDoPeriodo('2026-12-01', '2027-01-01')).toEqual(['2026-12-01'])
  })
})
