import { describe, expect, it } from 'vitest'
import { agruparPorCategoria, diasDesde, estadoDoProduto, formatarQuantidade, lerQuantidade, precisaDeAlerta, type ProdutoInventario } from './inventario'

describe('estadoDoProduto', () => {
  it('esgotado a zero, a terminar no mínimo ou abaixo, ok acima', () => {
    expect(estadoDoProduto(0, 2)).toBe('esgotado')
    expect(estadoDoProduto(2, 2)).toBe('a_terminar')
    expect(estadoDoProduto(1.5, 2)).toBe('a_terminar')
    expect(estadoDoProduto(3, 2)).toBe('ok')
  })
  it('mínimo 0: só avisa quando acaba', () => {
    expect(precisaDeAlerta(1, 0)).toBe(false)
    expect(precisaDeAlerta(0, 0)).toBe(true)
  })
  it('o mínimo é próprio de cada produto', () => {
    expect(precisaDeAlerta(2, 10)).toBe(true)
    expect(precisaDeAlerta(2, 1)).toBe(false)
  })
})

describe('lerQuantidade', () => {
  it('aceita vírgula e ponto, com até duas casas', () => {
    expect(lerQuantidade('2')).toBe(2)
    expect(lerQuantidade(' 2,5 ')).toBe(2.5)
    expect(lerQuantidade('0.25')).toBe(0.25)
  })
  it('recusa vazio, texto, negativo e três casas', () => {
    for (const v of ['', 'abc', '-1', '1.234', null]) expect(lerQuantidade(v)).toBeNull()
  })
})

describe('apresentação', () => {
  it('formata decimais à portuguesa', () => {
    expect(formatarQuantidade(3)).toBe('3')
    expect(formatarQuantidade(2.5)).toBe('2,5')
  })
  it('conta os dias desde a última contagem', () => {
    const agora = Date.parse('2026-12-28T12:00:00Z')
    expect(diasDesde('2026-12-25T12:00:00Z', agora)).toBe(3)
    expect(diasDesde(null, agora)).toBeNull()
  })
  it('agrupa por categoria e ordena por nome', () => {
    const p = (nome: string, categoria: string) => ({ nome, categoria }) as ProdutoInventario
    const g = agruparPorCategoria([p('Sabão', 'Limpeza'), p('Água', 'Bar'), p('Lixívia', 'Limpeza')])
    expect(g.map((x) => x.categoria)).toEqual(['Bar', 'Limpeza'])
    expect(g[1].produtos.map((x) => x.nome)).toEqual(['Lixívia', 'Sabão'])
  })
})
