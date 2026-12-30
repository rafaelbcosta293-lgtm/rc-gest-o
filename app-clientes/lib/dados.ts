import { redirect } from 'next/navigation'
import { cache } from 'react'
import { criarSupabase } from './supabase'
import { aulaVisivel, juntarMarcacoes, type LimiteConta, type Marcacao } from './vistas'
import { sessaoParaPresenca, type SessaoHoje } from './presenca'
import { lerNutricaoInfo, type Consulta, type NutricaoInfo } from './nutricao'

// Perfil para a página Eu (vem da gestão): idade e mensalidades em vigor.
export type PerfilConta = { idade?: number | null; mensalidades?: { servico: string; plano: string; valido_ate: string }[] }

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
  // Limites do plano por serviço (aviso antes de reservar) e perfil (Eu).
  limites: LimiteConta[] | null
  perfil: PerfilConta | null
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

// Uma leitura que falhou (rede, sessão) mostra a página de erro com
// "Tentar de novo", em vez de um ecrã vazio que parece "não tem nada".
function ler<R extends { data: unknown; error: { message: string } | null }>(res: R): NonNullable<R['data']> | null {
  if (res.error) throw new Error(res.error.message)
  return (res.data ?? null) as NonNullable<R['data']> | null
}

// Conta com sessão iniciada. getClaims() valida o token com a chave
// pública do projeto, sem ir ao servidor de Auth a cada página.
export const contaAtual = cache(async (): Promise<Conta> => {
  const supabase = await criarSupabase()
  const { data: claims } = await supabase.auth.getClaims()
  const userId = claims?.claims?.sub
  if (!userId) redirect('/entrar')
  const data = ler(await supabase.from('contas').select('id, numero, nome, estudio_nome, estudio_slug, ativa, aulas_virtuais, servicos, limites, perfil').eq('id', userId).maybeSingle())
  // Só sai quando a conta já não existe ou foi desativada, e só neste
  // aparelho (um erro de rede nunca termina a sessão).
  if (!data || !data.ativa) {
    await supabase.auth.signOut({ scope: 'local' })
    redirect('/entrar')
  }
  return data as Conta
})

// As aulas em vídeo, pela ordem escolhida pelo estúdio. Vem vazio para
// quem não tem o serviço (a base de dados não as mostra).
export const aulasVirtuais = cache(async (): Promise<AulaVirtual[]> => {
  const supabase = await criarSupabase()
  const data = ler(await supabase
    .from('aulas_virtuais')
    .select('id, titulo, descricao, categoria, nivel, duracao_min, youtube_id, ordem')
    .order('ordem')
    .order('titulo'))
  return (data ?? []) as AulaVirtual[]
})

// Quantas aulas em vídeo existem (visível a todas as contas — para as
// dar a conhecer a quem ainda não tem o serviço).
export async function totalAulasVirtuais(): Promise<number> {
  const supabase = await criarSupabase()
  const data = ler(await supabase.from('info').select('valor').eq('chave', 'aulas_virtuais').maybeSingle())
  return Number(data?.valor) || 0
}

// Chave pública das notificações no telemóvel (criada pela função
// "notificar" da base). Se falhar, a app só não oferece as notificações.
export const chaveNotificacoes = cache(async (): Promise<string | null> => {
  const supabase = await criarSupabase()
  const { data } = await supabase.from('info').select('valor').eq('chave', 'vapid_publica').maybeSingle()
  return data?.valor ?? null
})

export async function pedidosEmCurso(): Promise<Pedido[]> {
  const supabase = await criarSupabase()
  const data = ler(await supabase
    .from('pedidos')
    .select('id, tipo, alvo, nota, estado, resposta, criado_em')
    .order('criado_em', { ascending: false })
    .limit(50))
  return (data ?? []) as Pedido[]
}

// Os planos de treino do cliente, do mais recente para o mais antigo.
export const planosDeTreino = cache(async (): Promise<Plano[]> => {
  const supabase = await criarSupabase()
  const data = ler(await supabase.from('planos').select('id, data, titulo, autor, exercicios').order('data', { ascending: false }).order('id'))
  return ((data ?? []) as unknown as Plano[]).map((p) => ({ ...p, exercicios: Array.isArray(p.exercicios) ? p.exercicios : [] }))
})

// Só o plano mais recente (o menu e o Hoje só precisam de saber se há).
export const ultimoPlanoId = cache(async (): Promise<string | null> => {
  const supabase = await criarSupabase()
  const data = ler(await supabase.from('planos').select('id').order('data', { ascending: false }).order('id').limit(1).maybeSingle())
  return (data?.id as string | undefined) ?? null
})

const COLUNAS_AULA = 'id, servico, data, hora_inicio, duracao_min, instrutor, lotacao, ocupadas, estado, reserva_abre_em, cancelar_ate'

// Leituras partilhadas por várias partes da mesma página (Hoje,
// Marcações): cada uma vai à base de dados uma só vez por pedido.
const treinosDesde = cache(async (hoje: string): Promise<Treino[]> => {
  const supabase = await criarSupabase()
  const data = ler(await supabase.from('treinos').select('id, data, hora_inicio, duracao_min, servico, instrutor, estado').gte('data', hoje).order('data').order('hora_inicio'))
  return (data ?? []) as Treino[]
})
type InscricaoComAula = { estado: string; aula_id: string; aula: Aula | null }
const inscricoesComAula = cache(async (): Promise<InscricaoComAula[]> => {
  const supabase = await criarSupabase()
  const data = ler(await supabase.from('inscricoes').select(`estado, aula_id, aula:aulas(${COLUNAS_AULA})`).neq('estado', 'Cancelada'))
  return (data ?? []) as unknown as InscricaoComAula[]
})

// Treinos marcados, aulas reservadas e consultas de nutrição, de hoje em
// diante, numa só lista.
export async function marcacoesFuturas(hoje: string, agora: Date): Promise<Marcacao[]> {
  const [treinos, inscricoes, consultas] = await Promise.all([treinosDesde(hoje), inscricoesComAula(), consultasMarcadas(hoje)])
  const aulas = inscricoes.flatMap((i) => (i.aula && i.aula.data >= hoje ? [i.aula] : []))
  return juntarMarcacoes(treinos, aulas, agora, consultas)
}

// Consultas de nutrição marcadas, de hoje em diante.
export const consultasMarcadas = cache(async (hoje: string): Promise<Consulta[]> => {
  const supabase = await criarSupabase()
  const data = ler(await supabase
    .from('consultas')
    .select('id, data, hora_inicio, duracao_min, modo, estudio_nome, primeira, estado, confirmacao, ajustada')
    .eq('estado', 'Marcada')
    .gte('data', hoje)
    .order('data')
    .order('hora_inicio'))
  return ((data ?? []) as Consulta[]).map((c) => ({ ...c, hora_inicio: c.hora_inicio.slice(0, 5) }))
})

// Preço e horários livres da nutricionista (copiados pela gestão).
export async function nutricaoInfo(): Promise<NutricaoInfo> {
  const supabase = await criarSupabase()
  const data = ler(await supabase.from('info').select('valor').eq('chave', 'nutricao').maybeSingle())
  return lerNutricaoInfo(data?.valor as string | undefined)
}

// As aulas que o cliente pode ver para reservar: de hoje em diante, só
// dos seus serviços (e as que já tem reservadas).
export async function aulasParaReservar(conta: Conta, hoje: string): Promise<{ aulas: Aula[]; inscrito: Set<string>; todas: Aula[] }> {
  const supabase = await criarSupabase()
  const [aulasData, inscricoes] = await Promise.all([
    supabase.from('aulas').select(COLUNAS_AULA).gte('data', hoje).order('data').order('hora_inicio').then(ler),
    inscricoesComAula(),
  ])
  const inscrito = new Set(inscricoes.map((i) => i.aula_id))
  const todas = (aulasData ?? []) as Aula[]
  const aulas = todas.filter((a) => aulaVisivel(a, inscrito.has(a.id), conta.servicos))
  return { aulas, inscrito, todas }
}

// Se há pelo menos uma aula que o cliente possa reservar (para o atalho
// no Hoje), sem trazer as aulas todas do mês.
export async function haAulasParaReservar(conta: Conta, hoje: string): Promise<boolean> {
  if (conta.servicos && conta.servicos.length === 0) return false
  const supabase = await criarSupabase()
  let q = supabase.from('aulas').select('id', { head: true, count: 'exact' }).gte('data', hoje).eq('estado', 'Aberta')
  if (conta.servicos) q = q.in('servico', conta.servicos)
  const { count, error } = await q
  if (error) throw new Error(error.message)
  return (count ?? 0) > 0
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
  const data = ler(await supabase
    .from('avisos')
    .select('id, tipo, alvo_tipo, alvo_id, titulo, data_antes, hora_antes, data, hora')
    .order('data')
    .order('hora'))
  return (data ?? []) as Aviso[]
}

// Em que listas de espera está (aula → posição).
export const listaDeEspera = cache(async (): Promise<Map<string, number>> => {
  const supabase = await criarSupabase()
  const data = ler(await supabase.from('lista_espera').select('aula_id, posicao'))
  return new Map((data ?? []).map((e) => [e.aula_id as string, e.posicao as number]))
})

export async function aulasPorId(ids: string[]): Promise<Aula[]> {
  if (ids.length === 0) return []
  const supabase = await criarSupabase()
  const data = ler(await supabase.from('aulas').select(COLUNAS_AULA).in('id', ids).order('data').order('hora_inicio'))
  return (data ?? []) as Aula[]
}

// Serviços do estúdio (para "Outros serviços").
export type ServicoEstudio = { nome: string; descricao: string | null }
export async function servicosDoEstudio(): Promise<ServicoEstudio[]> {
  const supabase = await criarSupabase()
  const data = ler(await supabase.from('info').select('valor').eq('chave', 'servicos').maybeSingle())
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
  const data = ler(await supabase
    .from('registos_plano')
    .select('id, data, notas, nota_final, concluido_em')
    .eq('plano_id', planoId)
    .order('data', { ascending: false })
    .limit(6))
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
  const [todosTreinos, inscricoes, presencas] = await Promise.all([
    treinosDesde(hoje),
    inscricoesComAula(),
    supabase.from('presencas').select('estado, tipo').eq('data', hoje).eq('tipo', 'Treino').then(ler),
  ])
  const treinos = todosTreinos.filter((t) => t.data === hoje && t.estado !== 'Cancelado')
  const presenteNasAulas = new Set<string>()
  const sessoes: SessaoHoje[] = [
    ...treinos
      .filter((t) => t.servico !== 'Avaliação física')
      .map((t) => ({ tipo: 'treino' as const, id: t.id, data: t.data, hora: t.hora_inicio.slice(0, 5), duracao: t.duracao_min, titulo: t.servico ?? 'Treino', instrutor: t.instrutor })),
    ...inscricoes.flatMap((i) => {
      const a = i.aula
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
