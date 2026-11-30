import { describe, expect, it } from 'vitest'
import { estadoDoVoucher, resumoVouchers, rotuloVoucher, voucherDisponivel } from './vouchers'

const base = { usado_em: null, anulado_em: null, usar_ate: null }

describe('estado do voucher', () => {
  it('por usar, usado, anulado', () => {
    expect(estadoDoVoucher(base, '2026-12-01')).toBe('por_usar')
    expect(estadoDoVoucher({ ...base, usado_em: '2026-12-01T10:00:00Z' }, '2026-12-01')).toBe('usado')
    expect(estadoDoVoucher({ ...base, anulado_em: '2026-12-01T10:00:00Z' }, '2026-12-01')).toBe('anulado')
  })
  it('anulado ganha a tudo; usado ganha ao prazo', () => {
    expect(estadoDoVoucher({ usado_em: 'x', anulado_em: 'y', usar_ate: '2026-01-01' }, '2026-12-01')).toBe('anulado')
    expect(estadoDoVoucher({ ...base, usado_em: 'x', usar_ate: '2026-01-01' }, '2026-12-01')).toBe('usado')
  })
  it('o prazo só passa no dia seguinte', () => {
    expect(estadoDoVoucher({ ...base, usar_ate: '2026-12-01' }, '2026-12-01')).toBe('por_usar')
    expect(estadoDoVoucher({ ...base, usar_ate: '2026-11-30' }, '2026-12-01')).toBe('expirado')
  })
  it('um voucher com o prazo passado continua a poder ser usado', () => {
    expect(voucherDisponivel({ ...base, usar_ate: '2026-01-01' })).toBe(true)
    expect(voucherDisponivel({ ...base, usado_em: 'x' })).toBe(false)
    expect(voucherDisponivel({ ...base, anulado_em: 'x' })).toBe(false)
  })
})

describe('rótulo', () => {
  it('com e sem destinatário', () => {
    expect(rotuloVoucher({ codigo: 'V26-0001', comprador_nome: 'Ana', beneficiario_nome: 'Rui' }, 'PT 2x')).toBe(
      'V26-0001 · PT 2x · de Ana para Rui'
    )
    expect(rotuloVoucher({ codigo: 'V26-0002', comprador_nome: 'Ana', beneficiario_nome: null }, null)).toBe(
      'V26-0002 · comprado por Ana'
    )
  })
})

describe('resumo', () => {
  const v = (extra: Partial<Parameters<typeof resumoVouchers>[0][number]>) => ({
    ...base,
    valor: 100,
    data_venda: '2026-12-05',
    plano: 'PT 2x',
    ...extra,
  })
  it('vendidos do período, por usar de sempre, anulados à parte', () => {
    const r = resumoVouchers(
      [
        v({}),
        v({ usado_em: '2026-12-10T10:00:00Z', valor: 80 }),
        v({ anulado_em: '2026-12-06T10:00:00Z' }),
        v({ plano: 'Pilates', valor: 45.5, usar_ate: '2026-12-08' }),
        // Vendido antes do período, ainda por usar.
        v({ data_venda: '2026-10-01', valor: 60 }),
        // Vendido antes e já usado: não conta para nada aqui.
        v({ data_venda: '2026-10-01', usado_em: '2026-10-20T10:00:00Z' }),
      ],
      '2026-12-01',
      '2027-01-01',
      '2026-12-15'
    )
    expect(r.vendidos).toBe(3)
    expect(r.valorVendido).toBe(225.5)
    expect(r.usadosDoPeriodo).toBe(1)
    expect(r.anulados).toBe(1)
    expect(r.porUsar).toBe(3)
    expect(r.valorPorUsar).toBe(205.5)
    expect(r.expirados).toBe(1)
    expect(r.porPlano).toEqual([
      { plano: 'PT 2x', vendidos: 2, valor: 180, usados: 1 },
      { plano: 'Pilates', vendidos: 1, valor: 45.5, usados: 0 },
    ])
  })
  it('sem vouchers', () => {
    expect(resumoVouchers([], '2026-12-01', '2027-01-01', '2026-12-15')).toMatchObject({ vendidos: 0, porUsar: 0, porPlano: [] })
  })
})
