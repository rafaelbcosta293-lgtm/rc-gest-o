// Teste de ponta a ponta da Edge Function JÁ EMPACOTADA (edge-bundle/index.js),
// contra duas bases falsas em memória que falam o subconjunto do PostgREST
// usado pela sincronização: a da gestão (tabelas + RPCs) e a da app
// (só as funções sync_*). Corre com:
//   deno test -A prototipo/testes/edge_e2e.test.ts
// Não toca em nenhuma base real.
import { assert, assertEquals } from 'jsr:@std/assert@1'

type Linha = Record<string, unknown>
const T: Record<string, Linha[]> = {}
const uuid = () => crypto.randomUUID()
let marcaSeq = 0

// ---------------------------------------------------------------- PostgREST falso
const RELACOES: Record<string, Record<string, { fk: string; tipo: 'um' | 'muitos' }>> = {
  aulas: { aulas_inscricoes: { fk: 'aula_id', tipo: 'muitos' } },
  aulas_inscricoes: { aulas: { fk: 'aula_id', tipo: 'um' } },
  sessoes: { sessao_exercicios: { fk: 'sessao_id', tipo: 'muitos' } },
  planos: { servicos: { fk: 'servico_id', tipo: 'um' } },
}

function partirTopo(s: string): string[] {
  const r: string[] = []
  let nivel = 0, atual = ''
  for (const ch of s) {
    if (ch === '(') nivel++
    if (ch === ')') nivel--
    if (ch === ',' && nivel === 0) { r.push(atual.trim()); atual = '' } else atual += ch
  }
  if (atual.trim()) r.push(atual.trim())
  return r
}

function valor(v: string): unknown {
  if (v === 'null') return null
  if (v === 'true') return true
  if (v === 'false') return false
  return v.replace(/^"(.*)"$/, '$1')
}

function passa(l: Linha, col: string, filtro: string): boolean {
  const [op, ...resto] = filtro.split('.')
  const bruto = resto.join('.')
  const x = l[col] as unknown
  const cmp = (a: unknown, b: unknown) => String(a ?? '').localeCompare(String(b ?? ''))
  switch (op) {
    case 'eq': return String(x) === String(valor(bruto))
    case 'neq': return String(x) !== String(valor(bruto))
    case 'is': return x === valor(bruto)
    case 'in': return bruto.replace(/^\(|\)$/g, '').split(',').map((v) => String(valor(v))).includes(String(x))
    case 'gte': return cmp(x, bruto) >= 0
    case 'lte': return typeof x === 'number' ? x <= Number(bruto) : cmp(x, bruto) <= 0
    case 'gt': return cmp(x, bruto) > 0
    case 'lt': return cmp(x, bruto) < 0
    default: throw new Error(`filtro ${op}`)
  }
}

function embutir(tabela: string, l: Linha, sel: string): Linha | null {
  const r: Linha = {}
  for (const item of partirTopo(sel)) {
    const m = item.match(/^(?:(\w+):)?(\w+)(!inner)?\((.*)\)$/)
    if (!m) {
      if (item === '*') Object.assign(r, l)
      else r[item] = l[item]
      continue
    }
    const [, alias, outra, , sub] = m
    const rel = RELACOES[tabela]?.[outra]
    if (!rel) throw new Error(`relação ${tabela}→${outra}`)
    if (rel.tipo === 'muitos') r[alias ?? outra] = (T[outra] ?? []).filter((o) => o[rel.fk] === l.id).map((o) => embutir(outra, o, sub))
    else {
      const o = (T[outra] ?? []).find((o) => o.id === l[rel.fk])
      r[alias ?? outra] = o ? embutir(outra, o, sub) : null
    }
  }
  return r
}

function consultar(tabela: string, p: URLSearchParams): Linha[] {
  let linhas = [...(T[tabela] ?? [])]
  const sel = p.get('select') ?? '*'
  // filtros em colunas da própria tabela; "alias.col" filtra pelo embutido (!inner)
  for (const [k, v] of p) {
    if (['select', 'order', 'limit', 'on_conflict', 'columns'].includes(k)) continue
    if (k.includes('.')) continue
    linhas = linhas.filter((l) => passa(l, k, v))
  }
  let saida = linhas.map((l) => embutir(tabela, l, sel)!)
  for (const [k, v] of p) {
    if (!k.includes('.')) continue
    const [alias, col] = k.split('.')
    saida = saida.filter((l) => l[alias] && passa(l[alias] as Linha, col, v))
  }
  const ordem = p.get('order')
  if (ordem) {
    const [col, dir] = ordem.split('.')
    saida.sort((a, b) => String(a[col]).localeCompare(String(b[col]), undefined, { numeric: true }) * (dir === 'desc' ? -1 : 1))
  }
  const limite = p.get('limit')
  return limite ? saida.slice(0, Number(limite)) : saida
}

function filtrar(tabela: string, p: URLSearchParams): Linha[] {
  return (T[tabela] ?? []).filter((l) => [...p].every(([k, v]) => ['select', 'columns', 'on_conflict'].includes(k) || passa(l, k, v)))
}

type Rpc = (corpo: Record<string, unknown>) => unknown
function servidor(porta: number, rpcs: Record<string, Rpc>, chamadas: { fn: string; corpo: Record<string, unknown> }[]) {
  return Deno.serve({ port: porta, onListen() {} }, async (req) => {
    const url = new URL(req.url)
    const [, , , nome, fn] = url.pathname.split('/') // /rest/v1/<tabela> | /rest/v1/rpc/<fn>
    const corpo = req.body ? JSON.parse((await req.text()) || 'null') : null
    const objeto = (req.headers.get('accept') ?? '').includes('vnd.pgrst.object')
    const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { 'content-type': 'application/json' } })
    if (nome === 'rpc') {
      chamadas.push({ fn, corpo })
      const h = rpcs[fn]
      if (!h) return json({ message: `sem rpc ${fn}`, code: 'PGRST202' }, 404)
      try {
        return json(h(corpo ?? {}) ?? null)
      } catch (e) {
        return json({ message: (e as Error).message, code: 'P0001' }, 400)
      }
    }
    const tabela = nome
    T[tabela] ??= []
    if (req.method === 'GET') {
      const r = consultar(tabela, url.searchParams)
      if (objeto) return r.length ? json(r[0]) : json({ message: 'nenhuma', code: 'PGRST116' }, 406)
      return json(r)
    }
    if (req.method === 'PATCH') {
      const alvo = filtrar(tabela, url.searchParams)
      for (const l of alvo) Object.assign(l, corpo)
      return json(alvo)
    }
    if (req.method === 'DELETE') {
      const alvo = new Set(filtrar(tabela, url.searchParams))
      T[tabela] = T[tabela].filter((l) => !alvo.has(l))
      return json([...alvo])
    }
    if (req.method === 'POST') {
      const novas = (Array.isArray(corpo) ? corpo : [corpo]) as Linha[]
      for (const n of novas) {
        const ja = T[tabela].find((l) => n.id !== undefined && l.id === n.id)
        if (ja) Object.assign(ja, n)
        else T[tabela].push({ id: n.id ?? uuid(), ...n })
      }
      return json(novas)
    }
    return json({ message: 'método' }, 405)
  })
}

// ---------------------------------------------------------------- dados
const A = '00000000-0000-0000-0000-00000000000a'
const C = '00000000-0000-0000-0000-00000000000c'
const CONTA_A = '10000000-0000-0000-0000-00000000000a'
const CONTA_C = '10000000-0000-0000-0000-00000000000c'
const AULA = '20000000-0000-0000-0000-000000000001'
const amanha = new Date(Date.now() + 86400_000).toISOString().slice(0, 10)

function repor() {
  for (const k of Object.keys(T)) delete T[k]
  Object.assign(T, {
    app_clientes_contas_a_remover: [],
    app_clientes_contas: [
      { id: 'x1', cliente_id: A, conta_id: CONTA_A, numero: 'L1', estudio_id: 1, ativa: true, hash_dados: null, sincronizado_em: new Date().toISOString(), ativada_em: null, ultimo_acesso: null },
      { id: 'x2', cliente_id: C, conta_id: CONTA_C, numero: 'L2', estudio_id: 1, ativa: true, hash_dados: null, sincronizado_em: new Date().toISOString(), ativada_em: null, ultimo_acesso: null },
    ],
    estudios: [{ id: 1, slug: 'lumiar', nome: 'Lumiar' }],
    servicos: [{ id: 1, chave: 'pilates', nome: 'Pilates', reserva_abre_horas: null, ativo: true, ordem: 1 }],
    perfis: [{ id: 'p1', nome: 'Rui Costa' }],
    app_clientes_pedidos: [],
    aulas: [{ id: AULA, estudio_id: 1, servico_id: 1, data: amanha, hora_inicio: '18:00:00', duracao_min: 50, instrutor_id: 'p1', lotacao: 8, estado: 'Aberta' }],
    aulas_inscricoes: [],
    aulas_virtuais: [],
    clientes_servicos: [{ id: 'cs1', cliente_id: A, servico_id: 1, estado: 'Ativo' }],
    nutricao_disponibilidade: [],
    nutricao_consultas: [],
    planos: [],
    clientes: [{ id: A, nome: 'Ana Silva', nome_preferido: null }, { id: C, nome: 'Carla Sousa', nome_preferido: null }],
    agenda_eventos: [{ id: uuid(), cliente_id: A, tipo: 'Treino', data: amanha, hora_inicio: '10:00:00', duracao_min: 60, estado: 'Agendado', pt_id: 'p1', servico_id: 1 }],
    presencas: [], avaliacoes: [], sessoes: [], sessao_exercicios: [], app_clientes_avisos: [], aulas_lista_espera: [],
    config: [],
    app_clientes_marcas: [],
    app_clientes_sync: [{ id: 1, em_curso_ate: null }],
  })
  pendentesApp.length = 0
  chamadasG.length = 0
  chamadasApp.length = 0
  aoCopiar = null
}
const marcar = (cliente: string | null) => T.app_clientes_marcas.push({ id: ++marcaSeq, cliente_id: cliente })

// ---------------------------------------------------------------- RPCs
const chamadasG: { fn: string; corpo: Record<string, unknown> }[] = []
const chamadasApp: { fn: string; corpo: Record<string, unknown> }[] = []
const pendentesApp: Linha[] = []
let aoCopiar: (() => void) | null = null

const rpcsGestao: Record<string, Rpc> = {
  app_clientes_reclamar_sync: ({ p_segundos }) => {
    const s = T.app_clientes_sync[0]
    if (s.em_curso_ate && Date.parse(s.em_curso_ate as string) > Date.now()) return false
    s.em_curso_ate = new Date(Date.now() + Number(p_segundos) * 1000).toISOString()
    return true
  },
  app_clientes_limpar_marcas: ({ p_ate, p_clientes, p_global }) => {
    const ativos = new Set(T.app_clientes_contas.filter((c) => c.ativa).map((c) => c.cliente_id))
    const antes = T.app_clientes_marcas.length
    T.app_clientes_marcas = T.app_clientes_marcas.filter((m) => !(
      (m.id as number) <= Number(p_ate) &&
      ((p_clientes as string[]).includes(m.cliente_id as string) || (p_global && m.cliente_id === null) || (m.cliente_id !== null && !ativos.has(m.cliente_id))))
    )
    return antes - T.app_clientes_marcas.length
  },
  inscrever_em_aula_app: ({ p_aula, p_cliente }) => {
    T.aulas_inscricoes.push({ id: uuid(), aula_id: p_aula, cliente_id: p_cliente, estado: 'Inscrito' })
    return uuid()
  },
  cancelar_inscricao_app: () => { throw new Error('Já não é possível cancelar pela app (faltam menos de 2 horas).') },
}
const exigeToken = (f: Rpc): Rpc => (c) => {
  if (c.p_token !== 'token-de-teste') throw new Error('Não autorizado.')
  return f(c)
}
const rpcsApp: Record<string, Rpc> = Object.fromEntries(Object.entries({
  sync_desativar_conta: () => null,
  sync_pedidos_pendentes: () => pendentesApp.filter((p) => p.estado === 'pendente'),
  sync_responder_pedidos: ({ p_respostas }) => {
    for (const r of p_respostas as Linha[]) { const p = pendentesApp.find((x) => x.id === r.id); if (p) Object.assign(p, { estado: r.estado, resposta: r.resposta }) }
    return (p_respostas as Linha[]).length
  },
  sync_registos_pendentes: () => [],
  sync_convites_pendentes: () => [],
  sync_substituir_aulas: ({ p_aulas }) => (p_aulas as Linha[]).length,
  sync_substituir_aulas_virtuais: () => 0,
  sync_guardar_info: () => null,
  sync_substituir_dados: ({ p_dados }) => { aoCopiar?.(); aoCopiar = null; return (p_dados as Linha[]).length },
  sync_contas: () => [],
}).map(([k, f]) => [k, exigeToken(f)]))

// ---------------------------------------------------------------- arranque
const servG = servidor(54321, rpcsGestao, chamadasG)
const servApp = servidor(54322, rpcsApp, chamadasApp)
Deno.env.set('SUPABASE_URL', 'http://127.0.0.1:54321')
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'chave-servico-falsa')
Deno.env.set('APP_CLIENTES_SUPABASE_URL', 'http://127.0.0.1:54322')
Deno.env.set('APP_CLIENTES_SUPABASE_KEY', 'chave-publica-falsa')
Deno.env.set('APP_CLIENTES_SYNC_TOKEN', 'token-de-teste')
Deno.env.set('APP_CLIENTES_CRON_SECRET', 'segredo-gestao')
Deno.env.set('APP_CLIENTES_AVISO_SECRET', 'segredo-app')
const caminho = new URL('../edge-bundle/index.js', import.meta.url).href
const { tratar } = await import(caminho)

const chamar = (modo: string, segredo: string | null) =>
  tratar(new Request(`http://local/functions/v1/app-clientes-sync?modo=${modo}`, {
    method: 'POST',
    headers: segredo ? { authorization: `Bearer ${segredo}` } : {},
    body: '{}',
  })) as Promise<Response>
const copiadas = () => chamadasApp.filter((c) => c.fn === 'sync_substituir_dados').flatMap((c) => (c.corpo.p_dados as Linha[]).map((d) => d.conta_id))

const opcoes = { sanitizeOps: false, sanitizeResources: false }

Deno.test('autorização: sem segredo 401; modo desconhecido 400; campainha da app só faz "pedidos"', opcoes, async () => {
  repor()
  assertEquals((await chamar('mudou', null)).status, 401)
  assertEquals((await chamar('mudou', 'errado')).status, 401)
  assertEquals((await chamar('outro', 'segredo-gestao')).status, 400)
  const r = await chamar('volta', 'segredo-app') // pede "volta" mas só pode tratar pedidos
  assertEquals(r.status, 204)
  assertEquals(await r.text(), '')
  assert(!chamadasApp.some((c) => c.fn === 'sync_contas'), 'a campainha não pode correr a volta completa')
})

Deno.test('mudou sem marcas nem respostas: não copia nada (chamada barata)', opcoes, async () => {
  repor()
  const r = await (await chamar('mudou', 'segredo-gestao')).json()
  assertEquals(r.ok, true)
  assertEquals(copiadas(), [])
  assert(!chamadasApp.some((c) => c.fn === 'sync_substituir_aulas'))
  assertEquals(T.app_clientes_sync[0].em_curso_ate, null, 'trinco libertado')
})

Deno.test('mudou com a conta A marcada: copia só A e apaga a marca', opcoes, async () => {
  repor()
  marcar(A)
  const r = await (await chamar('mudou', 'segredo-gestao')).json()
  assertEquals(r.ok, true, JSON.stringify(r))
  assertEquals(copiadas(), [CONTA_A])
  const dados = chamadasApp.find((c) => c.fn === 'sync_substituir_dados')!.corpo.p_dados as Linha[]
  assertEquals((dados[0].treinos as Linha[]).length, 1)
  assertEquals(dados[0].nome, 'Ana')
  assertEquals(T.app_clientes_marcas.length, 0)
  assert(T.app_clientes_contas.find((c) => c.cliente_id === A)!.hash_dados, 'hash guardado')
})

Deno.test('o que muda durante a volta é apanhado na ronda seguinte (nada se perde)', opcoes, async () => {
  repor()
  marcar(A)
  aoCopiar = () => marcar(C) // a equipa grava algo da Carla enquanto a volta copia a Ana
  const r = await (await chamar('mudou', 'segredo-gestao')).json()
  assertEquals(r.rondas, 2, JSON.stringify(r))
  assertEquals(copiadas(), [CONTA_A, CONTA_C])
  assertEquals(T.app_clientes_marcas.length, 0)
})

Deno.test('marca geral (aulas): copia as aulas e limpa a marca sem copiar contas', opcoes, async () => {
  repor()
  marcar(null)
  const r = await (await chamar('mudou', 'segredo-gestao')).json()
  assertEquals(r.ok, true, JSON.stringify(r))
  const aulas = chamadasApp.find((c) => c.fn === 'sync_substituir_aulas')!.corpo.p_aulas as Linha[]
  assertEquals(aulas.length, 1)
  assertEquals(aulas[0].instrutor, 'Rui')
  assertEquals(copiadas(), [])
  assertEquals(T.app_clientes_marcas.length, 0)
})

Deno.test('pedido de inscrição pela campainha: valida na gestão, copia a conta e responde', opcoes, async () => {
  repor()
  pendentesApp.push({ id: uuid(), conta_id: CONTA_A, tipo: 'inscrever_aula', alvo: AULA, nota: null, criado_em: new Date().toISOString(), estado: 'pendente' })
  const r = await chamar('pedidos', 'segredo-app')
  assertEquals(r.status, 204)
  assertEquals(T.aulas_inscricoes.length, 1)
  assertEquals(pendentesApp[0].estado, 'aceite')
  assertEquals(pendentesApp[0].resposta, 'Inscrição confirmada.')
  assertEquals(copiadas(), [CONTA_A])
  // A resposta só segue depois da cópia (o cliente vê logo a aula reservada).
  const ordem = chamadasApp.map((c) => c.fn)
  assert(ordem.indexOf('sync_substituir_dados') < ordem.indexOf('sync_responder_pedidos'), ordem.join(','))
  assertEquals(T.app_clientes_pedidos[0].estado, 'aceite')
})

Deno.test('pedido recusado por regra da gestão: a mensagem chega ao cliente', opcoes, async () => {
  repor()
  pendentesApp.push({ id: uuid(), conta_id: CONTA_A, tipo: 'cancelar_aula', alvo: AULA, nota: null, criado_em: new Date().toISOString(), estado: 'pendente' })
  await chamar('pedidos', 'segredo-app')
  assertEquals(pendentesApp[0].estado, 'recusado')
  assertEquals(pendentesApp[0].resposta, 'Já não é possível cancelar pela app (faltam menos de 2 horas).')
})

Deno.test('com outra volta a meio: "mudou" desiste logo (a outra vê as marcas ao acabar)', opcoes, async () => {
  repor()
  marcar(A)
  T.app_clientes_sync[0].em_curso_ate = new Date(Date.now() + 30_000).toISOString()
  const t0 = Date.now()
  const r = await (await chamar('mudou', 'segredo-gestao')).json()
  assertEquals(r.emCurso, true)
  assert(Date.now() - t0 < 2000)
  assertEquals(T.app_clientes_marcas.length, 1, 'a marca fica')
})

Deno.test('volta de segurança: estado das contas e cópia periódica das contas antigas', opcoes, async () => {
  repor()
  T.app_clientes_contas[1].sincronizado_em = new Date(Date.now() - 3600_000).toISOString() // Carla há 1 hora
  const r = await (await chamar('volta', 'segredo-gestao')).json()
  assertEquals(r.ok, true, JSON.stringify(r))
  assert(chamadasApp.some((c) => c.fn === 'sync_contas'))
  assertEquals(copiadas(), [CONTA_C])
})

Deno.test('marca de cliente que perdeu a conta: sai sem ficar às voltas', opcoes, async () => {
  repor()
  marcar('00000000-0000-0000-0000-0000000000ff')
  const r = await (await chamar('mudou', 'segredo-gestao')).json()
  assertEquals(r.rondas, 1, JSON.stringify(r))
  assertEquals(T.app_clientes_marcas.length, 0)
  assertEquals(copiadas(), [])
})

Deno.test('fim', opcoes, async () => {
  await servG.shutdown()
  await servApp.shutdown()
})
