import { redirect } from 'next/navigation'
import { cache } from 'react'
import { criarSupabase } from './supabase'
import { aulaVisivel, juntarMarcacoes, type Marcacao } from './vistas'
import { sessaoParaPresenca, type SessaoHoje } from './presenca'
import { lerNutricaoInfo, type Consulta, type NutricaoInfo } from './nutricao'

export type Conta = {
  id: string
  numero: string
  nome: string
  estudio_nome: string
  estudio_slug: string
  ativa: boolean
  // Tem o serviço "Aulas Virtuais" em dia (vê as aulas em vídeo).
  aulas_virtuais: boolean
  // Serviços em que está inscrito no estúdio (pelo nome, como aparece em
  // cada aula): só as aulas destes se podem reservar. null = ainda não
  // se sabe (não se esconde nenhum botão).
  servicos: string[] | null
}
export type AulaVirtual = {
  id: string
  titulo: string
  descricao: string | null
  categoria: string
  nivel: string | null
  duracao_min: number | null
  youtube_id: string
  ordem: number
}
export type Aula = {
  id: string
  servico: string
  data: string
  hora_inicio: string
  duracao_min: number
  instrutor: string | null
  lotacao: number
  ocupadas: number
  estado: string
  reserva_abre_em: string | null
  cancelar_ate: string | null
}
export type Treino = { id: string; data: string; hora_inicio: string; duracao_min: number; servico: string | null; instrutor: string | null; estado: string }
// Plano de treino que o estúdio mostra ao cliente (ex.: o plano
// individual de quem faz Treino Acompanhado).
export type ExercicioPlano = { bloco: string; nome: string; series: string | null; reps: string | null; carga: string | null; descanso: string | null; nota: string | null }
export type Plano = { id: string; data: string; titulo: string; autor: string | null; exercicios: ExercicioPlano[] }
export type Pedido = { id: string; tipo: string; alvo: string; nota: string | null; estado: string; resposta: string | null; criado_em: string }
export type Presenca = { id: string; data: string; estado: string; tipo: string }
export type Avaliacao = {
  id: string
  data: string
  peso_kg: number | null
  massa_gorda_pct: number | null
  massa_muscular_kg: number | null
  gordura_visceral: number | null
  hidratacao_pct: number | null
  imc: number | null
  idade_metabolica: number | null
  proxima_reavaliacao: string | null
}

// Conta com sessão iniciada (valida o token no servidor de Auth).
export const contaAtual = cache(async (): Promise<Conta> => {
  const supabase = await criarSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/entrar')
  const { data } = await supabase.from('contas').select('id, numero, nome, estudio_nome, estudio_slug, ativa, aulas_virtuais, servicos').eq('id', user.id).maybeSingle()
  if (!data || !data.ativa) {
    await supabase.auth.signOut()
    redirect('/entrar')
  }
  return data as Conta
})

// As aulas em vídeo, pela ordem escolhida pelo estúdio. Vem vazio para
// quem não tem o serviço (a base de dados não as mostra).
export const aulasVirtuais = cache(async (): Promise<AulaVirtual[]> => {
  const supabase = await criarSupabase()
  const { data } = await supabase
    .from('aulas_virtuais')
    .select('id, titulo, descricao, categoria, nivel, duracao_min, youtube_id, ordem')
    .order('ordem')
    .order('titulo')
  return (data ?? []) as AulaVirtual[]
})

// Quantas aulas em vídeo existem (visível a todas as contas — para as
// dar a conhecer a quem ainda não tem o serviço).
export async function totalAulasVirtuais(): Promise<number> {
  const supabase = await criarSupabase()
  const { data } = await supabase.from('info').select('valor').eq('chave', 'aulas_virtuais').maybeSingle()
  return Number(data?.valor) || 0
}

export async function pedidosEmCurso(): Promise<Pedido[]> {
  const supabase = await criarSupabase()
  const { data } = await supabase
    .from('pedidos')
    .select('id, tipo, alvo, nota, estado, resposta, criado_em')
    .order('criado_em', { ascending: false })
    .limit(50)
  return (data ?? []) as Pedido[]
}

// Os planos de treino do cliente, do mais recente para o mais antigo.
export const planosDeTreino = cache(async (): Promise<Plano[]> => {
  const supabase = await criarSupabase()
  const { data } = await supabase.from('planos').select('id, data, titulo, autor, exercicios').order('data', { ascending: false }).order('id')
  return ((data ?? []) as unknown as Plano[]).map((p) => ({ ...p, exercicios: Array.isArray(p.exercicios) ? p.exercicios : [] }))
})

const COLUNAS_AULA = 'id, servico, data, hora_inicio, duracao_min, instrutor, lotacao, ocupadas, estado, reserva_abre_em, cancelar_ate'

// Treinos marcados, aulas reservadas e consultas de nutrição, de hoje em
// diante, numa só lista.
export async function marcacoesFuturas(hoje: string, agora: Date): Promise<Marcacao[]> {
  const supabase = await criarSupabase()
  const [{ data: treinos }, { data: inscricoes }, consultas] = await Promise.all([
    supabase.from('treinos').select('id, data, hora_inicio, duracao_min, servico, instrutor, estado').gte('data', hoje).order('data').order('hora_inicio'),
    supabase.from('inscricoes').select(`estado, aula:aulas(${COLUNAS_AULA})`).neq('estado', 'Cancelada'),
    consultasMarcadas(hoje),
  ])
  const aulas = (inscricoes ?? []).flatMap((i) => {
    const a = i.aula as unknown as Aula | null
    return a && a.data >= hoje ? [a] : []
  })
  return juntarMarcacoes((treinos ?? []) as Treino[], aulas, agora, consultas)
}

// Consultas de nutrição marcadas, de hoje em diante.
export const consultasMarcadas = cache(async (hoje: string): Promise<Consulta[]> => {
  const supabase = await criarSupabase()
  const { data } = await supabase
    .from('consultas')
    .select('id, data, hora_inicio, duracao_min, modo, estudio_nome, primeira, estado, confirmacao, ajustada')
    .eq('estado', 'Marcada')
    .gte('data', hoje)
    .order('data')
    .order('hora_inicio')
  return ((data ?? []) as Consulta[]).map((c) => ({ ...c, hora_inicio: c.hora_inicio.slice(0, 5) }))
})

// Preço e horários livres da nutricionista (copiados pela gestão).
export async function nutricaoInfo(): Promise<NutricaoInfo> {
  const supabase = await criarSupabase()
  const { data } = await supabase.from('info').select('valor').eq('chave', 'nutricao').maybeSingle()
  return lerNutricaoInfo(data?.valor as string | undefined)
}

// As aulas que o cliente pode ver para reservar: de hoje em diante, só
// dos seus serviços (e as que já tem reservadas).
export async function aulasParaReservar(conta: Conta, hoje: string): Promise<{ aulas: Aula[]; inscrito: Set<string> }> {
  const supabase = await criarSupabase()
  const [{ data: aulasData }, { data: inscricoesData }] = await Promise.all([
    supabase.from('aulas').select(COLUNAS_AULA).gte('data', hoje).order('data').order('hora_inicio'),
    supabase.from('inscricoes').select('aula_id, estado'),
  ])
  const inscrito = new Set((inscricoesData ?? []).filter((i) => i.estado !== 'Cancelada').map((i) => i.aula_id as string))
  const aulas = ((aulasData ?? []) as Aula[]).filter((a) => aulaVisivel(a, inscrito.has(a.id), conta.servicos))
  return { aulas, inscrito }
}

// Avisos do estúdio por responder (horário alterado, lugar na lista de espera).
export type Aviso = {
  id: string
  tipo: 'horario_alterado' | 'lugar_lista_espera'
  alvo_tipo: 'aula' | 'treino'
  alvo_id: string
  titulo: string
  data_antes: string | null
  hora_antes: string | null
  data: string
  hora: string
}
export async function avisosPorResponder(): Promise<Aviso[]> {
  const supabase = await criarSupabase()
  const { data } = await supabase
    .from('avisos')
    .select('id, tipo, alvo_tipo, alvo_id, titulo, data_antes, hora_antes, data, hora')
    .order('data')
    .order('hora')
  return (data ?? []) as Aviso[]
}

// Em que listas de espera está (aula → posição).
export const listaDeEspera = cache(async (): Promise<Map<string, number>> => {
  const supabase = await criarSupabase()
  const { data } = await supabase.from('lista_espera').select('aula_id, posicao')
  return new Map((data ?? []).map((e) => [e.aula_id as string, e.posicao as number]))
})

export async function aulasPorId(ids: string[]): Promise<Aula[]> {
  if (ids.length === 0) return []
  const supabase = await criarSupabase()
  const { data } = await supabase.from('aulas').select(COLUNAS_AULA).in('id', ids).order('data').order('hora_inicio')
  return (data ?? []) as Aula[]
}

// Serviços do estúdio (para "Outros serviços").
export type ServicoEstudio = { nome: string; descricao: string | null }
export async function servicosDoEstudio(): Promise<ServicoEstudio[]> {
  const supabase = await criarSupabase()
  const { data } = await supabase.from('info').select('valor').eq('chave', 'servicos').maybeSingle()
  try {
    const lista = JSON.parse((data?.valor as string | undefined) ?? '[]')
    return Array.isArray(lista) ? lista.filter((s) => s && typeof s.nome === 'string') : []
  } catch {
    return []
  }
}

// O que o cliente escreveu no plano: o registo de hoje e o anterior
// (para mostrar "da última vez").
export type NotaExercicio = { i: number; exercicio: string; nota: string }
export type RegistoPlano = { id: string; data: string; notas: NotaExercicio[]; nota_final: string | null; concluido_em: string | null }
export async function registosDoPlano(planoId: string, hoje: string): Promise<{ hoje: RegistoPlano | null; anterior: RegistoPlano | null }> {
  const supabase = await criarSupabase()
  const { data } = await supabase
    .from('registos_plano')
    .select('id, data, notas, nota_final, concluido_em')
    .eq('plano_id', planoId)
    .order('data', { ascending: false })
    .limit(6)
  const lista = ((data ?? []) as RegistoPlano[]).map((r) => ({ ...r, notas: Array.isArray(r.notas) ? r.notas : [] }))
  return {
    hoje: lista.find((r) => r.data === hoje) ?? null,
    anterior: lista.find((r) => r.data < hoje && r.notas.length > 0) ?? null,
  }
}

// A sessão de hoje a que o cliente pode registar presença agora (treino
// ou aula reservada; as avaliações não contam, como no tablet), e se a
// presença já está registada.
export async function presencaDeAgora(hoje: string, agora: Date): Promise<{ sessao: SessaoHoje; registada: boolean } | null> {
  const supabase = await criarSupabase()
  const [{ data: treinos }, { data: inscricoes }, { data: presencas }] = await Promise.all([
    supabase.from('treinos').select('id, data, hora_inicio, duracao_min, servico, instrutor, estado').eq('data', hoje).neq('estado', 'Cancelado'),
    supabase.from('inscricoes').select(`estado, aula:aulas(${COLUNAS_AULA})`).neq('estado', 'Cancelada'),
    supabase.from('presencas').select('estado, tipo').eq('data', hoje).eq('tipo', 'Treino'),
  ])
  const presenteNasAulas = new Set<string>()
  const sessoes: SessaoHoje[] = [
    ...((treinos ?? []) as Treino[])
      .filter((t) => t.servico !== 'Avaliação física')
      .map((t) => ({ tipo: 'treino' as const, id: t.id, data: t.data, hora: t.hora_inicio.slice(0, 5), duracao: t.duracao_min, titulo: t.servico ?? 'Treino', instrutor: t.instrutor })),
    ...(inscricoes ?? []).flatMap((i) => {
      const a = i.aula as unknown as Aula | null
      if (!a || a.data !== hoje || a.estado !== 'Aberta') return []
      if (i.estado === 'Presente') presenteNasAulas.add(a.id)
      return [{ tipo: 'aula' as const, id: a.id, data: a.data, hora: a.hora_inicio.slice(0, 5), duracao: a.duracao_min, titulo: a.servico, instrutor: a.instrutor }]
    }),
  ]
  const sessao = sessaoParaPresenca(sessoes, hoje, agora)
  if (!sessao) return null
  const registada = sessao.tipo === 'aula' ? presenteNasAulas.has(sessao.id) : (presencas ?? []).some((p) => p.estado === 'Presente')
  return { sessao, registada }
}
