import type { SupabaseClient } from '@supabase/supabase-js'

// Leads do dia (Coordenação): o que fazer hoje com cada lead, com as
// mesmas regras do relatório das 8:14 que o dono recebe, e a mensagem
// pronta para cada uma. A coordenadora trata ou passa a um instrutor
// (fica como tarefa dele). Quando se regista um contacto, a lead sai de
// "Por fazer".

export const ACOES_LEADS = [
  { id: 'fechar', titulo: 'Fechar quem já fez a experimental', dica: 'Ligar hoje' },
  { id: 'primeiro', titulo: 'Primeiro contacto', dica: 'Ligar ou mandar mensagem' },
  { id: 'combinado', titulo: 'Contacto combinado para hoje', dica: 'Voltar a ligar' },
  { id: 'registar', titulo: 'Registar se veio à experimental', dica: 'Só na gestão, sem mensagem' },
  { id: 'ultima', titulo: 'Última tentativa', dica: '4 ou mais tentativas, nunca atendeu' },
  { id: 'remarcar', titulo: 'Remarcar quem faltou à experimental', dica: 'Mensagem para remarcar' },
  { id: 'parada', titulo: 'Paradas há mais de uma semana', dica: 'Mensagem de seguimento' },
] as const
export type AcaoLead = (typeof ACOES_LEADS)[number]['id']

export type LeadParaAcao = {
  estado: string
  temperatura: string | null
  objetivo: string | null
  proximoContacto: string | null
  visitaData: string | null
  tentativas: number
  comSucesso: number
  ultimoContacto: string | null
  mudouEm: string | null
  entrouEm: string
}

// A ação de hoje (ou nenhuma). A ordem é a da prioridade.
export function acaoDaLead(l: LeadParaAcao, hoje: string): AcaoLead | null {
  if (l.proximoContacto && l.proximoContacto > hoje) return null
  const dias = diasEntre(l.ultimoContacto ?? l.entrouEm, hoje)
  if ((l.estado === 'Experimental realizada' || l.estado === 'Proposta / Em decisão') && dias >= 3) return 'fechar'
  if (l.estado === 'Nova' && l.tentativas === 0) return 'primeiro'
  if (l.proximoContacto && l.proximoContacto <= hoje) return 'combinado'
  if (l.estado === 'Falhou a experimental' && (!l.ultimoContacto || !l.mudouEm || l.ultimoContacto < l.mudouEm)) return 'remarcar'
  if (l.estado === 'Experimental agendada' && l.visitaData && l.visitaData < hoje) return 'registar'
  if (l.estado === 'Contactada' && dias >= 7) return l.tentativas >= 4 && l.comSucesso === 0 ? 'ultima' : 'parada'
  return null
}

export function diasEntre(de: string, ate: string): number {
  return Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86_400_000)
}

// "•Nanda Vitória•" → "Nanda"; "carolina damasio" → "Carolina".
export function primeiroNome(nome: string): string {
  const palavra = nome.replace(/[^\p{L}\s'-]/gu, ' ').trim().split(/\s+/)[0] ?? ''
  if (!palavra) return ''
  return palavra.charAt(0).toUpperCase() + palavra.slice(1).toLowerCase()
}

// A mensagem pronta (as mesmas do relatório da manhã). Nada de preços,
// datas ou horários inventados: só o primeiro nome, o objetivo que a
// pessoa indicou e o que ficou combinado.
export function mensagemDaAcao(
  acao: AcaoLead,
  lead: { nome: string; estado: string; objetivo: string | null; diasSemContacto: number },
  estudio: string
): string | null {
  const ola = `Olá ${primeiroNome(lead.nome)},`
  const fim = `RC Private Fitness Studio ${estudio}`
  const objetivo = lead.objetivo?.trim() ? ` para ${minusculaInicial(lead.objetivo.trim())}` : ''
  switch (acao) {
    case 'fechar':
      return lead.estado === 'Proposta / Em decisão'
        ? `${ola} queríamos saber se já teve oportunidade de pensar na proposta de que falámos no estúdio. Diga-nos qual é a melhor altura para falarmos e esclarecemos o que precisar. ${fim}`
        : `${ola} esperamos que tenha gostado da sua sessão experimental. Gostávamos de saber como se sentiu e se quer avançar com os treinos${objetivo}. Qual é a melhor altura para falarmos? ${fim}`
    case 'primeiro':
      return `${ola} obrigado pelo seu contacto${lead.diasSemContacto >= 3 ? ' e desculpe a demora na resposta' : ''}. Gostávamos de perceber o que procura e mostrar-lhe como trabalhamos. Qual é a melhor altura para lhe ligarmos? ${fim}`
    case 'combinado':
      return `${ola} como combinado, voltamos a entrar em contacto consigo. Continua com interesse em conhecer o estúdio? Diga-nos qual é a melhor altura para lhe ligarmos. ${fim}`
    case 'remarcar':
      return `${ola} sentimos a sua falta na sessão experimental. Se ainda tiver interesse, remarcamos com todo o gosto. Diga-nos qual é a melhor altura para si. ${fim}`
    case 'parada':
      return `${ola} tentámos falar consigo e não conseguimos. Continua com interesse em conhecer o estúdio? Diga-nos qual é a melhor altura para lhe ligarmos. ${fim}`
    case 'ultima':
      return `${ola} tentámos falar consigo várias vezes sem conseguir. Se ainda tiver interesse em conhecer o estúdio, responda a esta mensagem e nós ligamos-lhe. ${fim}`
    case 'registar':
      return null
  }
}

function minusculaInicial(t: string) {
  // "Perda de peso" → "perda de peso"; siglas ("TRX") ficam.
  return /^[A-ZÀ-Ý][a-zà-ÿ]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t
}

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const diaCurto = (iso: string) => `${Number(iso.slice(8, 10))} ${MESES_CURTOS[Number(iso.slice(5, 7)) - 1]}`

// O porquê, em poucas palavras ("5 tentativas · 22 dias").
export function motivoDaAcao(acao: AcaoLead, l: LeadParaAcao & { ultimoResultado: string | null }, hoje: string): string {
  const dias = diasEntre(l.ultimoContacto ?? l.entrouEm, hoje)
  const semContacto = `${dias} ${dias === 1 ? 'dia' : 'dias'} sem contacto`
  switch (acao) {
    case 'fechar':
      return l.estado === 'Proposta / Em decisão'
        ? `em decisão · ${semContacto}`
        : `${l.visitaData ? `experimental a ${diaCurto(l.visitaData)}` : 'fez a experimental'} · ${semContacto}`
    case 'primeiro': {
      const d = diasEntre(l.entrouEm, hoje)
      return d <= 0 ? 'entrou hoje' : d === 1 ? 'entrou ontem' : `entrou há ${d} dias · ninguém falou ainda`
    }
    case 'combinado':
      return l.ultimoResultado ? `último contacto: ${l.ultimoResultado.trim().replace(/\.$/, '').toLowerCase()}` : 'contacto marcado para hoje'
    case 'registar':
      return l.visitaData ? `experimental a ${diaCurto(l.visitaData)}` : 'experimental já passou'
    case 'ultima':
      return `${l.tentativas} tentativas, nunca atendeu · ${dias} dias`
    case 'remarcar':
      return l.ultimoContacto ? `faltou · ${semContacto}` : 'faltou · ninguém voltou a falar'
    case 'parada':
      return `${l.tentativas} ${l.tentativas === 1 ? 'tentativa' : 'tentativas'} · ${semContacto}`
  }
}

export type ItemLeadsDoDia = {
  leadId: string
  estudioId: number
  estudioSlug: string
  estudioNome: string
  nome: string
  temperatura: string | null
  acao: AcaoLead
  motivo: string
  diasSemContacto: number
  mensagem: string | null
  // Passada hoje a um instrutor.
  passadaA: { nome: string; hora: string; feita: boolean } | null
}

export type FeitaHoje = { leadId: string; estudioSlug: string; estudioNome: string; nome: string; resultado: string; quem: string | null }

type Um<T> = T | T[] | null
const um = <T,>(v: Um<T>): T | null => (Array.isArray(v) ? (v[0] ?? null) : v)

export const ORIGEM_TAREFA_LEADS = 'leads-do-dia'

export async function carregarLeadsDoDia(
  db: SupabaseClient,
  estudios: { id: number; slug: string; nome: string }[],
  hoje: string
): Promise<{ porFazer: ItemLeadsDoDia[]; comInstrutores: ItemLeadsDoDia[]; feitasHoje: FeitaHoje[] }> {
  if (estudios.length === 0) return { porFazer: [], comInstrutores: [], feitasHoje: [] }
  const ids = estudios.map((e) => e.id)
  const estudioDe = new Map(estudios.map((e) => [e.id, e]))

  const { data: leads, error } = await db
    .from('leads')
    .select('id, estudio_id, nome, estado, temperatura, objetivo, proximo_contacto, visita_data, criado_em')
    .in('estudio_id', ids)
    .not('estado', 'in', '("Ganha","Perdida")')
  if (error) throw new Error(error.message)
  const idsLeads = (leads ?? []).map((l) => l.id as string)

  const contactos: { lead_id: string; data: string; resultado: string | null; sucesso: boolean; criado_em: string; quem: Um<{ nome: string }>; feito: Um<{ nome: string }> }[] = []
  const historico: { lead_id: string; criado_em: string }[] = []
  const tarefas: { origem_id: string; criado_em: string; concluida_em: string | null; responsavel: Um<{ nome: string }> }[] = []
  for (let i = 0; i < idsLeads.length; i += 100) {
    const bloco = idsLeads.slice(i, i + 100)
    const [c, h, t] = await Promise.all([
      db
        .from('lead_contactos')
        .select('lead_id, data, resultado, sucesso, criado_em, quem:perfis!lead_contactos_quem_fez_fkey(nome), feito:perfis!lead_contactos_feito_por_fkey(nome)')
        .in('lead_id', bloco),
      db.from('lead_stage_history').select('lead_id, criado_em').in('lead_id', bloco),
      db
        .from('tarefas')
        .select('origem_id, criado_em, concluida_em, responsavel:perfis!tarefas_responsavel_id_fkey(nome)')
        .eq('origem', ORIGEM_TAREFA_LEADS)
        .in('origem_id', bloco.map((id) => `${id}:${hoje}`)),
    ])
    if (c.error) throw new Error(c.error.message)
    if (h.error) throw new Error(h.error.message)
    if (t.error) throw new Error(t.error.message)
    contactos.push(...((c.data ?? []) as unknown as typeof contactos))
    historico.push(...((h.data ?? []) as typeof historico))
    tarefas.push(...((t.data ?? []) as unknown as typeof tarefas))
  }

  const diaLisboa = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Europe/Lisbon' })
  const contactosDe = new Map<string, typeof contactos>()
  for (const c of contactos) contactosDe.set(c.lead_id, [...(contactosDe.get(c.lead_id) ?? []), c])
  const mudouEm = new Map<string, string>()
  for (const h of historico) {
    const d = diaLisboa(h.criado_em)
    if (!mudouEm.has(h.lead_id) || d > mudouEm.get(h.lead_id)!) mudouEm.set(h.lead_id, d)
  }
  const tarefaDe = new Map(tarefas.map((t) => [t.origem_id.split(':')[0], t]))

  const porFazer: ItemLeadsDoDia[] = []
  const comInstrutores: ItemLeadsDoDia[] = []
  const feitasHoje: FeitaHoje[] = []
  for (const l of leads ?? []) {
    const estudio = estudioDe.get(l.estudio_id as number)
    if (!estudio) continue
    const cs = (contactosDe.get(l.id as string) ?? []).sort((a, b) => a.data.localeCompare(b.data) || a.criado_em.localeCompare(b.criado_em))
    const ultimo = cs[cs.length - 1] ?? null
    const contactadaHoje = cs.some((c) => c.data === hoje)
    if (contactadaHoje && ultimo) {
      feitasHoje.push({
        leadId: l.id as string,
        estudioSlug: estudio.slug,
        estudioNome: estudio.nome,
        nome: l.nome as string,
        resultado: ultimo.resultado ?? 'Contacto registado',
        quem: um(ultimo.quem)?.nome ?? um(ultimo.feito)?.nome ?? null,
      })
    }
    // O que já se fez hoje sai da lista: só volta amanhã, se ainda for preciso.
    const dados: LeadParaAcao & { ultimoResultado: string | null } = {
      estado: l.estado as string,
      temperatura: (l.temperatura as string | null) ?? null,
      objetivo: (l.objetivo as string | null) ?? null,
      proximoContacto: (l.proximo_contacto as string | null) ?? null,
      visitaData: (l.visita_data as string | null) ?? null,
      tentativas: cs.length,
      comSucesso: cs.filter((c) => c.sucesso).length,
      ultimoContacto: ultimo?.data ?? null,
      mudouEm: mudouEm.get(l.id as string) ?? null,
      entrouEm: diaLisboa(l.criado_em as string),
      ultimoResultado: ultimo?.resultado ?? null,
    }
    // Para decidir a ação usa-se o estado de ontem (contactos até ontem):
    // assim uma lead contactada hoje não aparece noutro grupo, sai.
    if (contactadaHoje) continue
    const acao = acaoDaLead(dados, hoje)
    if (!acao) continue
    const tarefa = tarefaDe.get(l.id as string)
    const item: ItemLeadsDoDia = {
      leadId: l.id as string,
      estudioId: estudio.id,
      estudioSlug: estudio.slug,
      estudioNome: estudio.nome,
      nome: l.nome as string,
      temperatura: dados.temperatura,
      acao,
      motivo: motivoDaAcao(acao, dados, hoje),
      diasSemContacto: diasEntre(dados.ultimoContacto ?? dados.entrouEm, hoje),
      mensagem: mensagemDaAcao(acao, { nome: l.nome as string, estado: dados.estado, objetivo: dados.objetivo, diasSemContacto: diasEntre(dados.ultimoContacto ?? dados.entrouEm, hoje) }, estudio.nome),
      passadaA: tarefa
        ? {
            nome: um(tarefa.responsavel)?.nome ?? 'instrutor',
            hora: new Date(tarefa.criado_em).toLocaleTimeString('pt-PT', { timeZone: 'Europe/Lisbon', hour: '2-digit', minute: '2-digit' }),
            feita: !!tarefa.concluida_em,
          }
        : null,
    }
    ;(item.passadaA ? comInstrutores : porFazer).push(item)
  }

  const ordemAcao = (a: AcaoLead) => ACOES_LEADS.findIndex((x) => x.id === a)
  const ordemTemp = (t: string | null) => (t === 'Quente' ? 0 : t === 'Morna' ? 1 : 2)
  const ordenar = (a: ItemLeadsDoDia, b: ItemLeadsDoDia) =>
    ordemAcao(a.acao) - ordemAcao(b.acao) || ordemTemp(a.temperatura) - ordemTemp(b.temperatura) || a.nome.localeCompare(b.nome, 'pt')
  return { porFazer: porFazer.sort(ordenar), comInstrutores: comInstrutores.sort(ordenar), feitasHoje }
}
