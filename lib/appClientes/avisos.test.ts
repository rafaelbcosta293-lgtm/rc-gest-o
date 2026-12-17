import { describe, expect, it } from 'vitest'
import { avisoPrecisaSms, horaDeEnviarSms, montarAvisosApp, posicoesNaEspera, textoSmsAviso, type AvisoGestao } from './avisos'
import { leadDoConvite, leadDoInteresse, limparNotas } from './recebidos'
import { montarServicosInfo } from './copia'

const base: AvisoGestao = {
  id: 'a1',
  cliente_id: 'c1',
  estudio_id: 1,
  tipo: 'horario_alterado',
  alvo_tipo: 'aula',
  alvo_id: 'au1',
  titulo: 'Treino Acompanhado',
  data_antes: '2026-12-19',
  hora_antes: '09:00:00',
  data: '2026-12-19',
  hora: '13:30:00',
  criado_em: '2026-12-16T10:00:00Z',
  atualizado_em: '2026-12-16T10:00:00Z',
}

describe('avisos na app', () => {
  it('copia só os avisos de marcações que ainda não passaram, com a hora curta', () => {
    const r = montarAvisosApp([base, { ...base, id: 'a2', data: '2026-12-01' }], new Date('2026-12-16T12:00:00Z'))
    expect(r.map((a) => a.id)).toEqual(['a1'])
    expect(r[0].hora).toBe('13:30')
    expect(r[0].hora_antes).toBe('09:00')
  })

  it('calcula a posição na lista de espera pela ordem de entrada', () => {
    const entradas = [
      { aula_id: 'x', cliente_id: 'b', criado_em: '2026-12-16T10:05:00Z' },
      { aula_id: 'x', cliente_id: 'a', criado_em: '2026-12-16T10:00:00Z' },
      { aula_id: 'y', cliente_id: 'b', criado_em: '2026-12-16T09:00:00Z' },
    ]
    expect(posicoesNaEspera(entradas, 'b')).toEqual([
      { aula_id: 'x', posicao: 2 },
      { aula_id: 'y', posicao: 1 },
    ])
    expect(posicoesNaEspera(entradas, 'z')).toEqual([])
  })
})

describe('SMS de recurso', () => {
  it('só sai entre as 8:00 e as 21:30 e nunca ao domingo', () => {
    expect(horaDeEnviarSms(new Date('2026-12-16T07:59:00Z'))).toBe(false) // 7:59 em Lisboa
    expect(horaDeEnviarSms(new Date('2026-12-16T08:00:00Z'))).toBe(true)
    expect(horaDeEnviarSms(new Date('2026-12-16T21:31:00Z'))).toBe(false)
    expect(horaDeEnviarSms(new Date('2026-12-20T12:00:00Z'))).toBe(false) // domingo
  })

  it('espera 2 horas pela resposta na app, menos se não tem app ou a aula está perto', () => {
    const agora = new Date('2026-12-16T11:00:00Z')
    expect(avisoPrecisaSms(base, true, agora)).toBe(false) // 1 hora depois
    expect(avisoPrecisaSms(base, true, new Date('2026-12-16T12:00:00Z'))).toBe(true)
    expect(avisoPrecisaSms(base, false, new Date('2026-12-16T10:10:00Z'))).toBe(true)
    // Aula daqui a 2 horas: 15 minutos chegam.
    const perto = { ...base, data: '2026-12-16', hora: '13:00:00', atualizado_em: '2026-12-16T10:50:00Z' }
    expect(avisoPrecisaSms(perto, true, agora)).toBe(false)
    expect(avisoPrecisaSms(perto, true, new Date('2026-12-16T11:06:00Z'))).toBe(true)
  })

  it('nunca para treinos nem para aulas que já passaram', () => {
    const tarde = new Date('2026-12-18T12:00:00Z')
    expect(avisoPrecisaSms({ ...base, alvo_tipo: 'treino' }, true, tarde)).toBe(false)
    expect(avisoPrecisaSms(base, true, new Date('2026-12-19T14:00:00Z'))).toBe(false)
  })

  it('escreve o texto com o dia e as duas horas', () => {
    const t = textoSmsAviso(base, 'Ana')
    expect(t).toContain('Olá Ana!')
    expect(t).toContain('aula de Treino Acompanhado de sábado, dia 19')
    expect(t).toContain('passa a ser às 13:30 (em vez das 09:00)')
    expect(textoSmsAviso({ ...base, tipo: 'lugar_lista_espera', hora_antes: null }, 'Ana')).toContain('o lugar já é seu')
  })
})

describe('o que chega da app', () => {
  it('limpa as notas do plano', () => {
    expect(
      limparNotas([{ i: 2, exercicio: ' Remada ', nota: ' 20 kg ' }, { i: 0, nota: '' }, { nota: 'sem i' }, 'lixo', { i: 1, exercicio: 'Agachamento', nota: 'ok' }])
    ).toEqual([
      { i: 1, exercicio: 'Agachamento', nota: 'ok' },
      { i: 2, exercicio: 'Remada', nota: '20 kg' },
    ])
    expect(limparNotas(null)).toEqual([])
  })

  it('cria a lead do convite com a origem e quem convidou', () => {
    const l = leadDoConvite(
      { id: 'k1', conta_id: 'c', nome: ' Rita ', telefone: '912345678', interesse: 'Pilates', criado_em: '' },
      { nome: 'Ana Silva', estudio_id: 2 }
    )
    expect(l).toMatchObject({ estudioId: 2, nome: 'Rita', telefone: '+351912345678', origem: 'Member-get-member', externalId: 'app-convite:k1' })
    expect(l.nota).toBe('Convidado(a) pela app do cliente por Ana Silva. Interesse: Pilates.')
  })

  it('cria uma lead quente, para hoje, quando o cliente quer saber mais de um serviço', () => {
    const l = leadDoInteresse('p9', 'Pilates', { nome: ' Ana Silva ', telefone: '912 345 678', email: '', estudio_id: 1 }, '2026-12-17')
    expect(l).toMatchObject({
      estudioId: 1,
      nome: 'Ana Silva',
      telefone: '+351912345678',
      email: null,
      origem: 'App do cliente',
      externalId: 'app-interesse:p9',
      modalidadeInteresse: 'Pilates',
      temperatura: 'Quente',
      proximoContacto: '2026-12-17',
    })
    expect(l.nota).toBe('Cliente atual. Pediu na app, a 17/12/2026, para saber mais sobre Pilates.')
  })

  it('lista só os serviços ativos, com a descrição curta', () => {
    expect(
      montarServicosInfo([
        { chave: 'pilates', nome: 'Pilates', ativo: true },
        { chave: 'velho', nome: 'Velho', ativo: false },
      ])
    ).toEqual([{ nome: 'Pilates', descricao: 'Aulas em grupo para força, postura e mobilidade.' }])
  })
})
