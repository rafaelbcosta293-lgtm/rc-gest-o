import { describe, expect, it } from 'vitest'
import { filaPresa } from './smsAvulsos'
import { lerEstadoDoGateway } from '@/lib/sms/gateway'

describe('lerEstadoDoGateway', () => {
  it('só conta como enviado o que o telemóvel diz que saiu', () => {
    expect(lerEstadoDoGateway('Sent')).toBe('enviado')
    expect(lerEstadoDoGateway('Delivered')).toBe('enviado')
    expect(lerEstadoDoGateway('Failed')).toBe('falhou')
  })

  it('na fila do telemóvel, ou com resposta estranha, continua a aguardar', () => {
    expect(lerEstadoDoGateway('Pending')).toBe('a_aguardar')
    expect(lerEstadoDoGateway('Processed')).toBe('a_aguardar')
    expect(lerEstadoDoGateway(undefined)).toBe('a_aguardar')
  })
})

describe('filaPresa', () => {
  it('não avança enquanto houver uma mensagem por confirmar', () => {
    expect(filaPresa([{ estado: 'aceite' }, { estado: 'pendente' }])).toBe(true)
    expect(filaPresa([{ estado: 'a_enviar' }])).toBe(true)
  })

  it('avança quando só há mensagens à espera de vez', () => {
    expect(filaPresa([{ estado: 'pendente' }, { estado: 'pendente' }])).toBe(false)
    expect(filaPresa([])).toBe(false)
  })
})
