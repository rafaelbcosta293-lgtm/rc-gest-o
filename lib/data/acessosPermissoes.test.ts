import { describe, expect, it } from 'vitest'
import {
  MODULOS_CONTA_PESSOAL_OMISSAO,
  ehContaFixa,
  ehEmailSemConta,
  emailPerfilSemConta,
  permissoesDaConta,
  podeConvidarParaApp,
  EMAIL_GERAL,
  EMAIL_POR_ESTUDIO,
} from './acessos'

describe('permissões das contas pessoais', () => {
  it('sem nada definido usa os módulos de omissão e a agenda só para ver', () => {
    expect(permissoesDaConta(undefined)).toEqual({ modulos: MODULOS_CONTA_PESSOAL_OMISSAO, agendaEscrita: false })
    expect(permissoesDaConta({ provider: 'email' }).modulos).toEqual(MODULOS_CONTA_PESSOAL_OMISSAO)
  })

  it('respeita o que a Administração definiu, incluindo nenhum módulo', () => {
    expect(permissoesDaConta({ modulos: ['agenda', 'clientes', 7], agenda_escrita: true })).toEqual({
      modulos: ['agenda', 'clientes'],
      agendaEscrita: true,
    })
    expect(permissoesDaConta({ modulos: [] }).modulos).toEqual([])
  })
})

describe('perfis sem conta', () => {
  it('têm um email interno reconhecível, que não é uma conta fixa', () => {
    const email = emailPerfilSemConta('AB12-cd')
    expect(email).toBe('rc.privatefitstudio+perfil-ab12cd@gmail.com')
    expect(ehEmailSemConta(email)).toBe(true)
    expect(ehContaFixa(email)).toBe(false)
    expect(ehEmailSemConta('rc.privatefitstudio@gmail.com')).toBe(false)
    expect(ehEmailSemConta('alguem@gmail.com')).toBe(false)
  })
})

describe('ehContaPartilhada', () => {
  it('inclui a Coordenação e as contas dos estúdios, mas não a do dono nem contas pessoais', async () => {
    const { ehContaPartilhada, EMAIL_GERAL, EMAIL_POR_ESTUDIO } = await import('./acessos')
    expect(ehContaPartilhada(EMAIL_GERAL)).toBe(true)
    expect(ehContaPartilhada(` ${EMAIL_POR_ESTUDIO.fatima.toUpperCase()} `)).toBe(true)
    expect(ehContaPartilhada(EMAIL_POR_ESTUDIO.leiria)).toBe(true)
    expect(ehContaPartilhada('rafaelbcosta293@gmail.com')).toBe(false)
    expect(ehContaPartilhada('instrutor@example.com')).toBe(false)
    expect(ehContaPartilhada(null)).toBe(false)
  })
})

describe('quem pode dar acesso à app do cliente', () => {
  it('a gestão pode em qualquer estúdio', () => {
    expect(podeConvidarParaApp('alguem@exemplo.pt', 'fatima', true)).toBe(true)
    expect(podeConvidarParaApp(null, 'leiria', true)).toBe(true)
  })

  it('a conta de cada estúdio pode, mas só no seu', () => {
    expect(podeConvidarParaApp(EMAIL_POR_ESTUDIO.fatima, 'fatima', false)).toBe(true)
    expect(podeConvidarParaApp(EMAIL_POR_ESTUDIO.fatima.toUpperCase(), 'fatima', false)).toBe(true)
    expect(podeConvidarParaApp(EMAIL_POR_ESTUDIO.fatima, 'leiria', false)).toBe(false)
    expect(podeConvidarParaApp(EMAIL_POR_ESTUDIO.leiria, 'leiria', false)).toBe(true)
  })

  it('as contas pessoais e a geral sem papel de gestão não podem', () => {
    expect(podeConvidarParaApp('instrutor@exemplo.pt', 'fatima', false)).toBe(false)
    expect(podeConvidarParaApp(EMAIL_GERAL, 'fatima', false)).toBe(false)
    expect(podeConvidarParaApp(null, 'fatima', false)).toBe(false)
  })
})
