import { describe, expect, it } from 'vitest'
import {
  caminhoDaPessoa,
  caminhoDoFicheiro,
  diasUteisEntre,
  iniciais,
  nomeSeguro,
  resumoFaltas,
  resumoFerias,
  tamanhoLegivel,
  validarFalta,
  type FaltaEquipa,
} from './equipaRH'

const falta = (f: Partial<FaltaEquipa>): FaltaEquipa => ({
  id: 'x',
  perfil_id: 'p',
  inicio: '2026-03-02',
  fim: '2026-03-02',
  justificada: true,
  motivo: 'Doença',
  nota: null,
  dias_uteis: 1,
  documento_id: null,
  ...f,
})

describe('equipa', () => {
  it('dias úteis sem fins de semana nem feriados', () => {
    // 21 a 28 dez 2026: seg 21 … seg 28, com o Natal (sex 25) pelo meio.
    expect(diasUteisEntre('2026-12-21', '2026-12-28', 'fatima')).toBe(5)
    expect(diasUteisEntre('2026-06-19', '2026-06-22', 'fatima')).toBe(2) // 20 jun (feriado de Ourém) é sábado
    expect(diasUteisEntre('2026-05-22', '2026-05-22', 'leiria')).toBe(0) // feriado municipal de Leiria
    expect(diasUteisEntre('2026-05-22', '2026-05-22', 'fatima')).toBe(1)
    expect(diasUteisEntre('2026-05-23', '2026-05-22', 'fatima')).toBe(0)
  })

  it('férias: 22 dias por ano, aprovados e pendentes', () => {
    const r = resumoFerias(
      [
        { ano: 2026, dias: [], dias_uteis: 10, estado: 'Aprovado' },
        { ano: 2026, dias: [], dias_uteis: 5, estado: 'Pendente' },
        { ano: 2026, dias: [], dias_uteis: 3, estado: 'Recusado' },
      ],
      2026,
      'fatima'
    )
    expect(r).toEqual({ direito: 22, aprovados: 10, pendentes: 5, porMarcar: 7, aMais: 0 })
    const a = resumoFerias([{ ano: 2026, dias: [], dias_uteis: 25, estado: 'Aprovado' }], 2026, 'fatima')
    expect(a.porMarcar).toBe(0)
    expect(a.aMais).toBe(3)
  })

  it('férias que atravessam o ano contam só os dias desse ano', () => {
    const p = { ano: 2026, dias: ['2026-12-30', '2026-12-31', '2027-01-04', '2027-01-05'], dias_uteis: 4, estado: 'Aprovado' as const }
    expect(resumoFerias([p], 2026, 'fatima').aprovados).toBe(2)
    expect(resumoFerias([p], 2027, 'fatima').aprovados).toBe(2)
  })

  it('faltas justificadas e injustificadas por ano', () => {
    const r = resumoFaltas(
      [
        falta({ dias_uteis: 3, inicio: '2026-03-02', fim: '2026-03-04' }),
        falta({ justificada: false, motivo: null, dias_uteis: 1 }),
        falta({ inicio: '2025-05-05', fim: '2025-05-05' }),
        falta({ inicio: '2026-12-30', fim: '2027-01-05', dias_uteis: 5 }),
      ],
      2026,
      'fatima'
    )
    expect(r).toEqual({ justificadas: 5, injustificadas: 1, vezes: 3 })
  })

  it('validação das faltas', () => {
    const base = { inicio: '2026-03-02', fim: '2026-03-03', justificada: true, motivo: 'Doença', nota: null }
    expect(validarFalta(base)).toBeNull()
    expect(validarFalta({ ...base, fim: '2026-03-01' })).toMatch(/depois/)
    expect(validarFalta({ ...base, motivo: null })).toMatch(/motivo/)
    expect(validarFalta({ ...base, justificada: false })).toMatch(/injustificada/)
    expect(validarFalta({ ...base, justificada: false, motivo: null })).toBeNull()
    expect(validarFalta({ ...base, inicio: 'ontem' })).toMatch(/datas/)
  })

  it('nomes e caminhos dos ficheiros', () => {
    expect(nomeSeguro('Cartão de Cidadão (frente).JPG')).toBe('cartao-de-cidadao-frente.jpg')
    expect(nomeSeguro('../../etc/passwd')).toBe('etc-passwd')
    expect(nomeSeguro('...')).toBe('ficheiro')
    expect(caminhoDoFicheiro('abc', 'documentos', 'Contrato 2026.pdf', 1)).toBe('abc/documentos/1-contrato-2026.pdf')
    expect(caminhoDaPessoa('abc/documentos/1-x.pdf', 'abc')).toBe(true)
    expect(caminhoDaPessoa('abd/documentos/1-x.pdf', 'abc')).toBe(false)
    expect(caminhoDaPessoa('abc/../abd/x.pdf', 'abc')).toBe(false)
  })

  it('textos', () => {
    expect(tamanhoLegivel(900)).toBe('900 B')
    expect(tamanhoLegivel(2048)).toBe('2 KB')
    expect(tamanhoLegivel(3.5 * 1024 * 1024)).toBe('3,5 MB')
    expect(iniciais('Miguel Lapas')).toBe('ML')
    expect(iniciais('  carolina  ')).toBe('C')
  })
})
