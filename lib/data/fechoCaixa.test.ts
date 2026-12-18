import { describe, expect, it } from 'vitest'
import {
  calcularFechoCaixa,
  descricaoPagamento,
  grupoMetodo,
  somarNumerario,
  somarPorGrupoMetodo,
  somarSaidas,
} from './fechoCaixa'

describe('grupoMetodo', () => {
  it('agrupa Numerário sozinho', () => {
    expect(grupoMetodo('Numerário')).toBe('Numerário')
  })

  it('agrupa MB Way sozinho', () => {
    expect(grupoMetodo('MB Way')).toBe('MB Way')
  })

  it('agrupa Multibanco e Transferência em "TPA / Transferências"', () => {
    expect(grupoMetodo('Multibanco')).toBe('TPA / Transferências')
    expect(grupoMetodo('Transferência')).toBe('TPA / Transferências')
  })

  it('trata método desconhecido ou nulo como Numerário', () => {
    expect(grupoMetodo(null)).toBe('Numerário')
    expect(grupoMetodo('Outro qualquer')).toBe('Numerário')
  })
})

describe('somarNumerario', () => {
  it('soma só os pagamentos em Numerário', () => {
    const total = somarNumerario([
      { valor: 30, metodo: 'Numerário' },
      { valor: 20, metodo: 'Multibanco' },
      { valor: 15.5, metodo: 'Numerário' },
      { valor: 10, metodo: null },
    ])
    expect(total).toBe(45.5)
  })

  it('devolve 0 quando não há pagamentos em numerário', () => {
    expect(somarNumerario([{ valor: 20, metodo: 'Cartão' }])).toBe(0)
    expect(somarNumerario([])).toBe(0)
  })

  it('arredonda a 2 casas decimais', () => {
    const total = somarNumerario([
      { valor: 10.111, metodo: 'Numerário' },
      { valor: 10.115, metodo: 'Numerário' },
    ])
    expect(total).toBe(20.23)
  })
})

describe('somarPorGrupoMetodo', () => {
  it('agrupa e soma os 3 grupos corretamente', () => {
    const totais = somarPorGrupoMetodo([
      { valor: 18.5, metodo: 'MB Way' },
      { valor: 100, metodo: 'MB Way' },
      { valor: 140, metodo: 'Transferência' },
      { valor: 50, metodo: 'Multibanco' },
      { valor: 30, metodo: 'Numerário' },
    ])
    expect(totais).toEqual({
      'Numerário': 30,
      'MB Way': 118.5,
      'TPA / Transferências': 190,
    })
  })

  it('devolve zeros quando não há pagamentos', () => {
    expect(somarPorGrupoMetodo([])).toEqual({
      'Numerário': 0,
      'MB Way': 0,
      'TPA / Transferências': 0,
    })
  })
})

describe('descricaoPagamento', () => {
  it('devolve o nome do plano quando há plano', () => {
    expect(
      descricaoPagamento({
        plano: { nome: 'Premium 8' },
        inclui_inscricao: false,
        inclui_seguro: false,
        inclui_reativacao: false,
      })
    ).toBe('Premium 8')
  })

  it('acrescenta inscrição/seguro/reativação ao nome do plano', () => {
    expect(
      descricaoPagamento({
        plano: { nome: 'Premium 8' },
        inclui_inscricao: true,
        inclui_seguro: true,
        inclui_reativacao: false,
      })
    ).toBe('Premium 8 + inscrição + seguro')
  })

  it('devolve "Seguro" quando não há plano associado', () => {
    expect(
      descricaoPagamento({
        plano: null,
        inclui_inscricao: false,
        inclui_seguro: true,
        inclui_reativacao: false,
      })
    ).toBe('Seguro')
  })
})

describe('somarSaidas', () => {
  it('soma todas as saídas, independentemente do tipo', () => {
    const total = somarSaidas([{ valor: 20 }, { valor: 15.5 }])
    expect(total).toBe(35.5)
  })

  it('devolve 0 quando não há saídas', () => {
    expect(somarSaidas([])).toBe(0)
  })

  it('arredonda a 2 casas decimais', () => {
    expect(somarSaidas([{ valor: 10.111 }, { valor: 10.115 }])).toBe(20.23)
  })
})

describe('calcularFechoCaixa', () => {
  const base = { saldoAnterior: 50, valorNumerarioDia: 120.5, saidasCaixaDia: 0, outrosEntradaDia: 0, outrosSaidaDia: 0 }

  it('calcula o valor esperado como saldo anterior + numerário do dia - saídas', () => {
    const { valorEsperado } = calcularFechoCaixa({ ...base, valorContado: 170.5 })
    expect(valorEsperado).toBe(170.5)
  })

  it('as saídas reduzem o valor esperado', () => {
    const { valorEsperado } = calcularFechoCaixa({ ...base, saidasCaixaDia: 30, valorContado: 0 })
    expect(valorEsperado).toBe(140.5)
  })

  it('"outros" entrada aumenta e "outros" saída reduz o valor esperado', () => {
    const { valorEsperado } = calcularFechoCaixa({
      ...base,
      outrosEntradaDia: 10,
      outrosSaidaDia: 5,
      valorContado: 0,
    })
    expect(valorEsperado).toBe(175.5)
  })

  it('diferença é 0 quando o valor contado coincide com o esperado', () => {
    const { diferenca } = calcularFechoCaixa({ ...base, valorContado: 170.5 })
    expect(diferenca).toBe(0)
  })

  it('diferença positiva quando há dinheiro a mais em caixa', () => {
    const { diferenca } = calcularFechoCaixa({ ...base, valorNumerarioDia: 100, valorContado: 155 })
    expect(diferenca).toBe(5)
  })

  it('diferença negativa quando falta dinheiro em caixa', () => {
    const { diferenca } = calcularFechoCaixa({ ...base, valorNumerarioDia: 100, valorContado: 140 })
    expect(diferenca).toBe(-10)
  })
})

describe('agruparPorMetodo', () => {
  const e = (cliente: string, tipo: string, ordemTipo: number, metodo: string | null, valor: number) => ({
    cliente,
    tipo,
    ordemTipo,
    descricao: '',
    metodo,
    valor,
    quem: null,
  })

  it('separa por método, junta por tipo e ordena por nome', async () => {
    const { agruparPorMetodo } = await import('./fechoCaixa')
    const grupos = agruparPorMetodo([
      e('Zé', 'Treino Personalizado', 1, 'Numerário', 100),
      e('Ana', 'Bar', 60, 'Numerário', 2.5),
      e('Bia', 'Treino Personalizado', 1, 'Numerário', 80),
      e('Rui', 'Pilates', 3, 'MB Way', 60),
      e('Eva', 'Pilates', 3, 'Multibanco', 60),
      e('Ivo', 'Taxas', 50, 'Transferência', 18.5),
    ])
    expect(grupos.map((g) => g.grupo)).toEqual(['Numerário', 'MB Way', 'TPA / Transferências'])
    expect(grupos[0].linhas.map((l) => l.cliente)).toEqual(['Bia', 'Zé', 'Ana'])
    expect(grupos[0].total).toBe(182.5)
    expect(grupos[1].total).toBe(60)
    expect(grupos[2].linhas.map((l) => l.cliente)).toEqual(['Eva', 'Ivo'])
    expect(grupos[2].total).toBe(78.5)
  })

  it('mostra sempre os três métodos, mesmo sem pagamentos', async () => {
    const { agruparPorMetodo } = await import('./fechoCaixa')
    const grupos = agruparPorMetodo([])
    expect(grupos).toHaveLength(3)
    expect(grupos.every((g) => g.linhas.length === 0 && g.total === 0)).toBe(true)
  })
})
