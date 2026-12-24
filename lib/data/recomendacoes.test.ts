import { describe, expect, it } from 'vitest'
import { mensagemDoPedido, motivoDoPedido, numeroWhatsapp, podePedir, type ClienteParaPedir } from './recomendacoes'

const hoje = '2026-12-24'
const base: ClienteParaPedir = { desde: '2026-03-01', treinos30: 8, avaliadoEm: null, pedidaEm: null, naoPedir: false }

describe('recomendações', () => {
  it('só a quem treina bem e já está há dois meses', () => {
    expect(podePedir(base, hoje)).toBe(true)
    expect(podePedir({ ...base, treinos30: 4 }, hoje)).toBe(true)
    expect(podePedir({ ...base, treinos30: 3 }, hoje)).toBe(false)
    expect(podePedir({ ...base, desde: '2026-10-25' }, hoje)).toBe(true)
    expect(podePedir({ ...base, desde: '2026-10-26' }, hoje)).toBe(false)
  })

  it('não volta a pedir antes de 90 dias, nem a quem não se deve pedir', () => {
    expect(podePedir({ ...base, pedidaEm: '2026-09-26' }, hoje)).toBe(false)
    expect(podePedir({ ...base, pedidaEm: '2026-09-25' }, hoje)).toBe(true)
    expect(podePedir({ ...base, naoPedir: true }, hoje)).toBe(false)
  })

  it('o porquê', () => {
    expect(motivoDoPedido(base, true, hoje)).toBe('8 treinos em 30 dias · cliente há 9 meses')
    expect(motivoDoPedido({ ...base, desde: '2024-10-01', avaliadoEm: '2026-12-20' }, true, hoje)).toBe('8 treinos em 30 dias · avaliação física recente · cliente há 2 anos')
    expect(motivoDoPedido(base, false, hoje)).toBe('8 treinos em 30 dias')
  })

  it('mensagem e número', () => {
    const m = mensagemDoPedido('ana sofia', 'Fátima')
    expect(m.startsWith('Olá Ana,')).toBe(true)
    expect(m.endsWith('RC Private Fitness Studio Fátima')).toBe(true)
    expect(numeroWhatsapp('912 345 678')).toBe('351912345678')
    expect(numeroWhatsapp('+351 912345678')).toBe('351912345678')
    expect(numeroWhatsapp('0034612345678')).toBe('34612345678')
  })
})
