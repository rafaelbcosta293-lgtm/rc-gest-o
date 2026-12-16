import { describe, expect, it } from 'vitest'
import { acaoDaLead, mensagemDaAcao, motivoDaAcao, primeiroNome, type LeadParaAcao } from './leadsDoDia'

const hoje = '2026-12-16'
const base: LeadParaAcao = {
  estado: 'Contactada',
  temperatura: 'Morna',
  objetivo: null,
  proximoContacto: null,
  visitaData: null,
  tentativas: 1,
  comSucesso: 0,
  ultimoContacto: '2026-12-01',
  mudouEm: null,
  entrouEm: '2026-11-20',
}

describe('leads do dia', () => {
  it('segue a ordem do relatório da manhã', () => {
    expect(acaoDaLead({ ...base, estado: 'Experimental realizada', ultimoContacto: '2026-12-10' }, hoje)).toBe('fechar')
    expect(acaoDaLead({ ...base, estado: 'Experimental realizada', ultimoContacto: '2026-12-15' }, hoje)).toBeNull()
    expect(acaoDaLead({ ...base, estado: 'Nova', tentativas: 0, ultimoContacto: null, entrouEm: '2026-12-15' }, hoje)).toBe('primeiro')
    expect(acaoDaLead({ ...base, proximoContacto: '2026-12-16' }, hoje)).toBe('combinado')
    expect(acaoDaLead({ ...base, proximoContacto: '2026-12-20' }, hoje)).toBeNull()
    expect(acaoDaLead({ ...base, estado: 'Falhou a experimental', mudouEm: '2026-12-05' }, hoje)).toBe('remarcar')
    expect(acaoDaLead({ ...base, estado: 'Falhou a experimental', ultimoContacto: '2026-12-10', mudouEm: '2026-12-05' }, hoje)).toBeNull()
    expect(acaoDaLead({ ...base, estado: 'Experimental agendada', visitaData: '2026-12-14' }, hoje)).toBe('registar')
    expect(acaoDaLead({ ...base, tentativas: 4, comSucesso: 0 }, hoje)).toBe('ultima')
    expect(acaoDaLead({ ...base, tentativas: 4, comSucesso: 1 }, hoje)).toBe('parada')
    expect(acaoDaLead({ ...base, ultimoContacto: '2026-12-12' }, hoje)).toBeNull()
  })

  it('primeiro nome limpo e com maiúscula', () => {
    expect(primeiroNome('•Nanda Vitória•')).toBe('Nanda')
    expect(primeiroNome('carolina damasio rodrigues')).toBe('Carolina')
    expect(primeiroNome('bonanca07.')).toBe('Bonanca')
  })

  it('mensagens com o primeiro nome, o objetivo e o estúdio', () => {
    const m = mensagemDaAcao('fechar', { nome: 'Margarida Silva', estado: 'Experimental realizada', objetivo: 'Tonificação', diasSemContacto: 29 }, 'Leiria')!
    expect(m).toBe(
      'Olá Margarida, esperamos que tenha gostado da sua sessão experimental. Gostávamos de saber como se sentiu e se quer avançar com os treinos para tonificação. Qual é a melhor altura para falarmos? RC Private Fitness Studio Leiria'
    )
    expect(mensagemDaAcao('registar', { nome: 'João', estado: 'Experimental agendada', objetivo: null, diasSemContacto: 2 }, 'Fátima')).toBeNull()
    for (const acao of ['fechar', 'primeiro', 'combinado', 'remarcar', 'parada', 'ultima'] as const) {
      const t = mensagemDaAcao(acao, { nome: 'Ana Sofia', estado: 'Contactada', objetivo: 'Perda de peso', diasSemContacto: 10 }, 'Fátima')!
      expect(t.startsWith('Olá Ana,')).toBe(true)
      expect(t.endsWith('RC Private Fitness Studio Fátima')).toBe(true)
      expect(t.length).toBeLessThanOrEqual(300)
    }
  })

  it('o porquê em poucas palavras', () => {
    expect(motivoDaAcao('ultima', { ...base, tentativas: 5, ultimoResultado: null, ultimoContacto: '2026-11-24' }, hoje)).toBe('5 tentativas, nunca atendeu · 22 dias')
    expect(motivoDaAcao('primeiro', { ...base, entrouEm: '2026-12-15', ultimoResultado: null }, hoje)).toBe('entrou ontem')
  })
})
