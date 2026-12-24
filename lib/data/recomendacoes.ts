import type { SupabaseClient } from '@supabase/supabase-js'
import { diasEntre, primeiroNome } from './leadsDoDia'
import { canalDaOrigem } from './relatorioComercial'

// Recomendações (Coordenação): a que clientes vale a pena pedir hoje uma
// recomendação. Os clientes novos vêm sobretudo daí, e pede-se a quem está
// a treinar bem, uma vez de três em três meses no máximo.
//
// O pedido fica no histórico do cliente ("activities", tipo WhatsApp) com
// `metadados.recomendacao`: 'pedida' ou 'nao_pedir'.

export const MIN_TREINOS_30_DIAS = 4
export const MIN_DIAS_DE_CASA = 60
export const DIAS_ENTRE_PEDIDOS = 90
export const DIAS_A_ESPERA = 30
export const ORIGEM_RECOMENDACAO = 'Member-get-member'

export type ClienteParaPedir = {
  // Início do contrato ou, sem ele, o dia em que a ficha foi criada.
  desde: string
  treinos30: number
  avaliadoEm: string | null
  pedidaEm: string | null
  naoPedir: boolean
}

export function podePedir(c: ClienteParaPedir, hoje: string): boolean {
  if (c.naoPedir) return false
  if (c.pedidaEm && diasEntre(c.pedidaEm, hoje) < DIAS_ENTRE_PEDIDOS) return false
  return c.treinos30 >= MIN_TREINOS_30_DIAS && diasEntre(c.desde, hoje) >= MIN_DIAS_DE_CASA
}

// Uma avaliação física feita há pouco é a melhor altura.
export function avaliacaoRecente(c: Pick<ClienteParaPedir, 'avaliadoEm'>, hoje: string): boolean {
  if (!c.avaliadoEm) return false
  const dias = diasEntre(c.avaliadoEm, hoje)
  return dias >= 0 && dias <= 30
}

export function motivoDoPedido(c: ClienteParaPedir, inicioConhecido: boolean, hoje: string): string {
  const partes = [`${c.treinos30} treinos em 30 dias`]
  if (avaliacaoRecente(c, hoje)) partes.push('avaliação física recente')
  if (inicioConhecido) {
    const meses = Math.floor(diasEntre(c.desde, hoje) / 30.44)
    const anos = Math.floor(meses / 12)
    partes.push(anos >= 1 ? `cliente há ${anos} ${anos === 1 ? 'ano' : 'anos'}` : `cliente há ${meses} ${meses === 1 ? 'mês' : 'meses'}`)
  }
  return partes.join(' · ')
}

// Sem ofertas nem descontos: só o que é sempre verdade. É o cliente que
// fala com o amigo, para ninguém ser contactado sem saber.
export function mensagemDoPedido(nome: string, estudio: string): string {
  return `Olá ${primeiroNome(nome)}, é um gosto acompanhar os seus treinos. Se conhecer alguém que também gostasse de treinar connosco, fale-lhe de nós. Se a pessoa quiser, envie-nos o nome e o contacto dela e combinamos uma sessão experimental. Obrigado pela confiança! RC Private Fitness Studio ${estudio}`
}

export function numeroWhatsapp(telefone: string): string {
  const digitos = telefone.replace(/\D/g, '').replace(/^00/, '')
  return /^9\d{8}$/.test(digitos) ? `351${digitos}` : digitos
}

export type ItemRecomendacao = {
  clienteId: string
  estudioId: number
  estudioSlug: string
  estudioNome: string
  nome: string
  motivo: string
  mensagem: string
  whatsapp: string | null
  pedidaEm: string | null
}

export type DadosRecomendacoes = {
  porPedir: ItemRecomendacao[]
  aEspera: ItemRecomendacao[]
  numeros: { pedidos: number; leads: number; ganhas: number }
}

function somarDias(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export async function carregarRecomendacoes(
  db: SupabaseClient,
  estudios: { id: number; slug: string; nome: string }[],
  hoje: string
): Promise<DadosRecomendacoes> {
  const vazio: DadosRecomendacoes = { porPedir: [], aEspera: [], numeros: { pedidos: 0, leads: 0, ganhas: 0 } }
  if (estudios.length === 0) return vazio
  const ids = estudios.map((e) => e.id)
  const estudioDe = new Map(estudios.map((e) => [e.id, e]))
  const ha90 = somarDias(hoje, -DIAS_ENTRE_PEDIDOS)

  const [cli, leads] = await Promise.all([
    db.from('clientes').select('id, estudio_id, nome, telefone, inicio_contrato, criado_em').in('estudio_id', ids).eq('estado', 'Ativo').eq('teste', false),
    db.from('leads').select('origem, estado').in('estudio_id', ids).gte('entrada', ha90),
  ])
  if (cli.error) throw new Error(cli.error.message)
  if (leads.error) throw new Error(leads.error.message)
  const clientes = cli.data ?? []

  const diasDe = new Map<string, Set<string>>()
  const avaliadoEm = new Map<string, string>()
  const pedidos: { cliente_id: string; criado_em: string; recomendacao: string }[] = []
  // Em blocos: uma resposta da base de dados traz no máximo 1000 linhas.
  const blocos: string[][] = []
  for (let i = 0; i < clientes.length; i += 30) blocos.push(clientes.slice(i, i + 30).map((c) => c.id as string))
  await Promise.all(
    blocos.map(async (bloco) => {
      const [p, a, r] = await Promise.all([
        db.from('presencas').select('cliente_id, data').in('cliente_id', bloco).eq('estado', 'Presente').gt('data', somarDias(hoje, -30)).lte('data', hoje),
        db.from('avaliacoes').select('cliente_id, data').in('cliente_id', bloco).gte('data', somarDias(hoje, -30)).lte('data', hoje),
        db.from('activities').select('cliente_id, criado_em, metadados').in('cliente_id', bloco).eq('tipo', 'WhatsApp').not('metadados->>recomendacao', 'is', null),
      ])
      if (p.error) throw new Error(p.error.message)
      if (a.error) throw new Error(a.error.message)
      if (r.error) throw new Error(r.error.message)
      for (const x of p.data ?? []) diasDe.set(x.cliente_id, (diasDe.get(x.cliente_id) ?? new Set<string>()).add(x.data))
      for (const x of a.data ?? []) if (x.data > (avaliadoEm.get(x.cliente_id) ?? '')) avaliadoEm.set(x.cliente_id, x.data)
      for (const x of r.data ?? []) {
        pedidos.push({ cliente_id: x.cliente_id, criado_em: x.criado_em, recomendacao: (x.metadados as { recomendacao: string }).recomendacao })
      }
    })
  )

  const diaLisboa = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Europe/Lisbon' })
  const pedidaEm = new Map<string, string>()
  const naoPedir = new Set<string>()
  let nPedidos = 0
  for (const p of pedidos) {
    if (p.recomendacao === 'nao_pedir') {
      naoPedir.add(p.cliente_id)
      continue
    }
    const dia = diaLisboa(p.criado_em)
    if (dia >= ha90) nPedidos++
    if (dia > (pedidaEm.get(p.cliente_id) ?? '')) pedidaEm.set(p.cliente_id, dia)
  }

  const porPedir: (ItemRecomendacao & { ordem: number })[] = []
  const aEspera: ItemRecomendacao[] = []
  for (const c of clientes) {
    const estudio = estudioDe.get(c.estudio_id as number)
    if (!estudio) continue
    const dados: ClienteParaPedir = {
      desde: (c.inicio_contrato as string | null) ?? diaLisboa(c.criado_em as string),
      treinos30: diasDe.get(c.id)?.size ?? 0,
      avaliadoEm: avaliadoEm.get(c.id) ?? null,
      pedidaEm: pedidaEm.get(c.id) ?? null,
      naoPedir: naoPedir.has(c.id),
    }
    const item: ItemRecomendacao = {
      clienteId: c.id,
      estudioId: estudio.id,
      estudioSlug: estudio.slug,
      estudioNome: estudio.nome,
      nome: c.nome,
      motivo: motivoDoPedido(dados, !!c.inicio_contrato, hoje),
      mensagem: mensagemDoPedido(c.nome, estudio.nome),
      whatsapp: c.telefone ? numeroWhatsapp(c.telefone) : null,
      pedidaEm: dados.pedidaEm,
    }
    if (podePedir(dados, hoje)) porPedir.push({ ...item, ordem: dados.treinos30 + (avaliacaoRecente(dados, hoje) ? 100 : 0) })
    else if (dados.pedidaEm && !dados.naoPedir && diasEntre(dados.pedidaEm, hoje) <= DIAS_A_ESPERA) aEspera.push(item)
  }
  porPedir.sort((a, b) => b.ordem - a.ordem || a.nome.localeCompare(b.nome, 'pt'))
  aEspera.sort((a, b) => a.pedidaEm!.localeCompare(b.pedidaEm!) || a.nome.localeCompare(b.nome, 'pt'))

  const recomendadas = (leads.data ?? []).filter((l) => canalDaOrigem(l.origem) === ORIGEM_RECOMENDACAO)
  return {
    porPedir,
    aEspera,
    numeros: { pedidos: nPedidos, leads: recomendadas.length, ganhas: recomendadas.filter((l) => l.estado === 'Ganha').length },
  }
}
