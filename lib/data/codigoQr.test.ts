import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { codigoQr, janelaQr, urlPresenca } from './codigoQr'
import { respostaCheckinApp } from '@/lib/appClientes/pedidos'

describe('QR do tablet de presenças', () => {
  it('é a mesma conta da base de dados (sha256 de "token:janela", 12 caracteres)', async () => {
    const esperado = createHash('sha256').update('abc123:57000000').digest('hex').slice(0, 12)
    expect(await codigoQr('abc123', 57000000)).toBe(esperado)
    expect(await codigoQr('abc123', 57000000)).toMatch(/^[0-9a-f]{12}$/)
  })

  it('muda a cada 30 segundos', () => {
    expect(janelaQr(0)).toBe(0)
    expect(janelaQr(29_999)).toBe(0)
    expect(janelaQr(30_000)).toBe(1)
  })

  it('aponta para a página de presença da app do cliente', () => {
    expect(urlPresenca('https://rc-clientes.vercel.app/', 'a1b2c3d4e5f6')).toBe('https://rc-clientes.vercel.app/presenca?c=a1b2c3d4e5f6')
  })
})

describe('resposta à presença pela app', () => {
  it('confirma o treino ou a aula, com a hora', () => {
    expect(respostaCheckinApp({ estado: 'ok', tipo: 'treino', hora: '10:00', repetido: false })).toEqual({
      estado: 'aceite',
      resposta: 'Presença registada no treino das 10:00. Bom treino!',
    })
    expect(respostaCheckinApp({ estado: 'ok', tipo: 'aula', hora: '18:30', repetido: true })?.resposta).toBe(
      'A sua presença na aula das 18:30 já estava registada.'
    )
  })

  it('recusa sem treino, com código antigo ou sem mensalidade', () => {
    expect(respostaCheckinApp({ estado: 'recusado' })?.estado).toBe('recusado')
    expect(respostaCheckinApp({ estado: 'codigo_invalido' })?.resposta).toContain('Leia outra vez')
    expect(respostaCheckinApp({ estado: 'atrasado' })?.estado).toBe('recusado')
    expect(respostaCheckinApp({ estado: 'sem_mensalidade', tipo: 'treino', hora: '10:00' })?.resposta).toContain('mensalidade')
  })

  it('resultado desconhecido: tenta outra vez na volta seguinte', () => {
    expect(respostaCheckinApp(null)).toBeNull()
    expect(respostaCheckinApp({ estado: 'erro' })).toBeNull()
  })
})
