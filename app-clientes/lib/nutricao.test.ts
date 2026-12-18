import { describe, expect, it } from 'vitest'
import { diasParaEscolher, estudiosComHoras, inicioDaConsulta, lerNutricaoInfo, notaMarcacao, pedeConfirmacao, podeDesmarcar, precoTexto, type Consulta, type NutricaoInfo } from './nutricao'

const info: NutricaoInfo = {
  preco: 40,
  dias: [
    { data: '2027-06-10', estudio: 'leiria', estudio_nome: 'Leiria', h60: ['10:00'], h45: ['10:00', '10:45'] },
    { data: '2027-06-10', estudio: 'fatima', estudio_nome: 'Fátima', h60: [], h45: ['10:00', '15:00'] },
    { data: '2027-06-03', estudio: 'fatima', estudio_nome: 'Fátima', h60: ['09:00'], h45: ['09:00'] },
  ],
}

const consulta: Consulta = {
  id: 'c',
  data: '2027-06-10',
  hora_inicio: '10:00',
  duracao_min: 45,
  modo: 'presencial',
  estudio_nome: 'Leiria',
  primeira: false,
  estado: 'Marcada',
  confirmacao: null,
  ajustada: false,
}

describe('nutrição na app', () => {
  it('lê a informação da gestão e aguenta lixo', () => {
    expect(lerNutricaoInfo(JSON.stringify(info)).dias).toHaveLength(3)
    expect(lerNutricaoInfo('x')).toEqual({ preco: null, dias: [] })
    expect(lerNutricaoInfo(null)).toEqual({ preco: null, dias: [] })
  })

  it('presencial mostra só o estúdio escolhido; primeira consulta usa os horários de 1 hora', () => {
    expect(diasParaEscolher(info, { primeira: false, modo: 'presencial', estudio: 'fatima' })).toEqual([
      { data: '2027-06-03', horarios: [{ hora: '09:00', estudio: 'fatima', estudio_nome: 'Fátima' }] },
      {
        data: '2027-06-10',
        horarios: [
          { hora: '10:00', estudio: 'fatima', estudio_nome: 'Fátima' },
          { hora: '15:00', estudio: 'fatima', estudio_nome: 'Fátima' },
        ],
      },
    ])
    expect(diasParaEscolher(info, { primeira: true, modo: 'presencial', estudio: 'leiria' }).map((d) => d.horarios.map((h) => h.hora))).toEqual([['10:00']])
  })

  it('online junta os estúdios, sem horas repetidas', () => {
    const d = diasParaEscolher(info, { primeira: false, modo: 'online', estudio: null }).find((x) => x.data === '2027-06-10')!
    expect(d.horarios.map((h) => h.hora)).toEqual(['10:00', '10:45', '15:00'])
  })

  it('lista os estúdios com horas e escreve o pedido', () => {
    expect(estudiosComHoras(info).map((e) => e.slug)).toEqual(['fatima', 'leiria'])
    expect(JSON.parse(notaMarcacao({ estudio: 'leiria', data: '2027-06-10', hora: '10:00', primeira: true, modo: 'online' }))).toEqual({
      e: 'leiria',
      d: '2027-06-10',
      h: '10:00',
      p: true,
      m: 'online',
    })
  })

  it('hora de Lisboa no verão e no inverno', () => {
    expect(inicioDaConsulta(consulta).toISOString()).toBe('2027-06-10T09:00:00.000Z')
    expect(inicioDaConsulta({ data: '2027-01-10', hora_inicio: '10:00' }).toISOString()).toBe('2027-01-10T10:00:00.000Z')
  })

  it('desmarca até 24 horas antes e pergunta na véspera', () => {
    expect(podeDesmarcar(consulta, new Date('2027-06-09T08:00:00Z'))).toBe(true)
    expect(podeDesmarcar(consulta, new Date('2027-06-09T10:00:00Z'))).toBe(false)
    expect(pedeConfirmacao(consulta, '2027-06-09', '2027-06-10', new Date('2027-06-09T18:00:00Z'))).toBe(true)
    expect(pedeConfirmacao({ ...consulta, confirmacao: 'vem' }, '2027-06-09', '2027-06-10', new Date('2027-06-09T18:00:00Z'))).toBe(false)
    expect(pedeConfirmacao(consulta, '2027-06-08', '2027-06-09', new Date('2027-06-08T18:00:00Z'))).toBe(false)
  })

  it('preço sem casas quando é redondo', () => {
    expect(precoTexto(40)).toBe('40 €')
    expect(precoTexto(42.5)).toBe('42,50 €')
    expect(precoTexto(null)).toBeNull()
  })
})
