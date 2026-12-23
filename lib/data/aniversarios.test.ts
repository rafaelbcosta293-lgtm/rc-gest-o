import { describe, expect, it } from 'vitest'
import { aniversariosDaSemana, preencherMensagem } from './aniversarios'

describe('preencherMensagem', () => {
  it('substitui {nome}', () => {
    expect(preencherMensagem('Olá {nome}!', 'Ana')).toBe('Olá Ana!')
  })

  it('usa só o primeiro nome quando o nome é composto', () => {
    expect(preencherMensagem('Olá {nome}!', 'Maria Albertina Rodrigues Nunes Pena')).toBe('Olá Maria!')
  })

  it('substitui {estimado} por "estimada" para género Feminino', () => {
    expect(preencherMensagem('{nome}, {estimado} cliente', 'Ana', 'Feminino')).toBe('Ana, estimada cliente')
  })

  it('substitui {estimado} por "estimado" para género Masculino', () => {
    expect(preencherMensagem('{nome}, {estimado} cliente', 'Bruno', 'Masculino')).toBe('Bruno, estimado cliente')
  })

  it('usa "estimado" quando o género é desconhecido (null ou omitido)', () => {
    expect(preencherMensagem('{estimado} cliente', 'Ana', null)).toBe('estimado cliente')
    expect(preencherMensagem('{estimado} cliente', 'Ana')).toBe('estimado cliente')
  })

  it('nome preferido sobrepõe-se ao primeiro nome', () => {
    expect(preencherMensagem('Olá {nome}!', 'Rui Pedro Catarino', null, 'Pedro')).toBe('Olá Pedro!')
  })
})

describe('aniversariosDaSemana', () => {
  const hoje = new Date('2026-12-23T12:00:00')
  const clientes = [
    { id: 'a', nome: 'Ana', nascimento: '1990-12-23' },
    { id: 'b', nome: 'Bruno', nascimento: '1985-12-27' },
    { id: 'c', nome: 'Carla', nascimento: '1980-12-30' },
    { id: 'd', nome: 'Duarte', nascimento: null },
  ]
  const treinos = [
    { cliente_id: 'a', data: '2026-12-23', hora_inicio: '18:00:00' },
    { cliente_id: 'b', data: '2026-12-28', hora_inicio: '09:00:00' },
    { cliente_id: 'b', data: '2026-12-24', hora_inicio: '10:30:00' },
  ]

  it('só os próximos 7 dias, por ordem, com idade feita nesse dia', () => {
    const r = aniversariosDaSemana(clientes, hoje, treinos)
    expect(r.map((x) => [x.nome, x.dias, x.idade])).toEqual([
      ['Ana', 0, 36],
      ['Bruno', 4, 41],
    ])
  })

  it('treino no próprio dia, senão o primeiro da semana, senão nenhum', () => {
    const r = aniversariosDaSemana(clientes, hoje, treinos)
    expect(r[0].treino).toEqual({ data: '2026-12-23', hora: '18:00' })
    expect(r[0].noDia).toBe(true)
    expect(r[1].treino).toEqual({ data: '2026-12-24', hora: '10:30' })
    expect(r[1].noDia).toBe(false)
    expect(aniversariosDaSemana(clientes, hoje, [])[1].treino).toBeNull()
  })
})
