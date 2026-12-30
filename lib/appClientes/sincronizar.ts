import type { SupabaseClient } from '@supabase/supabase-js'
import { montarLimites, montarPerfil, type PagamentoMensalidade } from './limites'
import { primeiroNomeExibicao } from '@/lib/data/clientes'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { CHAVE_SERVICO_VIRTUAIS, montarAulasVirtuaisApp, type AulaVirtual } from '@/lib/data/aulasVirtuais'
import { ligarAppClientes } from './ligacao'
import { somarDiasIso } from './tempo'
import {
  impressao,
  montarAulas,
  montarServicosInfo,
  montarDadosConta,
  type AulaGestao,
  type AvaliacaoGestao,
  type DadosConta,
  type EventoGestao,
  type InscricaoGestao,
  type PlanoGestao,
  type PresencaGestao,
} from './copia'
import { enviarSmsDosAvisos, montarAvisosApp, posicoesNaEspera, type AvisoGestao, type EntradaEspera } from './avisos'
import { juntarALeadAberta, leadDoInteresse, receberConvites, receberRegistos } from './recebidos'
import { criarLeadAutomatica } from '@/lib/data/leads'
import {
  DURACAO_PRIMEIRA,
  DURACAO_SEGUINTE,
  fimDoMesSeguinte,
  lerPedidoMarcacao,
  montarNutricaoInfo,
  precoDaConsulta,
  respostaMarcada,
  type Disponibilidade,
} from '@/lib/data/nutricao'
import {
  RESPOSTAS_NUTRICAO,
  avaliarConfirmarConsulta,
  avaliarDesmarcarConsulta,
  montarConsultasApp,
  type ConsultaGestaoApp,
} from './nutricao'
import {
  RESPOSTAS,
  naListaDeEspera,
  avaliarDesmarcacao,
  erroDeRegra,
  fecharDesmarcacao,
  lerPedidoVoucher,
  respostaCheckinApp,
  type EventoParaDesmarcar,
  type PedidoApp,
  type RespostaPedido,
} from './pedidos'

// Sincronização gestão ⇄ app do cliente. Corre SÓ no servidor da
// gestão (rota /api/cron/app-clientes, chamada pelo pg_cron). Recebe o
// cliente "admin" da gestão e liga-se à base da app com o token de sync.

const MINUTOS_ENTRE_COPIAS = 5
const CONTAS_POR_VOLTA = 60
const DIAS_AULAS_ANTES = 7
// Um mês para a frente: as reservas podem abrir até 1 mês antes (744 horas).
const DIAS_AULAS_DEPOIS = 31
const DIAS_TREINOS_ANTES = 60
const DIAS_TREINOS_DEPOIS = 90
const DIAS_PRESENCAS = 365
const DIAS_CONSULTAS_ANTES = 30

type Conta = {
  cliente_id: string
  conta_id: string
  numero: string
  estudio_id: number
  ativa: boolean
  hash_dados: string | null
  sincronizado_em: string | null
  ativada_em?: string | null
  ultimo_acesso?: string | null
}

export type RelatorioSync = {
  pedidos: number
  registos: number
  convites: number
  sms: number
  aulas: number
  aulasVirtuais: number
  contasCopiadas: number
  contasVistas: number
  removidas: number
  erros: string[]
}

const chunks = <T,>(xs: T[], n: number): T[][] => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n))

// `soPedidos`: volta rápida, chamada quando a app avisa que entrou um
// pedido — responde aos pedidos e copia só os dados das contas que eles
// tocam (mais as aulas, por causa das vagas). O resto fica para a volta
// de minuto a minuto.
export async function sincronizarAppClientes(
  admin: SupabaseClient,
  agora = new Date(),
  opcoes: { soPedidos?: boolean } = {}
): Promise<RelatorioSync> {
  const soPedidos = opcoes.soPedidos === true
  const { app, token } = ligarAppClientes()
  const rel: RelatorioSync = { pedidos: 0, registos: 0, convites: 0, sms: 0, aulas: 0, aulasVirtuais: 0, contasCopiadas: 0, contasVistas: 0, removidas: 0, erros: [] }
  const hoje = hojeEmLisboa(agora)

  // 1) Contas de clientes apagados na gestão → desligar na app.
  const { data: aRemover } = await admin.from('app_clientes_contas_a_remover').select('conta_id')
  for (const r of aRemover ?? []) {
    const { error } = await app.rpc('sync_desativar_conta', { p_token: token, p_conta: r.conta_id })
    if (error) rel.erros.push(`desativar: ${error.message}`)
    else {
      await admin.from('app_clientes_contas_a_remover').delete().eq('conta_id', r.conta_id)
      rel.removidas++
    }
  }

  const { data: contasData, error: erroContas } = await admin
    .from('app_clientes_contas')
    .select('cliente_id, conta_id, numero, estudio_id, ativa, hash_dados, sincronizado_em, ativada_em, ultimo_acesso')
  if (erroContas) throw new Error(erroContas.message)
  const contas = (contasData ?? []) as Conta[]
  const ativas = contas.filter((c) => c.ativa)
  if (ativas.length === 0) return rel
  const porConta = new Map(ativas.map((c) => [c.conta_id, c]))

  const [{ data: estudiosData }, { data: servicosData }, { data: perfisData }] = await Promise.all([
    admin.from('estudios').select('id, slug, nome'),
    admin.from('servicos').select('id, chave, nome, reserva_abre_horas, ativo, ordem').order('ordem'),
    admin.from('perfis').select('id, nome'),
  ])
  const slugs = new Map((estudiosData ?? []).map((e) => [e.id as number, e.slug as string]))
  const estudiosInfo = new Map((estudiosData ?? []).map((e) => [e.id as number, { slug: e.slug as string, nome: (e.nome as string) ?? (e.slug as string) }]))
  const nomesEstudios = new Map([...estudiosInfo].map(([id, e]) => [id, e.nome]))
  const servicos = new Map(
    (servicosData ?? []).map((s) => [s.id as number, { nome: s.nome as string, reserva_abre_horas: (s.reserva_abre_horas as number | null) ?? null }])
  )
  const nomes = new Map((perfisData ?? []).map((p) => [p.id as string, (p.nome as string) ?? '']))

  const afetados = new Set<string>()
  const respostas: RespostaPedido[] = []

  // 2) Pedidos de desmarcação já decididos (pela equipa ou sozinhos) e
  //    respostas que ainda não chegaram à app.
  const { data: emCurso } = await admin
    .from('app_clientes_pedidos')
    .select('id, cliente_id, tipo, alvo, estado, resposta')
    .eq('respondido_app', false)
  const jaRegistados = new Set((emCurso ?? []).map((p) => p.id as string))
  if (emCurso && emCurso.length > 0) {
    // Os pedidos de voucher esperam pela equipa (venda ou recusa na gestão).
    const abertos = emCurso.filter((p) => p.estado === 'em_analise' && p.tipo === 'desmarcar_treino')
    const eventos = abertos.length
      ? ((await admin.from('agenda_eventos').select('id, cliente_id, tipo, estado, data, hora_inicio').in('id', abertos.map((p) => p.alvo))).data ?? [])
      : []
    const evPorId = new Map((eventos as EventoParaDesmarcar[]).map((e) => [e.id, e]))
    const contaDoCliente = new Map(ativas.map((c) => [c.cliente_id, c.conta_id]))
    for (const p of emCurso) {
      let estado = p.estado as RespostaPedido['estado']
      let resposta = (p.resposta as string | null) ?? ''
      if (estado === 'em_analise') {
        if (p.tipo !== 'desmarcar_treino') continue
        const fecho = fecharDesmarcacao(evPorId.get(p.alvo as string) ?? null, agora)
        if (!fecho) continue
        estado = fecho
        resposta = fecho === 'aceite' ? RESPOSTAS.desmarcado : RESPOSTAS.foraDeTempo
        await admin.from('app_clientes_pedidos').update({ estado, resposta, tratado_em: agora.toISOString() }).eq('id', p.id).eq('estado', 'em_analise')
      }
      respostas.push({ id: p.id as string, estado, resposta })
      const conta = contaDoCliente.get(p.cliente_id as string)
      if (conta) afetados.add(conta)
    }
  }

  // 3) Pedidos novos. Um pedido já registado aqui (a resposta não chegou
  //    à app da última vez) não volta a ser aplicado.
  const { data: pedidosData, error: erroPedidos } = await app.rpc('sync_pedidos_pendentes', { p_token: token })
  if (erroPedidos) rel.erros.push(`pedidos: ${erroPedidos.message}`)
  const novos = ((pedidosData ?? []) as PedidoApp[]).filter((p) => !jaRegistados.has(p.id))
  const registados = new Map<string, RespostaPedido>()
  if (novos.length) {
    const { data } = await admin.from('app_clientes_pedidos').select('id, estado, resposta').in('id', novos.map((p) => p.id))
    for (const r of data ?? []) registados.set(r.id as string, { id: r.id as string, estado: r.estado as RespostaPedido['estado'], resposta: (r.resposta as string) ?? '' })
  }
  for (const p of novos) {
    const conta = porConta.get(p.conta_id)
    if (!conta) {
      respostas.push({ id: p.id, estado: 'recusado', resposta: RESPOSTAS.semConta })
      continue
    }
    const anterior = registados.get(p.id)
    if (anterior) {
      respostas.push(anterior) // já decidido antes: só reenviar a resposta
      continue
    }
    const r = await tratarPedido(admin, p, conta, agora, hoje, estudiosInfo)
    if (!r) continue // erro passageiro: tenta na próxima volta
    const { error } = await admin.from('app_clientes_pedidos').upsert({
      id: p.id,
      cliente_id: conta.cliente_id,
      estudio_id: conta.estudio_id,
      tipo: r.guardarComo?.tipo ?? p.tipo,
      alvo: r.guardarComo?.alvo ?? p.alvo,
      nota: p.nota,
      criado_em: p.criado_em,
      estado: r.estado,
      resposta: r.resposta,
      tratado_em: r.estado === 'em_analise' ? null : agora.toISOString(),
      respondido_app: false,
    })
    if (error) {
      rel.erros.push(`registo do pedido: ${error.message}`)
      continue
    }
    respostas.push({ id: r.id, estado: r.estado, resposta: r.resposta })
    afetados.add(conta.conta_id)
  }

  // 3b) Notas do plano e convites feitos na app.
  {
    const ligadas = new Map(ativas.map((c) => [c.conta_id, { cliente_id: c.cliente_id, estudio_id: c.estudio_id }]))
    const [reg, conv] = await Promise.all([receberRegistos(admin, app, token, ligadas), receberConvites(admin, app, token, ligadas)])
    rel.registos = reg.n
    rel.convites = conv.n
    for (const e of [reg.erro, conv.erro]) if (e) rel.erros.push(e)
  }

  if (soPedidos && respostas.length === 0) return rel

  // As respostas só seguem para a app DEPOIS de os dados das contas
  // tocadas lá estarem (passos 4 e 5): assim, quando o cliente vê
  // "Inscrição confirmada", a aula já aparece como reservada. Se a cópia
  // falhar, a resposta segue na mesma — a decisão já está tomada.
  let respondido = false
  const responder = async () => {
    if (respondido || respostas.length === 0) return
    respondido = true
    const { error } = await app.rpc('sync_responder_pedidos', { p_token: token, p_respostas: respostas })
    if (error) rel.erros.push(`responder: ${error.message}`)
    else {
      rel.pedidos = respostas.length
      const finais = respostas.filter((r) => r.estado !== 'em_analise').map((r) => r.id)
      if (finais.length) await admin.from('app_clientes_pedidos').update({ respondido_app: true }).in('id', finais)
    }
  }

  try {
  // 4) Aulas de grupo dos estúdios com contas (vagas sempre frescas).
  const estudiosComContas = [...new Set(ativas.map((c) => c.estudio_id))]
  const desde = somarDiasIso(hoje, -DIAS_AULAS_ANTES)
  const { data: aulasData, error: erroAulas } = await admin
    .from('aulas')
    .select('id, estudio_id, servico_id, data, hora_inicio, duracao_min, instrutor_id, lotacao, estado, aulas_inscricoes(estado)')
    .in('estudio_id', estudiosComContas)
    .gte('data', desde)
    .lte('data', somarDiasIso(hoje, DIAS_AULAS_DEPOIS))
    .order('data')
    .limit(1000)
  if (erroAulas) throw new Error(erroAulas.message)
  const ocupadas = new Map<string, number>()
  for (const a of aulasData ?? []) {
    const insc = (a.aulas_inscricoes as { estado: string }[] | null) ?? []
    ocupadas.set(a.id as string, insc.filter((i) => i.estado !== 'Cancelada').length)
  }
  const aulasApp = montarAulas((aulasData ?? []) as unknown as AulaGestao[], ocupadas, servicos, nomes, slugs)
  const aulasNaApp = new Set(aulasApp.map((a) => a.id))
  {
    const { data, error } = await app.rpc('sync_substituir_aulas', {
      p_token: token,
      p_estudios: estudiosComContas.map((id) => slugs.get(id)).filter(Boolean),
      p_desde: desde,
      p_aulas: aulasApp,
    })
    if (error) rel.erros.push(`aulas: ${error.message}`)
    else rel.aulas = (data as number) ?? 0
  }

  // 4b) Aulas virtuais: os vídeos publicados e as contas com acesso (as
  //     de clientes com o serviço "Aulas Virtuais" em dia). Vai sempre
  //     tudo — a app só escreve o que mudou.
  if (!soPedidos) {
    const { data: servicoVirtuais } = await admin.from('servicos').select('id').eq('chave', CHAVE_SERVICO_VIRTUAIS).maybeSingle()
    const [{ data: videos, error: erroVideos }, { data: comServico, error: erroServico }] = await Promise.all([
      admin.from('aulas_virtuais').select('*').eq('publicada', true),
      servicoVirtuais
        ? admin.from('clientes_servicos').select('cliente_id').eq('servico_id', servicoVirtuais.id).eq('estado', 'Ativo')
        : Promise.resolve({ data: [] as { cliente_id: string }[], error: null }),
    ])
    if (erroVideos || erroServico) rel.erros.push(`aulas virtuais: ${(erroVideos ?? erroServico)!.message}`)
    else {
      const emDia = new Set((comServico ?? []).map((c) => c.cliente_id as string))
      const { data, error } = await app.rpc('sync_substituir_aulas_virtuais', {
        p_token: token,
        p_aulas: montarAulasVirtuaisApp((videos ?? []) as AulaVirtual[]),
        p_contas: ativas.filter((c) => emDia.has(c.cliente_id)).map((c) => c.conta_id),
      })
      if (error) rel.erros.push(`aulas virtuais: ${error.message}`)
      else rel.aulasVirtuais = (data as number) ?? 0
    }
  }

  // 4c) Serviços do estúdio ("Outros serviços" e página do convite), e
  //     SMS dos avisos que ficaram sem resposta.
  if (!soPedidos) {
    const { error } = await app.rpc('sync_guardar_info', {
      p_token: token,
      p_chave: 'servicos',
      p_valor: JSON.stringify(montarServicosInfo((servicosData ?? []) as { chave: string; nome: string; ativo: boolean }[])),
    })
    if (error) rel.erros.push(`serviços: ${error.message}`)
    try {
      rel.sms = await enviarSmsDosAvisos(admin, agora)
    } catch (e) {
      rel.erros.push(`sms dos avisos: ${e instanceof Error ? e.message : String(e)}`)
    }
  }

  // 4d) Nutrição: preço e horários livres de amanhã até ao fim do mês
  //     seguinte (também na volta rápida: uma marcação ocupa logo o horário).
  {
    const ate = fimDoMesSeguinte(hoje)
    const [dispR, consR, planosR] = await Promise.all([
      admin.from('nutricao_disponibilidade').select('id, estudio_id, data, hora_inicio, hora_fim').gt('data', hoje).lte('data', ate).limit(3000),
      admin.from('nutricao_consultas').select('data, hora_inicio, duracao_min, estado').eq('estado', 'Marcada').gt('data', hoje).lte('data', ate).limit(3000),
      admin.from('planos').select('valor, ativo, servico:servicos!inner(chave)').eq('servico.chave', 'nutricao').is('taxa', null),
    ])
    const erro = dispR.error ?? consR.error ?? planosR.error
    if (erro) rel.erros.push(`nutrição: ${erro.message}`)
    else {
      const info = montarNutricaoInfo(
        (dispR.data ?? []) as Disponibilidade[],
        (consR.data ?? []) as { data: string; hora_inicio: string; duracao_min: number; estado: string }[],
        estudiosInfo,
        hoje,
        precoDaConsulta((planosR.data ?? []) as { valor: number | string; ativo: boolean }[])
      )
      const { error } = await app.rpc('sync_guardar_info', { p_token: token, p_chave: 'nutricao', p_valor: JSON.stringify(info) })
      if (error) rel.erros.push(`nutrição: ${error.message}`)
    }
  }

  // 5) Cópia dos dados de cada conta (as afetadas já, as outras de 5 em 5 min).
  const limite = agora.getTime() - MINUTOS_ENTRE_COPIAS * 60_000
  const devidas = ativas
    .filter((c) => afetados.has(c.conta_id) || (!soPedidos && (!c.sincronizado_em || new Date(c.sincronizado_em).getTime() < limite)))
    .sort((a, b) => Number(afetados.has(b.conta_id)) - Number(afetados.has(a.conta_id)) || (a.sincronizado_em ?? '').localeCompare(b.sincronizado_em ?? ''))
    .slice(0, CONTAS_POR_VOLTA)
  if (devidas.length === 0) return rel

  const ids = devidas.map((c) => c.cliente_id)
  const [clientesR, eventosR, presencasR, inscricoesR, avaliacoesR, planosR, servicosR, avisosR, esperaR, consultasR, pagamentosR] = await Promise.all([
    admin.from('clientes').select('id, nome, nome_preferido, nascimento').in('id', ids),
    admin
      .from('agenda_eventos')
      .select('id, cliente_id, tipo, data, hora_inicio, duracao_min, estado, pt_id, servico_id')
      .in('cliente_id', ids)
      .in('tipo', ['Treino', 'Avaliação'])
      .gte('data', somarDiasIso(hoje, -DIAS_TREINOS_ANTES))
      .lte('data', somarDiasIso(hoje, DIAS_TREINOS_DEPOIS))
      .limit(10000),
    admin
      .from('presencas')
      .select('id, cliente_id, data, estado')
      .in('cliente_id', ids)
      .gte('data', somarDiasIso(hoje, -DIAS_PRESENCAS))
      .limit(20000),
    admin
      .from('aulas_inscricoes')
      .select('id, cliente_id, aula_id, estado, aula:aulas!inner(data, servico_id)')
      .in('cliente_id', ids)
      .gte('aula.data', somarDiasIso(hoje, -DIAS_PRESENCAS))
      .limit(20000),
    admin
      .from('avaliacoes')
      .select(
        'id, cliente_id, data, peso_kg, altura_cm, massa_gorda_pct, massa_gorda_kg, massa_magra_kg, massa_muscular_kg, gordura_visceral, hidratacao_pct, metabolismo_kcal, idade_metabolica, imc, proxima_reavaliacao'
      )
      .in('cliente_id', ids)
      .limit(5000),
    // Planos de treino que a equipa marcou como "na app do cliente".
    admin
      .from('sessoes')
      .select('id, cliente_id, data, foco, tipo_treino, pt_id, sessao_exercicios(ordem, bloco, exercicio_nome, series, reps, carga, descanso, nota)')
      .in('cliente_id', ids)
      .eq('na_app', true)
      .order('data', { ascending: false })
      .limit(2000),
    // Serviços em que cada cliente está inscrito (os inativos não contam).
    admin.from('clientes_servicos').select('cliente_id, servico_id, estado').in('cliente_id', ids).neq('estado', 'Inativo').limit(5000),
    // Avisos por responder (horário alterado, lugar na lista de espera).
    admin
      .from('app_clientes_avisos')
      .select('id, cliente_id, estudio_id, tipo, alvo_tipo, alvo_id, titulo, data_antes, hora_antes, data, hora, criado_em, atualizado_em')
      .in('cliente_id', ids)
      .is('respondido_em', null)
      .gte('data', hoje)
      .limit(2000),
    // Listas de espera em que estão (a posição conta com toda a lista).
    admin.from('aulas_lista_espera').select('aula_id, cliente_id').in('cliente_id', ids).eq('estado', 'em_espera').limit(2000),
    // Consultas de nutrição (a partir de 30 dias atrás).
    admin
      .from('nutricao_consultas')
      .select('id, cliente_id, estudio_id, data, hora_inicio, duracao_min, modo, primeira, estado, confirmacao, ajustada_em')
      .in('cliente_id', ids)
      .gte('data', somarDiasIso(hoje, -DIAS_CONSULTAS_ANTES))
      .limit(2000),
    // Mensalidades recentes: o plano (vezes por semana) para os limites de
    // reservas e as mensalidades em vigor para o perfil.
    admin
      .from('pagamentos')
      .select('cliente_id, servico_id, valido_ate, data_pagamento, plano:planos!inner(nome, servico_id, sessoes_por_semana)')
      .in('cliente_id', ids)
      .is('anulado_em', null)
      .eq('mensalidade', true)
      .gte('valido_ate', somarDiasIso(hoje, -60))
      .limit(5000),
  ])
  for (const r of [clientesR, eventosR, presencasR, inscricoesR, avaliacoesR, planosR, servicosR, avisosR, esperaR, consultasR, pagamentosR]) if (r.error) throw new Error(r.error.message)
  const aulasEmEspera = [...new Set((esperaR.data ?? []).map((e) => e.aula_id as string))].filter((id) => aulasNaApp.has(id))
  const listas = aulasEmEspera.length
    ? (await admin.from('aulas_lista_espera').select('aula_id, cliente_id, criado_em').in('aula_id', aulasEmEspera).eq('estado', 'em_espera').limit(5000)).data ?? []
    : []

  const agrupar = <T extends { cliente_id: string }>(xs: T[]) => {
    const m = new Map<string, T[]>()
    for (const x of xs) m.set(x.cliente_id, [...(m.get(x.cliente_id) ?? []), x])
    return m
  }
  const clientes = new Map((clientesR.data ?? []).map((c) => [c.id as string, c]))
  const eventos = agrupar((eventosR.data ?? []) as EventoGestao[])
  const presencas = agrupar((presencasR.data ?? []) as PresencaGestao[])
  const inscricoes = agrupar(
    ((inscricoesR.data ?? []) as unknown as { id: string; cliente_id: string; aula_id: string; estado: string; aula: { data: string; servico_id: number } }[]).map(
      (i): InscricaoGestao => ({ id: i.id, cliente_id: i.cliente_id, aula_id: i.aula_id, estado: i.estado, data: i.aula.data, servico_id: i.aula.servico_id })
    )
  )
  const avaliacoes = agrupar((avaliacoesR.data ?? []) as AvaliacaoGestao[])
  const planos = agrupar((planosR.data ?? []) as unknown as PlanoGestao[])
  const servicosDe = agrupar((servicosR.data ?? []) as { cliente_id: string; servico_id: number }[])
  const avisosDe = agrupar((avisosR.data ?? []) as AvisoGestao[])
  const consultasDe = agrupar((consultasR.data ?? []) as ConsultaGestaoApp[])
  const pagamentosDe = agrupar((pagamentosR.data ?? []) as unknown as (PagamentoMensalidade & { cliente_id: string })[])

  const mudaram: { conta: Conta; dados: DadosConta; hash: string }[] = []
  const iguais: Conta[] = []
  for (const conta of devidas) {
    const cli = clientes.get(conta.cliente_id)
    const dados = montarDadosConta({
      contaId: conta.conta_id,
      nome: cli ? primeiroNomeExibicao(cli.nome as string, cli.nome_preferido as string | null) : 'Cliente',
      eventos: eventos.get(conta.cliente_id) ?? [],
      presencas: presencas.get(conta.cliente_id) ?? [],
      inscricoes: inscricoes.get(conta.cliente_id) ?? [],
      avaliacoes: avaliacoes.get(conta.cliente_id) ?? [],
      planos: planos.get(conta.cliente_id) ?? [],
      servicosDoCliente: (servicosDe.get(conta.cliente_id) ?? []).map((x) => x.servico_id),
      aulasNaApp,
      servicos,
      nomes,
      avisos: montarAvisosApp(avisosDe.get(conta.cliente_id) ?? [], agora),
      espera: posicoesNaEspera(listas as EntradaEspera[], conta.cliente_id),
      consultas: montarConsultasApp(consultasDe.get(conta.cliente_id) ?? [], nomesEstudios),
    })
    const pags = pagamentosDe.get(conta.cliente_id) ?? []
    dados.limites = montarLimites({
      pagamentos: pags,
      inscricoes: inscricoes.get(conta.cliente_id) ?? [],
      servicosDoCliente: (servicosDe.get(conta.cliente_id) ?? []).map((x) => x.servico_id),
      servicos,
      hoje,
    })
    dados.perfil = montarPerfil({ nascimento: (cli?.nascimento as string | null) ?? null, pagamentos: pags, servicos, hoje })
    // As inscrições dependem das aulas que estão na app: entram na impressão.
    const hash = impressao(dados)
    if (hash !== conta.hash_dados || afetados.has(conta.conta_id)) mudaram.push({ conta, dados, hash })
    else iguais.push(conta)
  }

  const agoraIso = agora.toISOString()
  for (const lote of chunks(mudaram, 15)) {
    const { error } = await app.rpc('sync_substituir_dados', { p_token: token, p_dados: lote.map((l) => l.dados) })
    if (error) {
      rel.erros.push(`dados: ${error.message}`)
      continue
    }
    // Limites de reservas e perfil (página Eu) vão à parte.
    const { error: erroExtra } = await app.rpc('sync_guardar_extra', {
      p_token: token,
      p_dados: lote.map((l) => ({ conta_id: l.dados.conta_id, limites: l.dados.limites ?? [], perfil: l.dados.perfil ?? {} })),
    })
    if (erroExtra) {
      rel.erros.push(`limites: ${erroExtra.message}`)
      continue
    }
    await Promise.all(
      lote.map((l) => admin.from('app_clientes_contas').update({ hash_dados: l.hash, sincronizado_em: agoraIso }).eq('cliente_id', l.conta.cliente_id))
    )
    rel.contasCopiadas += lote.length
  }
  if (iguais.length) {
    await admin.from('app_clientes_contas').update({ sincronizado_em: agoraIso }).in('cliente_id', iguais.map((c) => c.cliente_id))
  }
  rel.contasVistas = devidas.length
  await responder()
  if (soPedidos) return rel

  // 6) Estado das contas na app (ativada? último acesso?). Só se grava o
  // que mudou, tudo ao mesmo tempo (antes gravava-se cada conta, uma a
  // uma, todos os minutos).
  const { data: estadoContas } = await app.rpc('sync_contas', { p_token: token })
  const mesmoInstante = (a: string | null | undefined, b: string | null | undefined) => (a ? Date.parse(a) : null) === (b ? Date.parse(b) : null)
  const alteradas = ((estadoContas ?? []) as { id: string; ativada_em: string | null; ultimo_acesso: string | null }[]).flatMap((e) => {
    const c = porConta.get(e.id)
    return c && !(mesmoInstante(c.ativada_em, e.ativada_em) && mesmoInstante(c.ultimo_acesso, e.ultimo_acesso)) ? [{ c, e }] : []
  })
  for (const lote of chunks(alteradas, 15)) {
    await Promise.all(
      lote.map(({ c, e }) => admin.from('app_clientes_contas').update({ ativada_em: e.ativada_em, ultimo_acesso: e.ultimo_acesso }).eq('cliente_id', c.cliente_id))
    )
  }
  return rel
  } finally {
    await responder()
  }
}

type Decisao = RespostaPedido & { guardarComo?: { tipo: 'desmarcar_treino'; alvo: string } }

async function tratarPedido(
  admin: SupabaseClient,
  p: PedidoApp,
  conta: Conta,
  agora: Date,
  hoje: string,
  estudios: Map<number, { slug: string; nome: string }>
): Promise<Decisao | null> {
  const recusa = (error: { code?: string; message: string }) => {
    const msg = erroDeRegra(error)
    return msg ? { id: p.id, estado: 'recusado' as const, resposta: msg } : null
  }
  if (p.tipo === 'inscrever_aula') {
    const { error } = await admin.rpc('inscrever_em_aula_app', { p_aula: p.alvo, p_cliente: conta.cliente_id })
    return error ? recusa(error) : { id: p.id, estado: 'aceite', resposta: RESPOSTAS.inscrito }
  }
  if (p.tipo === 'cancelar_aula') {
    const { error } = await admin.rpc('cancelar_inscricao_app', { p_aula: p.alvo, p_cliente: conta.cliente_id })
    return error ? recusa(error) : { id: p.id, estado: 'aceite', resposta: RESPOSTAS.cancelado }
  }
  if (p.tipo === 'desmarcar_treino') {
    const { data, error } = await admin
      .from('agenda_eventos')
      .select('id, cliente_id, tipo, estado, data, hora_inicio')
      .eq('id', p.alvo)
      .maybeSingle()
    if (error) return null
    const r = avaliarDesmarcacao((data as EventoParaDesmarcar | null) ?? null, conta.cliente_id, agora)
    return r ? { id: p.id, estado: 'recusado', resposta: r } : { id: p.id, estado: 'em_analise', resposta: RESPOSTAS.emAnalise }
  }
  if (p.tipo === 'lista_espera') {
    const { data, error } = await admin.rpc('entrar_lista_espera_app', { p_aula: p.alvo, p_cliente: conta.cliente_id })
    return error ? recusa(error) : { id: p.id, estado: 'aceite', resposta: naListaDeEspera(Number(data) || 1) }
  }
  if (p.tipo === 'sair_lista_espera') {
    const { error } = await admin.rpc('sair_lista_espera_app', { p_aula: p.alvo, p_cliente: conta.cliente_id })
    return error ? recusa(error) : { id: p.id, estado: 'aceite', resposta: RESPOSTAS.saiuDaEspera }
  }
  if (p.tipo === 'responder_aviso') {
    const resposta = p.nota === 'confirmou' || p.nota === 'cancelou' || p.nota === 'nao_posso' ? p.nota : null
    if (!resposta) return { id: p.id, estado: 'recusado', resposta: 'Resposta inválida.' }
    const { data: aviso, error: erroAviso } = await admin
      .from('app_clientes_avisos')
      .select('id, alvo_tipo, alvo_id')
      .eq('id', p.alvo)
      .eq('cliente_id', conta.cliente_id)
      .maybeSingle()
    if (erroAviso) return null
    if (!aviso) return { id: p.id, estado: 'recusado', resposta: 'Este aviso já não está ativo.' }
    // "Não posso" num treino: fica um pedido de desmarcação para a equipa
    // (a mesma faixa e o mesmo fecho dos pedidos de desmarcação).
    let decisao: Decisao = {
      id: p.id,
      estado: 'aceite',
      resposta: resposta === 'confirmou' ? RESPOSTAS.mantem : RESPOSTAS.cancelouAviso,
    }
    if (resposta === 'nao_posso' || (resposta === 'cancelou' && aviso.alvo_tipo === 'treino')) {
      const { data: ev, error } = await admin
        .from('agenda_eventos')
        .select('id, cliente_id, tipo, estado, data, hora_inicio')
        .eq('id', aviso.alvo_id)
        .maybeSingle()
      if (error) return null
      const r = avaliarDesmarcacao((ev as EventoParaDesmarcar | null) ?? null, conta.cliente_id, agora)
      decisao = r
        ? { id: p.id, estado: 'recusado', resposta: r }
        : { id: p.id, estado: 'em_analise', resposta: RESPOSTAS.emAnalise, guardarComo: { tipo: 'desmarcar_treino', alvo: aviso.alvo_id as string } }
    }
    const final = resposta === 'cancelou' && aviso.alvo_tipo === 'treino' ? 'nao_posso' : resposta
    const { error } = await admin.rpc('responder_aviso_app', { p_aviso: aviso.id, p_cliente: conta.cliente_id, p_resposta: final })
    if (error) return recusa(error)
    return decisao
  }
  if (p.tipo === 'voucher') {
    // Fica "em análise" até a equipa registar a venda (Pagamentos →
    // Vouchers) ou recusar na faixa violeta.
    if (!lerPedidoVoucher(p.nota)) return { id: p.id, estado: 'recusado', resposta: RESPOSTAS.voucherInvalido }
    return { id: p.id, estado: 'em_analise', resposta: RESPOSTAS.voucher }
  }
  if (p.tipo === 'checkin') {
    // Presença pelo QR do tablet: o código tem de ser de um tablet do
    // estúdio e do momento em que o pedido foi feito.
    const { data, error } = await admin.rpc('registar_checkin_app', { p_cliente: conta.cliente_id, p_codigo: p.nota, p_quando: p.criado_em })
    if (error) return null
    const r = respostaCheckinApp(data)
    return r ? { id: p.id, ...r } : null
  }
  if (p.tipo === 'interesse_servico') {
    const servico = (p.nota ?? '').trim().slice(0, 60)
    if (!servico) return { id: p.id, estado: 'recusado', resposta: 'Pedido inválido.' }
    const { data: cli, error: erroCli } = await admin.from('clientes').select('nome, telefone, email').eq('id', conta.cliente_id).maybeSingle()
    if (erroCli) return null
    // Entra nas Leads (CRM), quente e para contactar hoje. Se a pessoa já
    // tiver uma lead em aberto com o mesmo telefone, o pedido junta-se a ela.
    const dados = leadDoInteresse(
      p.id,
      servico,
      { nome: (cli?.nome as string | undefined) ?? 'Cliente', telefone: (cli?.telefone as string | null) ?? null, email: (cli?.email as string | null) ?? null, estudio_id: conta.estudio_id },
      hoje
    )
    const { data: ja, error: erroJa } = await admin.from('leads').select('id').eq('external_id', dados.externalId).maybeSingle()
    if (erroJa) return null
    if (!ja) {
      const r = await criarLeadAutomatica(admin, dados)
      if ('error' in r) return null
      if (r.duplicado && !(await juntarALeadAberta(admin, r.id, dados.nota, hoje))) return null
    }
    return { id: p.id, estado: 'aceite', resposta: RESPOSTAS.interesse }
  }
  if (p.tipo === 'marcar_nutricao') {
    // A marcação fica logo confirmada; a nutricionista vê-a em "Por rever"
    // e pode aprovar ou ajustar o horário. As regras (horário livre,
    // dentro da disponibilidade, até 2 marcadas) estão na base.
    const m = lerPedidoMarcacao(p.nota)
    const estudio = m ? [...estudios].find(([, e]) => e.slug === m.estudio) : undefined
    if (!m || !estudio) return { id: p.id, estado: 'recusado', resposta: RESPOSTAS_NUTRICAO.invalido }
    const { error } = await admin.rpc('marcar_consulta_nutricao', {
      p_cliente: conta.cliente_id,
      p_estudio: estudio[0],
      p_data: m.data,
      p_hora: m.hora,
      p_duracao: m.primeira ? DURACAO_PRIMEIRA : DURACAO_SEGUINTE,
      p_primeira: m.primeira,
      p_modo: m.modo,
      p_origem: 'app',
      p_pedido: p.id,
    })
    return error ? recusa(error) : { id: p.id, estado: 'aceite', resposta: respostaMarcada(m, estudio[1].nome) }
  }
  if (p.tipo === 'desmarcar_nutricao' || p.tipo === 'confirmar_nutricao') {
    const { data: c, error } = await admin
      .from('nutricao_consultas')
      .select('id, cliente_id, estado, data, hora_inicio')
      .eq('id', p.alvo)
      .maybeSingle()
    if (error) return null
    const consulta = (c as { id: string; cliente_id: string; estado: string; data: string; hora_inicio: string } | null) ?? null
    const vem = p.tipo === 'confirmar_nutricao' && p.nota === 'vem'
    if (p.tipo === 'confirmar_nutricao' && !vem && p.nota !== 'nao_vem') return { id: p.id, estado: 'recusado', resposta: 'Resposta inválida.' }
    const r = p.tipo === 'desmarcar_nutricao' ? avaliarDesmarcarConsulta(consulta, conta.cliente_id, agora) : avaliarConfirmarConsulta(consulta, conta.cliente_id, agora)
    if (r) return { id: p.id, estado: 'recusado', resposta: r }
    const agoraIso = agora.toISOString()
    // Desmarcar volta a pôr a consulta em "Por rever", para a
    // nutricionista saber que o horário ficou livre.
    const mudanca = vem
      ? { confirmacao: 'vem', confirmacao_em: agoraIso }
      : {
          estado: 'Cancelada',
          cancelada_em: agoraIso,
          motivo_cancelamento: p.tipo === 'desmarcar_nutricao' ? 'Desmarcada pelo cliente na app' : 'O cliente disse na véspera que não pode ir',
          revista_em: null,
          revista_por: null,
          ...(p.tipo === 'confirmar_nutricao' ? { confirmacao: 'nao_vem', confirmacao_em: agoraIso } : {}),
        }
    const { error: erroUpd } = await admin.from('nutricao_consultas').update(mudanca).eq('id', p.alvo).eq('estado', 'Marcada')
    if (erroUpd) return null
    return {
      id: p.id,
      estado: 'aceite',
      resposta: vem ? RESPOSTAS_NUTRICAO.vem : p.tipo === 'desmarcar_nutricao' ? RESPOSTAS_NUTRICAO.desmarcada : RESPOSTAS_NUTRICAO.naoVem,
    }
  }
  return { id: p.id, estado: 'recusado', resposta: 'Pedido inválido.' }
}
