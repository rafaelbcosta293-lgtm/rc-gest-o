import { describe, expect, it } from 'vitest'
import { instanteLisboa, somarDiasIso } from './tempo'
import { MAX_PLANOS_NA_APP, impressao, montarAulas, montarDadosConta, montarPlanos, type PlanoGestao } from './copia'
import { avaliarDesmarcacao, erroDeRegra, fecharDesmarcacao } from './pedidos'
import { gerarCodigo, linkAtivacao, mensagemConvite } from './convite'

describe('tempo de Lisboa', () => {
  it('inverno = UTC, verão = UTC+1', () => {
    expect(instanteLisboa('2026-12-01', '18:30').toISOString()).toBe('2026-12-01T18:30:00.000Z')
    expect(instanteLisboa('2026-07-01', '18:30').toISOString()).toBe('2026-07-01T17:30:00.000Z')
  })
  it('soma dias', () => {
    expect(somarDiasIso('2026-12-31', 1)).toBe('2027-01-01')
    expect(somarDiasIso('2026-03-01', -1)).toBe('2026-02-28')
  })
})

describe('cópia para a app do cliente', () => {
  const servicos = new Map([[3, { nome: 'Pilates', reserva_abre_horas: 48 }]])
  const nomes = new Map([['p1', 'Ana Maria Silva']])
  it('aulas: só horário, vagas e primeiro nome do instrutor', () => {
    const [a] = montarAulas(
      [{ id: 'a1', estudio_id: 2, servico_id: 3, data: '2026-12-02', hora_inicio: '19:00:00', duracao_min: 50, instrutor_id: 'p1', lotacao: 5, estado: 'Aberta' }],
      new Map([['a1', 7]]),
      servicos,
      nomes,
      new Map([[2, 'leiria']])
    )
    expect(a).toEqual({
      id: 'a1',
      estudio_slug: 'leiria',
      servico: 'Pilates',
      data: '2026-12-02',
      hora_inicio: '19:00',
      duracao_min: 50,
      instrutor: 'Ana',
      lotacao: 5,
      ocupadas: 5,
      estado: 'Aberta',
      reserva_abre_em: '2026-11-30T19:00:00.000Z',
      cancelar_ate: '2026-12-02T17:00:00.000Z',
    })
    expect(Object.keys(a)).not.toContain('inscritos')
  })
  it('aulas de estúdios sem contas ficam de fora', () => {
    expect(
      montarAulas(
        [{ id: 'a1', estudio_id: 9, servico_id: 3, data: '2026-12-02', hora_inicio: '19:00', duracao_min: 50, instrutor_id: null, lotacao: 5, estado: 'Aberta' }],
        new Map(),
        servicos,
        nomes,
        new Map([[2, 'leiria']])
      )
    ).toEqual([])
  })
  it('dados da conta: sem cliente_id, sem notas, presenças de treinos e aulas', () => {
    const d = montarDadosConta({
      contaId: 'c1',
      nome: 'Rui',
      eventos: [
        { id: 'e1', cliente_id: 'x', tipo: 'Treino', data: '2026-12-03', hora_inicio: '09:00:00', duracao_min: 60, estado: 'Agendado', pt_id: 'p1', servico_id: null },
        { id: 'e2', cliente_id: 'x', tipo: 'Reunião', data: '2026-12-03', hora_inicio: '10:00:00', duracao_min: 60, estado: 'Agendado', pt_id: null, servico_id: null },
      ],
      presencas: [{ id: 'pr1', cliente_id: 'x', data: '2026-11-01', estado: 'Presente' }],
      inscricoes: [
        { id: 'i1', cliente_id: 'x', aula_id: 'a1', estado: 'Presente', data: '2026-11-02', servico_id: 3 },
        { id: 'i2', cliente_id: 'x', aula_id: 'a2', estado: 'Inscrito', data: '2026-12-02', servico_id: 3 },
      ],
      avaliacoes: [],
      aulasNaApp: new Set(['a2']),
      servicos,
      nomes,
    })
    expect(d.treinos).toEqual([{ id: 'e1', data: '2026-12-03', hora_inicio: '09:00', duracao_min: 60, servico: 'Treino', instrutor: 'Ana', estado: 'Agendado' }])
    expect(d.presencas.map((p) => p.tipo)).toEqual(['Treino', 'Pilates'])
    expect(d.inscricoes).toEqual([{ aula_id: 'a2', estado: 'Inscrito' }])
    expect(JSON.stringify(d)).not.toContain('cliente_id')
    expect(impressao(d)).toBe(impressao(JSON.parse(JSON.stringify(d))))
  })
})

describe('pedidos da app', () => {
  const agora = new Date('2026-12-01T10:00:00Z')
  const ev = { id: 'e1', cliente_id: 'c1', tipo: 'Treino', estado: 'Agendado', data: '2026-12-02', hora_inicio: '09:00:00' }
  it('desmarcação só do próprio, agendado e no futuro', () => {
    expect(avaliarDesmarcacao(ev, 'c1', agora)).toBeNull()
    expect(avaliarDesmarcacao(ev, 'outro', agora)).toBe('Treino não encontrado.')
    expect(avaliarDesmarcacao({ ...ev, estado: 'Cancelado' }, 'c1', agora)).toBe('Este treino já está desmarcado.')
    expect(avaliarDesmarcacao({ ...ev, data: '2026-12-01', hora_inicio: '09:30' }, 'c1', agora)).toMatch(/já começou/)
  })
  it('fecha sozinho quando é desmarcado ou já passou', () => {
    expect(fecharDesmarcacao(ev, agora)).toBeNull()
    expect(fecharDesmarcacao({ ...ev, estado: 'Cancelado' }, agora)).toBe('aceite')
    expect(fecharDesmarcacao({ ...ev, data: '2026-11-30' }, agora)).toBe('recusado')
  })
  it('só os erros das regras vão para o cliente', () => {
    expect(erroDeRegra({ code: 'P0001', message: 'A aula está cheia.' })).toBe('A aula está cheia.')
    expect(erroDeRegra({ code: '08006', message: 'ligação' })).toBeNull()
  })
})

describe('convite', () => {
  it('código sem caracteres ambíguos', () => {
    const c = gerarCodigo()
    expect(c).toMatch(/^[A-HJ-NP-Z2-9]{8}$/)
  })
  it('link e mensagem', () => {
    const l = linkAtivacao('https://app.x', 'L25022', 'ABCD2345')
    expect(l).toBe('https://app.x/ativar?n=L25022&c=ABCD2345')
    expect(mensagemConvite('Rui', 'L25022', l, false)).toContain('nº de cliente: L25022')
  })
})

describe('planos de treino na app', () => {
  const nomes = new Map([['pt1', 'Miguel Lapas']])
  const plano = (over: Partial<PlanoGestao> = {}): PlanoGestao => ({
    id: 'p1',
    cliente_id: 'c1',
    data: '2026-12-07',
    foco: 'Peito e costas',
    tipo_treino: 'Força',
    pt_id: 'pt1',
    sessao_exercicios: [
      { ordem: 2, bloco: 'Principal', exercicio_nome: 'Supino', series: '3', reps: '12', carga: '20', descanso: '60', nota: ' devagar ' },
      { ordem: 1, bloco: 'Aquecimento', exercicio_nome: 'Bicicleta', series: '1', reps: '5', carga: '', descanso: null, nota: null },
      { ordem: 3, bloco: 'Principal', exercicio_nome: '   ', series: null, reps: null, carga: null, descanso: null, nota: null },
    ],
    ...over,
  })

  it('leva o título, o autor e os exercícios pela ordem do plano, sem linhas vazias', () => {
    const [p] = montarPlanos([plano()], nomes)
    expect(p).toEqual({
      id: 'p1',
      data: '2026-12-07',
      titulo: 'Força · Peito e costas',
      autor: 'Miguel',
      exercicios: [
        { bloco: 'Aquecimento', nome: 'Bicicleta', series: '1', reps: '5', carga: null, descanso: null, nota: null },
        { bloco: 'Principal', nome: 'Supino', series: '3', reps: '12', carga: '20', descanso: '60', nota: 'devagar' },
      ],
    })
    // Só o que o cliente precisa para treinar — nada de notas internas.
    expect(Object.keys(p).sort()).toEqual(['autor', 'data', 'exercicios', 'id', 'titulo'])
  })

  it('sem tipo nem foco chama-se "Plano de treino"; sem exercícios não vai para a app', () => {
    expect(montarPlanos([plano({ foco: null, tipo_treino: ' ' })], nomes)[0].titulo).toBe('Plano de treino')
    expect(montarPlanos([plano({ sessao_exercicios: [] })], nomes)).toEqual([])
  })

  it('mostra os mais recentes primeiro e não mais do que o limite', () => {
    const muitos = Array.from({ length: MAX_PLANOS_NA_APP + 3 }, (_, i) => plano({ id: `p${i}`, data: `2026-11-${String(i + 1).padStart(2, '0')}` }))
    const r = montarPlanos(muitos, nomes)
    expect(r).toHaveLength(MAX_PLANOS_NA_APP)
    expect(r[0].data).toBe(`2026-11-${String(MAX_PLANOS_NA_APP + 3).padStart(2, '0')}`)
  })
})

describe('serviços do cliente na app', () => {
  it('leva os nomes dos serviços em que está inscrito, sem repetidos nem desconhecidos', () => {
    const d = montarDadosConta({
      contaId: 'k1',
      nome: 'Ana',
      eventos: [],
      presencas: [],
      inscricoes: [],
      avaliacoes: [],
      aulasNaApp: new Set(),
      servicos: new Map([
        [2, { nome: 'Treino Acompanhado' }],
        [3, { nome: 'Pilates' }],
      ]),
      nomes: new Map(),
      servicosDoCliente: [3, 2, 3, 99],
    })
    expect(d.servicos).toEqual(['Pilates', 'Treino Acompanhado'])
  })

  it('sem inscrições vai uma lista vazia (nenhuma aula se pode reservar)', () => {
    const d = montarDadosConta({ contaId: 'k1', nome: 'Ana', eventos: [], presencas: [], inscricoes: [], avaliacoes: [], aulasNaApp: new Set(), servicos: new Map(), nomes: new Map() })
    expect(d.servicos).toEqual([])
  })
})
