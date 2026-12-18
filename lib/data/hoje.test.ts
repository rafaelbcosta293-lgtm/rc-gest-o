import { describe, expect, it } from 'vitest'
import { horaDoRegisto } from './hoje'

describe('horaDoRegisto', () => {
  it('mostra a hora de Lisboa quando foi registado no dia do pagamento', () => {
    // Inverno: Lisboa = UTC.
    expect(horaDoRegisto('2026-12-18T14:32:10Z', '2026-12-18')).toBe('14:32')
    // Verão: Lisboa = UTC+1.
    expect(horaDoRegisto('2026-07-01T08:05:00Z', '2026-07-01')).toBe('09:05')
  })

  it('conta o dia em Lisboa, não em UTC', () => {
    expect(horaDoRegisto('2026-06-30T23:30:00Z', '2026-07-01')).toBe('00:30')
  })

  it('não mostra hora num pagamento lançado noutro dia', () => {
    expect(horaDoRegisto('2026-12-16T17:53:03Z', '2026-11-30')).toBeNull()
    expect(horaDoRegisto(null, '2026-12-18')).toBeNull()
  })
})
