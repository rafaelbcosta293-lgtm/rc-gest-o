import type { SupabaseClient } from '@supabase/supabase-js'
import { criarLeadAutomatica, normalizarTelefoneLead } from '@/lib/data/leads'
import { hojeEmLisboa } from '@/lib/data/hoje'

// O que chega da app do cliente fora dos pedidos: as notas que o cliente
// escreve no plano de treino e os convites a amigos. A gestão vai buscar
// o que é novo e marca-o como lido na app.

export type RegistoApp = {
  id: string
  conta_id: string
  plano_id: string
  data: string
  notas: unknown
  nota_final: string | null
  concluido_em: string | null
  atualizado_em: string
}

export type NotaExercicio = { i: number; exercicio: string; nota: string }

// Só o que é texto e tem conteúdo; corta o que for demasiado longo.
export function limparNotas(notas: unknown): NotaExercicio[] {
  if (!Array.isArray(notas)) return []
  const r: NotaExercicio[] = []
  for (const n of notas.slice(0, 80)) {
    if (!n || typeof n !== 'object') continue
    const o = n as Record<string, unknown>
    const nota = typeof o.nota === 'string' ? o.nota.trim().slice(0, 500) : ''
    if (!nota || typeof o.i !== 'number' || !Number.isFinite(o.i)) continue
    r.push({ i: Math.trunc(o.i), exercicio: typeof o.exercicio === 'string' ? o.exercicio.trim().slice(0, 120) : '', nota })
  }
  return r.sort((a, b) => a.i - b.i)
}

type ContaLigada = { cliente_id: string; estudio_id: number }

export async function receberRegistos(
  admin: SupabaseClient,
  app: SupabaseClient,
  token: string,
  porConta: Map<string, ContaLigada>
): Promise<{ n: number; erro?: string }> {
  const { data, error } = await app.rpc('sync_registos_pendentes', { p_token: token })
  if (error) return { n: 0, erro: `registos: ${error.message}` }
  const registos = (data ?? []) as RegistoApp[]
  if (registos.length === 0) return { n: 0 }

  const planos = [...new Set(registos.map((r) => r.plano_id))]
  const { data: sessoes } = await admin.from('sessoes').select('id').in('id', planos)
  const existe = new Set((sessoes ?? []).map((s) => s.id as string))

  const lidos: { id: string; atualizado_em: string }[] = []
  for (const r of registos) {
    const conta = porConta.get(r.conta_id)
    if (!conta) {
      lidos.push({ id: r.id, atualizado_em: r.atualizado_em }) // conta já desligada: nada a fazer
      continue
    }
    const { error: e } = await admin.from('planos_registos_cliente').upsert({
      id: r.id,
      cliente_id: conta.cliente_id,
      estudio_id: conta.estudio_id,
      sessao_id: existe.has(r.plano_id) ? r.plano_id : null,
      data: r.data,
      notas: limparNotas(r.notas),
      nota_final: r.nota_final?.trim().slice(0, 1000) || null,
      concluido_em: r.concluido_em,
      atualizado_em: r.atualizado_em,
      recebido_em: new Date().toISOString(),
      // Mudou depois de a equipa ver: volta a aparecer como novo.
      visto_em: null,
      visto_por: null,
    })
    if (!e) lidos.push({ id: r.id, atualizado_em: r.atualizado_em })
  }
  if (lidos.length) {
    const { error: e } = await app.rpc('sync_marcar_registos', { p_token: token, p_lidos: lidos })
    if (e) return { n: lidos.length, erro: `marcar registos: ${e.message}` }
  }
  return { n: lidos.length }
}

export type ConviteApp = { id: string; conta_id: string; nome: string; telefone: string; interesse: string | null; criado_em: string }

export const ORIGEM_CONVITE = 'Member-get-member'

// Dados da lead criada a partir de um convite (a mesma criação que os
// formulários externos usam: sem duplicar telefone nem convite).
export function leadDoConvite(c: ConviteApp, quemConvida: { nome: string; estudio_id: number }) {
  const interesse = c.interesse?.trim()
  return {
    estudioId: quemConvida.estudio_id,
    nome: c.nome.trim().slice(0, 80),
    telefone: normalizarTelefoneLead(c.telefone),
    email: null,
    origem: ORIGEM_CONVITE,
    nota: `Convidado(a) pela app do cliente por ${quemConvida.nome}.${interesse ? ` Interesse: ${interesse}.` : ''}`,
    externalId: `app-convite:${c.id}`,
  }
}

export const ORIGEM_INTERESSE = 'App do cliente'

// Lead criada quando um cliente carrega em "Quero saber mais" num serviço
// que ainda não tem: entra no CRM como uma lead quente, para contactar hoje.
export function leadDoInteresse(
  pedidoId: string,
  servico: string,
  cliente: { nome: string; telefone: string | null; email: string | null; estudio_id: number },
  hoje: string
) {
  return {
    estudioId: cliente.estudio_id,
    nome: cliente.nome.trim().slice(0, 80) || 'Cliente',
    telefone: normalizarTelefoneLead(cliente.telefone),
    email: cliente.email?.trim() || null,
    origem: ORIGEM_INTERESSE,
    nota: notaDoInteresse(servico, hoje),
    externalId: `app-interesse:${pedidoId}`,
    modalidadeInteresse: servico,
    temperatura: 'Quente' as const,
    proximoContacto: hoje,
  }
}

export function notaDoInteresse(servico: string, hoje: string) {
  const [a, m, d] = hoje.split('-')
  return `Cliente atual. Pediu na app, a ${d}/${m}/${a}, para saber mais sobre ${servico}.`
}

// A pessoa já tinha uma lead em aberto com o mesmo telefone: em vez de
// criar outra, junta-se o pedido à nota dessa lead e volta a pô-la para
// contactar hoje (se não houver já um contacto marcado para antes).
export async function juntarALeadAberta(admin: SupabaseClient, leadId: string, texto: string, hoje: string): Promise<boolean> {
  const { data: lead, error } = await admin.from('leads').select('nota, proximo_contacto').eq('id', leadId).maybeSingle()
  if (error || !lead) return false
  const nota = lead.nota as string | null
  if (nota?.includes(texto)) return true
  const prox = lead.proximo_contacto as string | null
  const { error: e } = await admin
    .from('leads')
    .update({
      nota: nota ? `${nota}\n${texto}` : texto,
      ...(!prox || prox > hoje ? { proximo_contacto: hoje } : {}),
    })
    .eq('id', leadId)
  return !e
}

export async function receberConvites(
  admin: SupabaseClient,
  app: SupabaseClient,
  token: string,
  porConta: Map<string, ContaLigada>
): Promise<{ n: number; erro?: string }> {
  const { data, error } = await app.rpc('sync_convites_pendentes', { p_token: token })
  if (error) return { n: 0, erro: `convites: ${error.message}` }
  const convites = (data ?? []) as ConviteApp[]
  if (convites.length === 0) return { n: 0 }

  const clientesIds = [...new Set(convites.map((c) => porConta.get(c.conta_id)?.cliente_id).filter((x): x is string => !!x))]
  const { data: clientes } = clientesIds.length ? await admin.from('clientes').select('id, nome').in('id', clientesIds) : { data: [] }
  const nomeCliente = new Map((clientes ?? []).map((c) => [c.id as string, c.nome as string]))

  const lidos: string[] = []
  for (const c of convites) {
    const conta = porConta.get(c.conta_id)
    if (!conta) {
      lidos.push(c.id)
      continue
    }
    const dados = leadDoConvite(c, { nome: nomeCliente.get(conta.cliente_id) ?? 'um cliente', estudio_id: conta.estudio_id })
    const r = await criarLeadAutomatica(admin, dados)
    if (!('ok' in r)) continue
    // O amigo já era uma lead em aberto: o convite fica escrito na nota dela.
    if (r.duplicado && !(await juntarALeadAberta(admin, r.id, dados.nota, hojeEmLisboa()))) continue
    lidos.push(c.id)
  }
  if (lidos.length) {
    const { error: e } = await app.rpc('sync_marcar_convites', { p_token: token, p_ids: lidos })
    if (e) return { n: lidos.length, erro: `marcar convites: ${e.message}` }
  }
  return { n: lidos.length }
}
