import { describe, expect, it } from 'vitest'
import { primeiraPassagemJaFoi, separarNaoEnviadas } from './estadoMensagens'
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
      { id: 'evento-2', nome: 'Pessoa 2', oQue: 'treino', data: '2027-06-10', hora: '09:30', motivo: 'sem_numero', clienteId: 'c2' },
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
    expect(primeiraPassagemJaFoi(new Date('2027-06-10T08:59:00Z'))).toBe(false) // 09:59 em Lisboa (verão)
    expect(primeiraPassagemJaFoi(new Date('2027-06-10T09:00:00Z'))).toBe(true)
    expect(primeiraPassagemJaFoi(new Date('2027-06-13T07:00:00Z'))).toBe(true) // domingo
  })
})
