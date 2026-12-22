import { describe, expect, it } from 'vitest'
import { parabensJaSairam, primeiraPassagemJaFoi, separarNaoEnviadas, separarParabens } from './estadoMensagens'
import type { PendenteLembrete } from './lembretesSms'

const p = (id: string, telefone: string | null, clienteId?: string): PendenteLembrete => ({
  origem: 'evento',
  id,
  data: '2027-06-10',
  hora_inicio: '09:30:00',
  destino: { nome: `Pessoa ${id}`, telefone, nomePreferido: null, clienteId },
  oQue: null,
})

describe('separarNaoEnviadas', () => {
  it('antes das 10:00 só conta como não enviada quem não tem número', () => {
    const r = separarNaoEnviadas([p('1', '912345678'), p('2', null, 'c2')], false)
    expect(r.aEsperar).toBe(1)
    expect(r.naoEnviadas).toEqual([
      { id: 'evento-2', tipo: 'lembrete', nome: 'Pessoa 2', oQue: 'treino', data: '2027-06-10', hora: '09:30', motivo: 'sem_numero', clienteId: 'c2' },
    ])
  })
  it('depois das 10:00 as que tinham número e não saíram também aparecem', () => {
    const r = separarNaoEnviadas([p('1', '912345678'), p('2', '12')], true)
    expect(r.aEsperar).toBe(0)
    expect(r.naoEnviadas.map((m) => m.motivo)).toEqual(['nao_saiu', 'sem_numero'])
  })
})

describe('primeiraPassagemJaFoi', () => {
  it('segue a hora de Lisboa e trata o domingo como já passado', () => {
    expect(primeiraPassagemJaFoi(new Date('2027-06-10T09:30:00Z'))).toBe(false) // 10:30 em Lisboa (verão): o envio é às 11:00
    expect(primeiraPassagemJaFoi(new Date('2027-06-10T10:09:00Z'))).toBe(false)
    expect(primeiraPassagemJaFoi(new Date('2027-06-10T10:10:00Z'))).toBe(true)
    expect(primeiraPassagemJaFoi(new Date('2027-06-13T07:00:00Z'))).toBe(true) // domingo
  })
})

describe('separarParabens', () => {
  const pessoas = [
    { id: 'a', nome: 'Ana', telefone: '912345678' },
    { id: 'b', nome: 'Bruno', telefone: null },
    { id: 'c', nome: 'Carla', telefone: '913333333' },
  ]
  it('ignora quem já recebeu e, antes do envio, só mostra quem não tem número', () => {
    const r = separarParabens(pessoas, new Set(['c']), '2027-06-10', false)
    expect(r.aEsperar).toBe(1)
    expect(r.naoEnviadas.map((m) => [m.nome, m.motivo, m.tipo])).toEqual([['Bruno', 'sem_numero', 'parabens']])
  })
  it('depois do envio da manhã, quem tinha número e não recebeu também aparece', () => {
    const r = separarParabens(pessoas, new Set(), '2027-06-10', true)
    expect(r.naoEnviadas.map((m) => m.motivo)).toEqual(['nao_saiu', 'sem_numero', 'nao_saiu'])
  })
  it('o envio da manhã conta a partir das 9:20 (hora do servidor)', () => {
    expect(parabensJaSairam(new Date('2027-01-10T09:19:00Z'))).toBe(false)
    expect(parabensJaSairam(new Date('2027-01-10T09:20:00Z'))).toBe(true)
    // 00:30 em Lisboa no verão: já é dia 11, mas o envio desse dia ainda não foi
    expect(parabensJaSairam(new Date('2027-07-10T23:30:00Z'))).toBe(false)
  })
})
