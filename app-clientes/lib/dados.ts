import { redirect } from 'next/navigation'
import { cache } from 'react'
import { criarSupabase } from './supabase'
import { aulaVisivel, juntarMarcacoes, type Marcacao } from './vistas'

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
export type Pedido = { id: string; tipo: string; alvo: string; estado: string; resposta: string | null; criado_em: string }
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
    .select('id, tipo, alvo, estado, resposta, criado_em')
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

// Treinos marcados e aulas reservadas, de hoje em diante, numa só lista.
export async function marcacoesFuturas(hoje: string, agora: Date): Promise<Marcacao[]> {
  const supabase = await criarSupabase()
  const [{ data: treinos }, { data: inscricoes }] = await Promise.all([
    supabase.from('treinos').select('id, data, hora_inicio, duracao_min, servico, instrutor, estado').gte('data', hoje).order('data').order('hora_inicio'),
    supabase.from('inscricoes').select(`estado, aula:aulas(${COLUNAS_AULA})`).neq('estado', 'Cancelada'),
  ])
  const aulas = (inscricoes ?? []).flatMap((i) => {
    const a = i.aula as unknown as Aula | null
    return a && a.data >= hoje ? [a] : []
  })
  return juntarMarcacoes((treinos ?? []) as Treino[], aulas, agora)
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
