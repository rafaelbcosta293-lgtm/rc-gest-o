import type { SupabaseClient } from '@supabase/supabase-js'
import { somarDias } from './horarios'
import { getEstudios } from './estudios'
import { primeiroNomeExibicao } from './clientes'
import { obterEstadoGateway, registarFalhaGateway, registarSucessoGateway } from './smsGateway'
import { enviarSms, normalizarTelefoneSms, prioridadePorOrdem } from '@/lib/sms/gateway'
import type { Estudio } from '@/lib/supabase/database.types'
import type { ResultadoEstudio } from './smsGateway'

// Quando o telemóvel não responde, a mesma passagem tenta mais vezes
// antes de desistir (3 tentativas no total, com ~1 minuto entre elas).
export const TENTATIVAS_SE_OFFLINE = 3
const ESPERA_ENTRE_TENTATIVAS_MS = 55_000
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))

export const TEMPLATE_LEMBRETE_OMISSAO =
  'Olá {nome}! Lembramos que o teu treino é {dia_semana}, dia {dia_mes}, às {hora}. Contamos contigo! Com os melhores cumprimentos, Equipa RC Private Fitness Studio'

export const CHAVE_TEMPLATE_LEMBRETE = 'msg_lembrete_treino'
// Modelo do lembrete enviado antes de um dia de fecho (ao sábado, para
// a segunda-feira). Vazio = deriva do modelo diário (ver
// templateSabadoDerivado).
export const CHAVE_TEMPLATE_LEMBRETE_SABADO = 'msg_lembrete_treino_sabado'

export type TemplatesLembrete = { diario: string; sabado: string | null }

// "amanhã, {dia_semana}" → "na próxima {dia_semana}" — ponto de partida
// para o modelo de sábado quando ainda não há um próprio.
export function templateSabadoDerivado(template: string): string {
  return template.replace(/amanhã(\s*,\s*\{dia_semana\}|\s+\{dia_semana\})?/giu, 'na próxima {dia_semana}')
}

export const VARIAVEIS_TEMPLATE_LEMBRETE = [
  { variavel: '{nome}', descricao: 'Nome do cliente (usa o nome preferido, se existir)' },
  { variavel: '{dia_semana}', descricao: 'Dia da semana por extenso (ex: terça-feira)' },
  { variavel: '{dia_mes}', descricao: 'Dia do mês (ex: 10)' },
  { variavel: '{hora}', descricao: 'Hora de início do treino (ex: 10:00)' },
] as const

const NOMES_DIA_SEMANA = [
  'segunda-feira',
  'terça-feira',
  'quarta-feira',
  'quinta-feira',
  'sexta-feira',
  'sábado',
  'domingo',
]

export function nomeDiaSemana(dataISO: string): string {
  const diaSemanaJs = new Date(`${dataISO}T00:00:00Z`).getUTCDay() // 0=Dom…6=Sáb
  const indice = (diaSemanaJs + 6) % 7 // 0=Seg…6=Dom
  return NOMES_DIA_SEMANA[indice]
}

// O que o lembrete anuncia quando não é um treino: a mensagem é a mesma
// (o modelo escrito na Administração), só que "o seu treino" passa a "a
// sua avaliação", "a sua aula de Pilates", etc. null = é um treino, a
// mensagem fica como está.
export type OQueLembrar = { artigo: 'o' | 'a'; nome: string }

export function oQueLembrar(evento: { tipo: string; visita_tipo?: string | null }): OQueLembrar | null {
  if (evento.tipo === 'Avaliação') return { artigo: 'a', nome: 'avaliação' }
  if (evento.tipo === 'Sessão experimental') return evento.visita_tipo === 'Visita de condições' ? { artigo: 'a', nome: 'visita' } : null
  if (evento.tipo === 'Reunião') return { artigo: 'a', nome: 'reunião' }
  if (evento.tipo === 'Outro') return { artigo: 'a', nome: 'marcação' }
  return null
}

export const oQueLembrarDaAula = (servicoNome: string | null | undefined): OQueLembrar => ({
  artigo: 'a',
  nome: servicoNome?.trim() ? `aula de ${servicoNome.trim()}` : 'aula',
})

const ARTIGO_NO_FEMININO: Record<string, string> = { o: 'a', do: 'da', no: 'na', ao: 'à', pelo: 'pela' }
const POSSESSIVO_NO_FEMININO: Record<string, string> = { teu: 'tua', seu: 'sua' }

// Troca "treino" (com o artigo e o possessivo que tiver: "o seu treino",
// "do teu treino", "ao treino"…) pelo que o evento é, acertando o género.
// Um modelo que não fale em "treino" fica igual.
export function adaptarAoEvento(template: string, oQue: OQueLembrar | null): string {
  if (!oQue) return template
  return template.replace(/(?<![\p{L}\d])(?:(o|do|no|ao|pelo)\s+)?(?:(teu|seu)\s+)?treino(?![\p{L}\d])/giu, (tudo, artigo?: string, possessivo?: string) => {
    const feminino = oQue.artigo === 'a'
    const art = artigo ? (feminino ? ARTIGO_NO_FEMININO[artigo.toLowerCase()] : artigo.toLowerCase()) : null
    const poss = possessivo ? (feminino ? POSSESSIVO_NO_FEMININO[possessivo.toLowerCase()] : possessivo.toLowerCase()) : null
    const novo = [art, poss, oQue.nome].filter(Boolean).join(' ')
    const comMaiuscula = tudo[0] !== tudo[0].toLowerCase()
    return comMaiuscula ? novo[0].toUpperCase() + novo.slice(1) : novo
  })
}

export function preencherTemplateLembrete(
  template: string,
  dados: {
    nome: string
    data: string
    horaInicio: string
    nomePreferido?: string | null
    naoEAmanha?: boolean
    // Quando não é um treino (avaliação, aula de grupo, visita…).
    oQue?: OQueLembrar | null
    // Modelo próprio para quando o treino não é amanhã (lembrete de
    // sábado para segunda). Sem ele, usa o diário com "amanhã" trocado.
    templateSabado?: string | null
  }
): string {
  const diaMes = Number(dados.data.slice(8, 10))
  const hora = dados.horaInicio.slice(0, 5)
  const base = dados.naoEAmanha
    ? dados.templateSabado?.trim()
      ? dados.templateSabado
      : trocarAmanhaPorProximo(template, dados.data)
    : template
  return adaptarAoEvento(base, dados.oQue ?? null)
    .replaceAll('{nome}', primeiroNomeExibicao(dados.nome, dados.nomePreferido))
    .replaceAll('{dia_semana}', nomeDiaSemana(dados.data))
    .replaceAll('{dia_mes}', String(diaMes))
    .replaceAll('{hora}', hora)
}

// Ao sábado, o lembrete é o de segunda-feira — "amanhã" seria domingo.
// Troca "amanhã, {dia_semana}" (ou só "amanhã") por "na próxima
// segunda-feira"; o resto da mensagem fica exatamente igual.
export function trocarAmanhaPorProximo(template: string, dataISO: string): string {
  const dia = nomeDiaSemana(dataISO)
  const proximo = dia === 'sábado' || dia === 'domingo' ? `no próximo ${dia}` : `na próxima ${dia}`
  return template.replace(/amanhã(\s*,\s*\{dia_semana\}|\s+\{dia_semana\})?/giu, () => proximo)
}

// "Amanhã" visto de Lisboa — o cron corre à hora local de Lisboa, mas o
// relógio do servidor está em UTC, por isso o dia de calendário pode
// divergir perto da meia-noite se não se converter explicitamente.
export function dataDeAmanhaEmLisboa(agora: Date = new Date()): string {
  const hojeLisboa = agora.toLocaleDateString('en-CA', { timeZone: 'Europe/Lisbon' })
  return somarDias(hojeLisboa, 1)
}

// Lembrete para uma marcação do próprio dia (feita ou mudada depois de o
// envio da véspera já ter passado): a mesma mensagem, com "amanhã" a
// passar a "hoje" e "Bom dia" a "Olá" (pode sair a qualquer hora).
export function templateDeHoje(template: string): string {
  return template
    .replace(/^(\s*)bom dia\b/iu, (_tudo, espaco: string) => `${espaco}Olá`)
    .replace(/amanhã/iu, (tudo) => (tudo[0] === 'A' ? 'Hoje' : 'hoje'))
}

// Dia e hora (em minutos desde a meia-noite) em Lisboa.
export function agoraEmLisboa(agora: Date = new Date()): { dia: string; minutos: number } {
  const dia = agora.toLocaleDateString('en-CA', { timeZone: 'Europe/Lisbon' })
  const [h, m] = agora
    .toLocaleTimeString('en-GB', { timeZone: 'Europe/Lisbon', hourCycle: 'h23', hour: '2-digit', minute: '2-digit' })
    .split(':')
    .map(Number)
  return { dia, minutos: h * 60 + m }
}

const hhmm = (minutos: number) => `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`

// Lembrete de uma marcação para hoje: só se ainda faltar pelo menos uma
// hora para começar (em cima da hora já não serve de lembrete).
export const ANTECEDENCIA_MINIMA_HOJE_MIN = 60
// Envio imediato (ao marcar ou mudar na Agenda): só entre as 8:00 e as
// 21:30, para não mandar mensagens a meio da noite. Fora disso, a
// passagem das 10h do dia seguinte trata do que ficou por enviar.
export const JANELA_ENVIO_IMEDIATO = { inicio: 8 * 60, fim: 21 * 60 + 30 }

// Dias da semana em que os estúdios estão fechados (0 = domingo … 6 =
// sábado, como Date.getDay()) — o domingo, em todos. Nesse dia nunca
// há lembrete a sair (o telemóvel do gateway pode nem estar ligado),
// por isso o lembrete de segunda-feira sai mais cedo, já no sábado, e
// diz "na próxima segunda-feira" em vez de "amanhã".
const DIAS_FECHO_OMISSAO = [0]
const DIAS_FECHO_POR_ESTUDIO: Record<string, number[]> = {}

function diaDaSemanaNumero(dataISO: string): number {
  return new Date(`${dataISO}T00:00:00Z`).getUTCDay()
}

// Ponto de partida de "amanhã" para este estúdio: avança por cima de
// qualquer dia fechado, até ao próximo dia aberto. Nos estúdios sem
// dias de fecho (ou em qualquer dia que não caia num deles) devolve a
// mesma data recebida, sem alterar o comportamento de sempre.
export function estudioFechadoEm(dataISO: string, estudioSlug: string): boolean {
  return (DIAS_FECHO_POR_ESTUDIO[estudioSlug] ?? DIAS_FECHO_OMISSAO).includes(diaDaSemanaNumero(dataISO))
}

export function proximoDiaAlvoLembrete(amanha: string, estudioSlug: string): string {
  const fechados = DIAS_FECHO_POR_ESTUDIO[estudioSlug] ?? DIAS_FECHO_OMISSAO
  let dia = amanha
  while (fechados.includes(diaDaSemanaNumero(dia))) {
    dia = somarDias(dia, 1)
  }
  return dia
}

type EventoParaLembrete = {
  id: string
  tipo: string
  data: string
  hora_inicio: string
  titulo: string | null
  telefone: string | null
  visita_tipo: string | null
  cliente: { id?: string; nome: string; telefone: string | null; nome_preferido: string | null } | null
}

// clienteId: para a página Mensagens levar à ficha onde se corrige o número.
type DestinoLembrete = { nome: string; telefone: string | null; nomePreferido: string | null; clienteId?: string }

// Um evento com cliente (treino, avaliação, …) usa o nome/telefone da
// ficha; uma Sessão experimental não — a pessoa ainda não é cliente,
// por isso o nome e o telemóvel ficam guardados diretamente no próprio
// evento, preenchidos ao agendar (ver CamposSessaoExperimental). Só um
// cliente pode ter nome preferido — uma lead ainda não tem ficha onde o
// guardar. Um evento sem ninguém (reunião interna) não tem a quem avisar.
function destinoLembrete(evento: EventoParaLembrete): DestinoLembrete | null {
  if (evento.cliente) {
    return { nome: evento.cliente.nome, telefone: evento.cliente.telefone, nomePreferido: evento.cliente.nome_preferido, clienteId: evento.cliente.id }
  }
  if (evento.tipo === 'Sessão experimental' && evento.titulo) {
    return { nome: evento.titulo, telefone: evento.telefone, nomePreferido: null }
  }
  return null
}

// Um lembrete por enviar: de um evento da Agenda (qualquer tipo, desde
// que tenha a quem avisar) ou de uma inscrição numa aula de grupo
// (Treino Acompanhado, Pilates…).
export type PendenteLembrete = {
  origem: 'evento' | 'aula'
  // id do evento, ou da inscrição na aula.
  id: string
  data: string
  hora_inicio: string
  destino: DestinoLembrete
  oQue: OQueLembrar | null
}

type InscricaoParaLembrete = {
  id: string
  // Pessoa em sessão experimental (ainda sem ficha de cliente).
  convidado_nome: string | null
  convidado_telefone: string | null
  cliente: { id?: string; nome: string; telefone: string | null; nome_preferido: string | null } | null
  aula: { data: string; hora_inicio: string; servico: { nome: string } | null } | null
}

// Numa aula: o cliente inscrito, ou a pessoa que vem experimentar (nome
// e telemóvel guardados na própria inscrição).
export function destinoDaInscricao(i: {
  convidado_nome: string | null
  convidado_telefone: string | null
  cliente: { id?: string; nome: string; telefone: string | null; nome_preferido: string | null } | null
}): DestinoLembrete | null {
  if (i.cliente) return { nome: i.cliente.nome, telefone: i.cliente.telefone, nomePreferido: i.cliente.nome_preferido, clienteId: i.cliente.id }
  if (i.convidado_nome?.trim()) return { nome: i.convidado_nome.trim(), telefone: i.convidado_telefone, nomePreferido: null }
  return null
}

// Tudo o que ainda falta avisar num estúdio, para um dia, pela ordem da
// hora. Usado pelo envio (cron e botão de reenvio) e pela página
// "Lembretes SMS" — assim os dois contam exatamente o mesmo.
export async function carregarPendentesLembrete(db: SupabaseClient, estudioId: number, dia: string): Promise<PendenteLembrete[]> {
  const [{ data: eventosData, error: erroEventos }, { data: inscricoesData, error: erroInscricoes }] = await Promise.all([
    db
      .from('agenda_eventos')
      .select('id, tipo, data, hora_inicio, titulo, telefone, visita_tipo, cliente:clientes(id, nome, telefone, nome_preferido)')
      .eq('estudio_id', estudioId)
      .eq('estado', 'Agendado')
      .eq('data', dia)
      .eq('lembrete_enviado', false)
      .order('hora_inicio'),
    db
      .from('aulas_inscricoes')
      .select('id, convidado_nome, convidado_telefone, cliente:clientes(id, nome, telefone, nome_preferido), aula:aulas!inner(data, hora_inicio, servico:servicos(nome))')
      .eq('estado', 'Inscrito')
      .eq('lembrete_enviado', false)
      .eq('aula.estudio_id', estudioId)
      .eq('aula.data', dia)
      .eq('aula.estado', 'Aberta'),
  ])
  if (erroEventos) throw new Error(erroEventos.message)
  if (erroInscricoes) throw new Error(erroInscricoes.message)

  const pendentes: PendenteLembrete[] = []
  for (const evento of (eventosData ?? []) as unknown as EventoParaLembrete[]) {
    const destino = destinoLembrete(evento)
    if (!destino) continue
    pendentes.push({ origem: 'evento', id: evento.id, data: evento.data, hora_inicio: evento.hora_inicio, destino, oQue: oQueLembrar(evento) })
  }
  for (const inscricao of (inscricoesData ?? []) as unknown as InscricaoParaLembrete[]) {
    if (!inscricao.aula) continue
    const destino = destinoDaInscricao(inscricao)
    if (!destino) continue
    pendentes.push({
      origem: 'aula',
      id: inscricao.id,
      data: inscricao.aula.data,
      hora_inicio: inscricao.aula.hora_inicio,
      destino,
      oQue: oQueLembrarDaAula(inscricao.aula.servico?.nome),
    })
  }
  return pendentes.sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio))
}

export type ResultadoProcessamentoLembretes = {
  porEstudio: ResultadoEstudio[]
  // true se o gateway de ALGUM estúdio ficou offline nesta execução —
  // é o que o workflow usa para decidir se vale a pena tentar de novo.
  gatewayOffline: boolean
}

async function obterTemplates(admin: SupabaseClient): Promise<TemplatesLembrete> {
  const { data, error } = await admin
    .from('config')
    .select('chave, valor')
    .in('chave', [CHAVE_TEMPLATE_LEMBRETE, CHAVE_TEMPLATE_LEMBRETE_SABADO])
  if (error) throw new Error(error.message)
  const valor = (chave: string) => (data ?? []).find((c) => c.chave === chave)?.valor?.trim() || null
  return {
    diario: valor(CHAVE_TEMPLATE_LEMBRETE) ?? TEMPLATE_LEMBRETE_OMISSAO,
    sabado: valor(CHAVE_TEMPLATE_LEMBRETE_SABADO),
  }
}

// Processa um único estúdio — cada um tem o seu próprio telemóvel/
// gateway (ver lib/sms/gateway.ts) e o seu próprio estado_sms_gateway
// (partilhado com os parabéns de aniversário — ver lib/data/smsGateway.ts),
// por isso uma falha em Fátima nunca afeta Leiria (e vice-versa). O
// telemóvel estar offline pára o processamento desse estúdio (não vale
// a pena insistir cliente a cliente contra um gateway em baixo), mas
// um número inválido só falha esse envio e continua para os restantes.
async function processarLembretesDoEstudio(
  admin: SupabaseClient,
  estudio: Pick<Estudio, 'id' | 'slug' | 'nome'>,
  amanha: string,
  templates: TemplatesLembrete,
  // Quantas vezes tentar a primeira mensagem se o telemóvel não responder
  // (o botão de reenvio no painel tenta só 1, para não ficar à espera).
  tentativasSeOffline = TENTATIVAS_SE_OFFLINE,
  // Também o que ficou por avisar para hoje (marcado depois do envio da
  // véspera) — só na primeira passagem da manhã.
  hoje?: { dia: string; aPartirDe: string }
): Promise<ResultadoEstudio> {
  // Normalmente é mesmo "amanhã" — só avança quando amanhã cai num dia
  // de fecho deste estúdio (ver proximoDiaAlvoLembrete), para o
  // lembrete sair no último dia aberto antes do evento, em vez de
  // nunca sair.
  const diaAlvo = proximoDiaAlvoLembrete(amanha, estudio.slug)

  // Tudo o que está marcado para esse dia: treinos, avaliações, sessões
  // experimentais e visitas, e as inscrições nas aulas de grupo.
  const [pendentesAlvo, pendentesHoje] = await Promise.all([
    carregarPendentesLembrete(admin, estudio.id, diaAlvo),
    hoje && !estudioFechadoEm(hoje.dia, estudio.slug) ? carregarPendentesLembrete(admin, estudio.id, hoje.dia) : Promise.resolve([]),
  ])
  const envios: EnvioLembrete[] = [
    ...pendentesHoje
      .filter((p) => p.hora_inicio.slice(0, 5) >= (hoje?.aPartirDe ?? '99:99'))
      .map((p) => ({ pendente: p, texto: textoDoLembrete(p, templates, { hoje: true }) })),
    ...pendentesAlvo.map((p) => ({ pendente: p, texto: textoDoLembrete(p, templates, { naoEAmanha: diaAlvo !== amanha }) })),
  ]
  return enviarLembretes(admin, estudio, envios, tentativasSeOffline)
}

type EnvioLembrete = { pendente: PendenteLembrete; texto: string }

function textoDoLembrete(p: PendenteLembrete, templates: TemplatesLembrete, modo: { hoje?: boolean; naoEAmanha?: boolean }): string {
  return preencherTemplateLembrete(modo.hoje ? templateDeHoje(templates.diario) : templates.diario, {
    nome: p.destino.nome,
    data: p.data,
    horaInicio: p.hora_inicio,
    nomePreferido: p.destino.nomePreferido,
    naoEAmanha: !modo.hoje && modo.naoEAmanha,
    templateSabado: templates.sabado,
    oQue: p.oQue,
  })
}

async function enviarLembretes(
  admin: SupabaseClient,
  estudio: Pick<Estudio, 'id' | 'slug' | 'nome'>,
  envios: EnvioLembrete[],
  tentativasSeOffline: number
): Promise<ResultadoEstudio> {
  let estado = await obterEstadoGateway(admin, estudio.id)

  let enviados = 0
  let falhasPorNumero = 0
  let gatewayOffline = false

  // Sem número de telemóvel válido na ficha não vale a pena tentar: o
  // gateway recusaria sempre, e com três passagens por dia isso enchia
  // os registos de erros repetidos. Ficam por enviar (e contam como
  // falha) até alguém pôr o número — a página Lembretes SMS lista-os.
  const semNumero = envios.filter((e) => !normalizarTelefoneSms(e.pendente.destino.telefone))
  falhasPorNumero += semNumero.length
  if (semNumero.length > 0) {
    console.warn(`Lembretes SMS (${estudio.slug}): ${semNumero.length} sem número de telemóvel válido — não enviados.`)
  }
  const aEnviar = envios.filter((e) => normalizarTelefoneSms(e.pendente.destino.telefone))

  // Os lembretes saem pela ordem do horário do treino, do mais cedo para
  // o mais tarde: os eventos já vêm ordenados por hora e cada mensagem
  // leva uma prioridade abaixo da anterior, para o telemóvel as enviar
  // por essa mesma ordem (sem isto, a fila dele não a respeita).
  for (const [indice, { pendente: evento, texto }] of aEnviar.entries()) {
    const destino = evento.destino
    let resultado = await enviarSms(estudio.slug, destino.telefone ?? '', texto, { prioridade: prioridadePorOrdem(indice) })
    // O telemóvel não respondeu: antes de dar a passagem como falhada,
    // espera um pouco e tenta de novo (muitas vezes é só um soluço de
    // rede). Só na primeira mensagem — se o telemóvel respondeu a uma,
    // está ligado.
    for (let tentativa = 1; enviados === 0 && !resultado.ok && resultado.tipo === 'offline' && tentativa < tentativasSeOffline; tentativa++) {
      console.warn(`Lembretes SMS (${estudio.slug}): telemóvel sem resposta (${resultado.mensagem}) — nova tentativa daqui a ${ESPERA_ENTRE_TENTATIVAS_MS / 1000}s`)
      await esperar(ESPERA_ENTRE_TENTATIVAS_MS)
      resultado = await enviarSms(estudio.slug, destino.telefone ?? '', texto, { prioridade: prioridadePorOrdem(indice) })
    }

    if (resultado.ok) {
      await admin
        .from(evento.origem === 'aula' ? 'aulas_inscricoes' : 'agenda_eventos')
        .update({ lembrete_enviado: true, lembrete_enviado_em: new Date().toISOString() })
        .eq('id', evento.id)
      enviados++
      estado = await registarSucessoGateway(admin, estudio, estado)
      continue
    }

    if (resultado.tipo === 'offline' || resultado.tipo === 'configuracao') {
      gatewayOffline = true
      estado = await registarFalhaGateway(admin, estudio, estado, { origem: 'lembretes', mensagem: resultado.mensagem })
      console.error(`Lembretes SMS (${estudio.slug}): gateway offline (${resultado.mensagem})`)
      break
    }

    falhasPorNumero++
    console.error(`Lembrete SMS não enviado (${evento.origem} ${evento.id}, ${estudio.slug}): ${resultado.mensagem}`)
  }

  return {
    estudioSlug: estudio.slug,
    estudioNome: estudio.nome,
    enviados,
    falhasPorNumero,
    pendentesRestantes: envios.length - enviados,
    gatewayOffline,
  }
}

// Lembrete logo a seguir a marcar ou mudar na Agenda uma marcação para
// hoje (a pelo menos uma hora de começar) ou para o próximo dia de
// lembretes — o envio automático desse dia pode já ter passado. Só para
// os eventos indicados e só os que ainda não têm lembrete enviado. Não
// sai fora da janela das 8:00–21:30 nem num dia em que o estúdio está
// fechado (o telemóvel pode estar desligado); aí fica para a passagem
// das 10h do dia seguinte.
export async function enviarLembretesDosEventos(admin: SupabaseClient, ids: string[], agora: Date = new Date()): Promise<void> {
  if (ids.length === 0) return
  const { dia: hoje, minutos } = agoraEmLisboa(agora)
  if (minutos < JANELA_ENVIO_IMEDIATO.inicio || minutos >= JANELA_ENVIO_IMEDIATO.fim) return

  const { data: eventos, error } = await admin.from('agenda_eventos').select('id, estudio_id, data').in('id', ids)
  if (error) throw new Error(error.message)
  if (!eventos?.length) return

  const [estudios, templates] = await Promise.all([getEstudios(admin), obterTemplates(admin)])
  const amanha = somarDias(hoje, 1)
  const aPartirDe = hhmm(minutos + ANTECEDENCIA_MINIMA_HOJE_MIN)

  for (const estudioId of new Set(eventos.map((e) => e.estudio_id as number))) {
    const estudio = estudios.find((e) => e.id === estudioId)
    if (!estudio || estudioFechadoEm(hoje, estudio.slug)) continue
    const diaAlvo = proximoDiaAlvoLembrete(amanha, estudio.slug)
    const destes = eventos.filter((e) => e.estudio_id === estudioId)
    const idsDestes = new Set(destes.map((e) => e.id as string))
    const dias = new Set(destes.map((e) => e.data as string))

    const envios: EnvioLembrete[] = []
    if (dias.has(hoje)) {
      const pendentes = await carregarPendentesLembrete(admin, estudio.id, hoje)
      for (const p of pendentes) {
        if (p.origem !== 'evento' || !idsDestes.has(p.id) || p.hora_inicio.slice(0, 5) < aPartirDe) continue
        envios.push({ pendente: p, texto: textoDoLembrete(p, templates, { hoje: true }) })
      }
    }
    if (dias.has(diaAlvo) && diaAlvo !== hoje) {
      const pendentes = await carregarPendentesLembrete(admin, estudio.id, diaAlvo)
      for (const p of pendentes) {
        if (p.origem !== 'evento' || !idsDestes.has(p.id)) continue
        envios.push({ pendente: p, texto: textoDoLembrete(p, templates, { naoEAmanha: diaAlvo !== amanha }) })
      }
    }
    if (envios.length > 0) await enviarLembretes(admin, estudio, envios, 1)
  }
}

// Partilhada pelo cron diário (processa todos os estúdios) e pelo
// botão "Tentar Reenvio de Lembretes Pendentes" no painel (um estúdio
// de cada vez — ver processarLembretesSmsDoEstudio).
export async function processarLembretesSms(
  admin: SupabaseClient,
  opcoes: { incluirHoje?: boolean } = {}
): Promise<ResultadoProcessamentoLembretes> {
  const amanha = dataDeAmanhaEmLisboa()
  const agora = agoraEmLisboa()
  const hoje = opcoes.incluirHoje ? { dia: agora.dia, aPartirDe: hhmm(agora.minutos + ANTECEDENCIA_MINIMA_HOJE_MIN) } : undefined
  const [estudios, templates] = await Promise.all([getEstudios(admin), obterTemplates(admin)])

  // Os estúdios ao mesmo tempo: cada um tem o seu telemóvel, e as novas
  // tentativas de um (que esperam) não atrasam o outro.
  const porEstudio: ResultadoEstudio[] = await Promise.all(
    estudios.map((estudio) => processarLembretesDoEstudio(admin, estudio, amanha, templates, TENTATIVAS_SE_OFFLINE, hoje))
  )

  return { porEstudio, gatewayOffline: porEstudio.some((r) => r.gatewayOffline) }
}

export async function processarLembretesSmsDoEstudio(
  admin: SupabaseClient,
  estudioSlug: string
): Promise<ResultadoEstudio> {
  const estudios = await getEstudios(admin)
  const estudio = estudios.find((e) => e.slug === estudioSlug)
  if (!estudio) throw new Error(`Estúdio "${estudioSlug}" não encontrado.`)

  const amanha = dataDeAmanhaEmLisboa()
  const templates = await obterTemplates(admin)
  return processarLembretesDoEstudio(admin, estudio, amanha, templates, 1)
}
