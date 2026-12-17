import { describe, expect, it } from 'vitest'
import { codigoDoQr, sessaoParaPresenca, type SessaoHoje } from './presenca'

describe('QR do tablet', () => {
  it('lê o código do endereço do QR', () => {
    expect(codigoDoQr('https://rc-clientes.vercel.app/presenca?c=a1b2c3d4e5f6')).toBe('a1b2c3d4e5f6')
    expect(codigoDoQr('  a1b2c3d4e5f6 ')).toBe('a1b2c3d4e5f6')
  })
  it('recusa outros QR', () => {
    expect(codigoDoQr('https://exemplo.pt/?c=a1b2c3d4e5f6')).toBeNull()
    expect(codigoDoQr('https://rc-clientes.vercel.app/presenca?c=XYZ')).toBeNull()
    expect(codigoDoQr('olá')).toBeNull()
  })
})

const treino: SessaoHoje = { tipo: 'treino', id: 't1', data: '2026-12-17', hora: '10:00', duracao: 60, titulo: 'Treino Personalizado', instrutor: 'Ana' }
const aula: SessaoHoje = { tipo: 'aula', id: 'a1', data: '2026-12-17', hora: '11:30', duracao: 50, titulo: 'Pilates', instrutor: null }
// Dezembro: Lisboa = UTC
const as = (hhmm: string) => new Date(`2026-12-17T${hhmm}:00Z`)

describe('sessão para registar presença', () => {
  it('de 30 min antes até 30 min depois do fim', () => {
    expect(sessaoParaPresenca([treino], '2026-12-17', as('09:29'))).toBeNull()
    expect(sessaoParaPresenca([treino], '2026-12-17', as('09:30'))?.id).toBe('t1')
    expect(sessaoParaPresenca([treino], '2026-12-17', as('11:30'))?.id).toBe('t1')
    expect(sessaoParaPresenca([treino], '2026-12-17', as('11:31'))).toBeNull()
  })
  it('só hoje, e a de início mais próximo', () => {
    expect(sessaoParaPresenca([{ ...treino, data: '2026-12-18' }], '2026-12-17', as('10:00'))).toBeNull()
    expect(sessaoParaPresenca([treino, aula], '2026-12-17', as('11:05'))?.id).toBe('a1')
    expect(sessaoParaPresenca([treino, aula], '2026-12-17', as('10:40'))?.id).toBe('t1')
  })
})
