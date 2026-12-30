import type { SupabaseClient } from '@supabase/supabase-js'
import { carregarLeadsDoDia, ACOES_LEADS, type ItemLeadsDoDia } from './leadsDoDia'

// O resumo da manhã e o acompanhamento das leads, na Visão geral da
// Administração (pedido do Rafael a 30 dez 2026: os relatórios que vinham
// pelo Claude Code passam a estar na app). Contas iguais às das tarefas
// agendadas que os faziam.

type Estudio = { id: number; slug: string; nome: string }

export type ResumoEstudio = {
  estudio: Estudio
  treinos: number
  semInstrutor: number
  experimentais: { hora: string; nome: string }[]
  avaliacoes: number
  aulas: number
  leadsNovas: number
  pedidosApp: number
  tarefasAtrasadas: number
  pagamentosEmAtraso: number
}

export type AcompanhamentoLeads = {
  tratadasOntem: number
  tratadasHoje: number
  porTratar: number
  comInstrutores: number
  porEstudio: { estudio: Estudio; porTratar: number }[]
  prioridades: (ItemLeadsDoDia & { titulo: string })[]
  esquecidas: number
}

const DIAS_ESQUECIDA = 30

export function diaAnterior(dia: string): string {
  const d = new Date(`${dia}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

const diaLisboa = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Europe/Lisbon' })

// Um treino de grupo conta uma vez (as linhas do mesmo grupo_id).
export function resumirAgenda(
  eventos: { id: string; grupo_id: string | null; tipo: string; pt_id: string | null; hora_inicio: string | null; titulo: string | null }[]
) {
  const treinos = new Set<string>()
  const semInstrutor = new Set<string>()
  const experimentais: { hora: string; nome: string }[] = []
  let avaliacoes = 0
  for (const e of eventos) {
    const chave = e.grupo_id ?? e.id
    if (e.tipo === 'Treino') {
      treinos.add(chave)
      if (!e.pt_id) semInstrutor.add(chave)
    } else if (e.tipo === 'Sessão experimental') {
      experimentais.push({ hora: (e.hora_inicio ?? '').slice(0, 5), nome: e.titulo?.trim() || 'Sem nome' })
    } else if (e.tipo === 'Avaliação') {
      avaliacoes++
    }
  }
  experimentais.sort((a, b) => a.hora.localeCompare(b.hora))
  return { treinos: treinos.size, semInstrutor: semInstrutor.size, experimentais, avaliacoes }
}

export async function carregarResumoDoDia(db: SupabaseClient, estudios: Estudio[], hoje: string): Promise<ResumoEstudio[]> {
  if (estudios.length === 0) return []
  const ids = estudios.map((e) => e.id)
  const ontem = diaAnterior(hoje)
  const [eventos, aulas, leads, pedidos, tarefas, ...atrasos] = await Promise.all([
    db
      .from('agenda_eventos')
      .select('id, estudio_id, grupo_id, tipo, pt_id, hora_inicio, titulo')
      .in('estudio_id', ids)
      .eq('data', hoje)
      .neq('estado', 'Cancelado')
      .limit(2000),
    db.from('aulas').select('estudio_id, estado').in('estudio_id', ids).eq('data', hoje),
    // Margem de um dia para trás em UTC; o dia certo vê-se em Lisboa.
    db.from('leads').select('estudio_id, criado_em').in('estudio_id', ids).gte('criado_em', `${diaAnterior(ontem)}T00:00:00Z`),
    db.from('app_clientes_pedidos').select('estudio_id').in('estudio_id', ids).is('tratado_em', null),
    db.from('tarefas').select('estudio_id').in('estudio_id', ids).is('concluida_em', null).lt('prazo', hoje),
    ...estudios.map((e) => db.rpc('contar_pagamentos_em_atraso', { p_estudio: e.id })),
  ])
  for (const r of [eventos, aulas, leads, pedidos, tarefas]) if (r.error) throw new Error(r.error.message)
  const contar = <T extends { estudio_id: number }>(linhas: T[] | null, id: number, filtro: (l: T) => boolean = () => true) =>
    (linhas ?? []).filter((l) => l.estudio_id === id && filtro(l)).length

  return estudios.map((estudio, i) => ({
    estudio,
    ...resumirAgenda((eventos.data ?? []).filter((e) => e.estudio_id === estudio.id)),
    aulas: contar(aulas.data, estudio.id, (a) => !String(a.estado ?? '').toLowerCase().startsWith('cancel')),
    leadsNovas: contar(leads.data, estudio.id, (l) => diaLisboa(l.criado_em) >= ontem),
    pedidosApp: contar(pedidos.data, estudio.id),
    tarefasAtrasadas: contar(tarefas.data, estudio.id),
    pagamentosEmAtraso: Number(atrasos[i]?.data ?? 0) || 0,
  }))
}

export async function carregarAcompanhamentoLeads(db: SupabaseClient, estudios: Estudio[], hoje: string): Promise<AcompanhamentoLeads> {
  const ontem = diaAnterior(hoje)
  const [doDia, contactosOntem] = await Promise.all([
    carregarLeadsDoDia(db, estudios, hoje),
    db
      .from('lead_contactos')
      .select('lead_id, lead:leads!inner(estudio_id)')
      .eq('data', ontem)
      .in('lead.estudio_id', estudios.map((e) => e.id))
      .limit(2000),
  ])
  if (contactosOntem.error) throw new Error(contactosOntem.error.message)
  const titulo = (acao: string) => ACOES_LEADS.find((a) => a.id === acao)?.titulo ?? ''
  return {
    tratadasOntem: new Set((contactosOntem.data ?? []).map((c) => c.lead_id as string)).size,
    tratadasHoje: doDia.feitasHoje.length,
    porTratar: doDia.porFazer.length,
    comInstrutores: doDia.comInstrutores.filter((i) => !i.passadaA?.feita).length,
    porEstudio: estudios.map((estudio) => ({ estudio, porTratar: doDia.porFazer.filter((i) => i.estudioId === estudio.id).length })),
    // A lista já vem por prioridade (ação, depois Quente/Morna/Fria).
    prioridades: doDia.porFazer.slice(0, 3).map((i) => ({ ...i, titulo: titulo(i.acao) })),
    esquecidas: doDia.porFazer.filter((i) => i.diasSemContacto > DIAS_ESQUECIDA).length,
  }
}
