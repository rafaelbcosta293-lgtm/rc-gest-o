import type { SupabaseClient } from '@supabase/supabase-js'
import { primeiroNomeExibicao } from '@/lib/data/clientes'
import { agoraEmLisboa, JANELA_ENVIO_IMEDIATO, nomeDiaSemana } from '@/lib/data/lembretesSms'
import { instanteLisboa } from './tempo'

// Avisos ao cliente (horário alterado, ganhou lugar na lista de espera).
// Nascem na base de dados da gestão (gatilhos em aulas e agenda_eventos,
// ver supabase/migrations/20261217100000_…) e aparecem no "Hoje" da app
// até o cliente responder. Se não responder a tempo, sai um SMS — só
// quando o Rafael ligar o envio (config "app_avisos_sms" = "ligado")
// depois de aprovar o texto.

export type AvisoGestao = {
  id: string
  cliente_id: string
  estudio_id: number
  tipo: 'horario_alterado' | 'lugar_lista_espera'
  alvo_tipo: 'aula' | 'treino'
  alvo_id: string
  titulo: string
  data_antes: string | null
  hora_antes: string | null
  data: string
  hora: string
  criado_em: string
  atualizado_em: string
}

export type AvisoApp = {
  id: string
  tipo: AvisoGestao['tipo']
  alvo_tipo: AvisoGestao['alvo_tipo']
  alvo_id: string
  titulo: string
  data_antes: string | null
  hora_antes: string | null
  data: string
  hora: string
  criado_em: string
}

const hhmm = (h: string | null) => (h ? h.slice(0, 5) : null)

// Só os que ainda interessam: por responder e de marcações que não passaram.
export function montarAvisosApp(avisos: AvisoGestao[], agora: Date): AvisoApp[] {
  return avisos
    .filter((a) => instanteLisboa(a.data, a.hora) > agora)
    .map((a) => ({
      id: a.id,
      tipo: a.tipo,
      alvo_tipo: a.alvo_tipo,
      alvo_id: a.alvo_id,
      titulo: a.titulo,
      data_antes: a.data_antes,
      hora_antes: hhmm(a.hora_antes),
      data: a.data,
      hora: hhmm(a.hora)!,
      criado_em: a.criado_em,
    }))
    .sort((x, y) => (x.data + x.hora).localeCompare(y.data + y.hora) || x.id.localeCompare(y.id))
}

// Posição de cada cliente nas listas de espera (pela ordem de entrada).
export type EntradaEspera = { aula_id: string; cliente_id: string; criado_em: string }
export function posicoesNaEspera(entradas: EntradaEspera[], clienteId: string): { aula_id: string; posicao: number }[] {
  const porAula = new Map<string, EntradaEspera[]>()
  for (const e of entradas) porAula.set(e.aula_id, [...(porAula.get(e.aula_id) ?? []), e])
  const r: { aula_id: string; posicao: number }[] = []
  for (const [aula, lista] of porAula) {
    const ordem = [...lista].sort((a, b) => a.criado_em.localeCompare(b.criado_em) || a.cliente_id.localeCompare(b.cliente_id))
    const i = ordem.findIndex((e) => e.cliente_id === clienteId)
    if (i >= 0) r.push({ aula_id: aula, posicao: i + 1 })
  }
  return r.sort((a, b) => a.aula_id.localeCompare(b.aula_id))
}

// ---------------------------------------------------------------------
// SMS de recurso (só para aulas: os treinos individuais mudam-se
// combinados com o cliente, e o lembrete da Agenda já sai com a hora nova).

export const CHAVE_SMS_LIGADO = 'app_avisos_sms'
export const ESPERA_RESPOSTA_MIN = 120
// Sem conta na app, ou com a aula em cima: não vale a pena esperar tanto.
export const ESPERA_SEM_APP_MIN = 10
export const ESPERA_AULA_PROXIMA_MIN = 15
export const AULA_PROXIMA_HORAS = 3

export const TEXTO_SMS_HORARIO =
  'Olá {nome}! A sua aula de {servico} de {dia_semana}, dia {dia_mes}, mudou de horário: passa a ser às {hora} (em vez das {hora_antes}). ' +
  'Se não puder vir, avise-nos.\n\nCom os melhores cumprimentos,\nA equipa RC Private Fitness Studio'
export const TEXTO_SMS_LUGAR =
  'Olá {nome}! Vagou um lugar na aula de {servico} de {dia_semana}, dia {dia_mes}, às {hora}, e o lugar já é seu. ' +
  'Se afinal não puder vir, avise-nos.\n\nCom os melhores cumprimentos,\nA equipa RC Private Fitness Studio'

export function textoSmsAviso(a: Pick<AvisoGestao, 'tipo' | 'titulo' | 'data' | 'hora' | 'hora_antes'>, nome: string): string {
  const [, , d] = a.data.split('-')
  const molde = a.tipo === 'lugar_lista_espera' || !a.hora_antes ? TEXTO_SMS_LUGAR : TEXTO_SMS_HORARIO
  return molde
    .replace('{nome}', nome)
    .replace('{servico}', a.titulo)
    .replace('{dia_semana}', nomeDiaSemana(a.data))
    .replace('{dia_mes}', String(Number(d)))
    .replace('{hora}', hhmm(a.hora)!)
    .replace('{hora_antes}', hhmm(a.hora_antes) ?? '')
}

// Pode sair SMS agora? Entre as 8:00 e as 21:30, nunca ao domingo.
export function horaDeEnviarSms(agora: Date): boolean {
  const { dia, minutos } = agoraEmLisboa(agora)
  if (new Date(`${dia}T00:00:00Z`).getUTCDay() === 0) return false
  return minutos >= JANELA_ENVIO_IMEDIATO.inicio && minutos <= JANELA_ENVIO_IMEDIATO.fim
}

export function avisoPrecisaSms(
  a: Pick<AvisoGestao, 'alvo_tipo' | 'data' | 'hora' | 'atualizado_em'>,
  temApp: boolean,
  agora: Date
): boolean {
  if (a.alvo_tipo !== 'aula') return false
  const inicio = instanteLisboa(a.data, a.hora).getTime()
  if (inicio <= agora.getTime()) return false
  const passou = (agora.getTime() - new Date(a.atualizado_em).getTime()) / 60_000
  if (!temApp) return passou >= ESPERA_SEM_APP_MIN
  if (inicio - agora.getTime() <= AULA_PROXIMA_HORAS * 3600_000) return passou >= ESPERA_AULA_PROXIMA_MIN
  return passou >= ESPERA_RESPOSTA_MIN
}

// Põe na fila de SMS os avisos que ficaram sem resposta. Devolve quantos.
export async function enviarSmsDosAvisos(admin: SupabaseClient, agora = new Date()): Promise<number> {
  if (!horaDeEnviarSms(agora)) return 0
  const { data: cfg } = await admin.from('config').select('valor').eq('chave', CHAVE_SMS_LIGADO).maybeSingle()
  if ((cfg?.valor as string | undefined)?.trim().toLowerCase() !== 'ligado') return 0

  const hoje = agoraEmLisboa(agora).dia
  const { data } = await admin
    .from('app_clientes_avisos')
    .select('id, cliente_id, estudio_id, tipo, alvo_tipo, alvo_id, titulo, data_antes, hora_antes, data, hora, criado_em, atualizado_em')
    .is('respondido_em', null)
    .is('sms_em', null)
    .eq('alvo_tipo', 'aula')
    .gte('data', hoje)
    .limit(200)
  const avisos = (data ?? []) as AvisoGestao[]
  if (avisos.length === 0) return 0

  const ids = [...new Set(avisos.map((a) => a.cliente_id))]
  const [{ data: clientes }, { data: contas }, { data: inscricoes }] = await Promise.all([
    admin.from('clientes').select('id, nome, nome_preferido, telefone').in('id', ids),
    admin.from('app_clientes_contas').select('cliente_id, ativada_em').in('cliente_id', ids).eq('ativa', true),
    admin.from('aulas_inscricoes').select('aula_id, cliente_id').in('aula_id', [...new Set(avisos.map((a) => a.alvo_id))]).eq('estado', 'Inscrito'),
  ])
  const porCliente = new Map((clientes ?? []).map((c) => [c.id as string, c]))
  const comApp = new Set((contas ?? []).filter((c) => c.ativada_em).map((c) => c.cliente_id as string))
  const inscrito = new Set((inscricoes ?? []).map((i) => `${i.aula_id}:${i.cliente_id}`))

  let n = 0
  for (const a of avisos) {
    if (!avisoPrecisaSms(a, comApp.has(a.cliente_id), agora)) continue
    // Já não está na aula (cancelou por outro lado): o aviso não serve.
    if (!inscrito.has(`${a.alvo_id}:${a.cliente_id}`)) {
      await admin.from('app_clientes_avisos').update({ sms_em: agora.toISOString(), sms_estado: 'já não inscrito' }).eq('id', a.id).is('sms_em', null)
      continue
    }
    const c = porCliente.get(a.cliente_id)
    const telefone = (c?.telefone as string | null)?.trim()
    if (!c || !telefone) {
      await admin.from('app_clientes_avisos').update({ sms_em: agora.toISOString(), sms_estado: 'sem telefone' }).eq('id', a.id).is('sms_em', null)
      continue
    }
    // Marca primeiro (só uma passagem fica com ele), depois põe na fila.
    const { data: marcado } = await admin
      .from('app_clientes_avisos')
      .update({ sms_em: agora.toISOString(), sms_estado: 'na fila' })
      .eq('id', a.id)
      .is('sms_em', null)
      .select('id')
    if (!marcado?.length) continue
    const nome = primeiroNomeExibicao(c.nome as string, c.nome_preferido as string | null)
    const { error } = await admin.from('sms_avulsos').insert({
      estudio_id: a.estudio_id,
      lote: 'avisos-app',
      destinatario: c.nome as string,
      telefone,
      texto: textoSmsAviso(a, nome),
    })
    if (error) await admin.from('app_clientes_avisos').update({ sms_estado: `erro: ${error.message}`.slice(0, 200) }).eq('id', a.id)
    else n++
  }
  return n
}
