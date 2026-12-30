import type { Aula, ExercicioPlano, Pedido, Treino } from './dados'
import { jaPassou } from './datas'
import { ondeConsulta, type Consulta } from './nutricao'

// O que mostrar em cada aula (função pura, testada).
export type EstadoAula =
  | { tipo: 'reservar' }
  | { tipo: 'cancelar' } // inscrito, ainda a tempo de cancelar
  | { tipo: 'inscrito' } // inscrito, já fora do prazo de cancelamento
  | { tipo: 'em_curso' } // pedido à espera de resposta
  | { tipo: 'cheia' }
  | { tipo: 'por_abrir'; abre: string }
  | { tipo: 'cancelada' }
  | { tipo: 'terminada' } // já começou

const HORAS_CANCELAR = 2

export function estadoAula(aula: Aula, inscrito: boolean, pedido: Pedido | undefined, agora: Date): EstadoAula {
  if (pedido && (pedido.estado === 'pendente' || pedido.estado === 'em_analise')) return { tipo: 'em_curso' }
  if (aula.estado !== 'Aberta') return { tipo: 'cancelada' }
  const t = agora.getTime()
  const cancelarAte = aula.cancelar_ate ? new Date(aula.cancelar_ate).getTime() : null
  // cancelar_ate = início − 2 h
  if (cancelarAte != null && t >= cancelarAte + HORAS_CANCELAR * 3600_000) return inscrito ? { tipo: 'inscrito' } : { tipo: 'terminada' }
  if (inscrito) return cancelarAte != null && t > cancelarAte ? { tipo: 'inscrito' } : { tipo: 'cancelar' }
  if (aula.reserva_abre_em && t < new Date(aula.reserva_abre_em).getTime()) return { tipo: 'por_abrir', abre: aula.reserva_abre_em }
  if (aula.ocupadas >= aula.lotacao) return { tipo: 'cheia' }
  return { tipo: 'reservar' }
}

export function vagas(aula: Aula): string {
  const livres = Math.max(0, aula.lotacao - aula.ocupadas)
  if (livres === 0) return 'Sem vagas'
  return livres === 1 ? 'Última vaga' : `${livres} vagas`
}

// Último pedido de cada alvo (a lista vem do mais recente para o mais antigo).
export function ultimoPedidoPorAlvo(pedidos: Pedido[]): Map<string, Pedido> {
  const m = new Map<string, Pedido>()
  for (const p of pedidos) if (!m.has(p.alvo)) m.set(p.alvo, p)
  return m
}

export type MesPresencas = { mes: string; presentes: number; faltas: number }

// Presenças por mês (mês mais recente primeiro).
export function presencasPorMes(presencas: { data: string; estado: string }[]): MesPresencas[] {
  const m = new Map<string, { presentes: number; faltas: number }>()
  for (const p of presencas) {
    const mes = p.data.slice(0, 7)
    const v = m.get(mes) ?? { presentes: 0, faltas: 0 }
    if (p.estado === 'Presente') v.presentes++
    else if (p.estado.startsWith('Faltou')) v.faltas++
    m.set(mes, v)
  }
  return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([mes, v]) => ({ mes, ...v }))
}

export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

// Variação entre duas medições, arredondada a uma casa (null se faltar alguma).
export function variacao(de: number | null, para: number | null): number | null {
  if (de == null || para == null) return null
  return Math.round((Number(para) - Number(de)) * 10) / 10
}

// Uma aula aparece na app se for de um serviço em que o cliente está
// inscrito, ou se ele já lá tiver lugar (posto pela equipa, ex.: uma aula
// experimental). servicos = null: ainda não se sabe, mostra-se tudo.
export function aulaVisivel(aula: Pick<Aula, 'servico'>, inscrito: boolean, servicos: string[] | null): boolean {
  return inscrito || servicos == null || servicos.includes(aula.servico)
}

// Treinos marcados e aulas reservadas numa só lista, por ordem. Fica de
// fora o que já passou e os treinos desmarcados; uma aula cancelada pelo
// estúdio fica (o cliente tem de saber), marcada como cancelada.
export type Marcacao = {
  chave: string
  tipo: 'treino' | 'aula' | 'consulta'
  id: string
  data: string
  hora: string
  duracao: number
  titulo: string
  instrutor: string | null
  cancelada: boolean
  aula?: Aula
  consulta?: Consulta
  // Onde é (consultas: "Online" ou "Presencial em Leiria").
  onde?: string
}
export function juntarMarcacoes(treinos: Treino[], aulasReservadas: Aula[], agora: Date, consultas: Consulta[] = []): Marcacao[] {
  const lista: Marcacao[] = [
    ...treinos
      .filter((t) => t.estado !== 'Cancelado')
      .map((t) => ({
        chave: `treino-${t.id}`,
        tipo: 'treino' as const,
        id: t.id,
        data: t.data,
        hora: t.hora_inicio.slice(0, 5),
        duracao: t.duracao_min,
        titulo: t.servico ?? 'Treino',
        instrutor: t.instrutor,
        cancelada: false,
      })),
    ...aulasReservadas.map((a) => ({
      chave: `aula-${a.id}`,
      tipo: 'aula' as const,
      id: a.id,
      data: a.data,
      hora: a.hora_inicio.slice(0, 5),
      duracao: a.duracao_min,
      titulo: a.servico,
      instrutor: a.instrutor,
      cancelada: a.estado !== 'Aberta',
      aula: a,
    })),
    ...consultas
      .filter((c) => c.estado === 'Marcada')
      .map((c) => ({
        chave: `consulta-${c.id}`,
        tipo: 'consulta' as const,
        id: c.id,
        data: c.data,
        hora: c.hora_inicio.slice(0, 5),
        duracao: c.duracao_min,
        titulo: 'Consulta de nutrição',
        instrutor: null,
        cancelada: false,
        consulta: c,
        onde: ondeConsulta(c),
      })),
  ]
  return lista.filter((m) => !jaPassou(m.data, m.hora, agora)).sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora))
}

// Objetivo de presenças para o mês corrente: igualar a média dos três
// meses anteriores (com pelo menos uma presença), nunca menos de 4.
// Sem histórico, não há objetivo.
export function objetivoDoMes(meses: MesPresencas[], mesAtual: string): { feitas: number; objetivo: number | null } {
  const feitas = meses.find((m) => m.mes === mesAtual)?.presentes ?? 0
  const anteriores = meses.filter((m) => m.mes < mesAtual && m.presentes > 0).slice(0, 3)
  if (anteriores.length === 0) return { feitas, objetivo: null }
  const media = anteriores.reduce((s, m) => s + m.presentes, 0) / anteriores.length
  return { feitas, objetivo: Math.max(4, Math.ceil(media)) }
}

// Séries, repetições e carga numa só linha: "3 × 12 · 10 kg" (o descanso
// aparece ao lado, com o ícone do relógio).
// Uma série só ("1" × "5 min") mostra apenas o tempo ou as repetições.
export function resumoExercicio(e: Pick<ExercicioPlano, 'series' | 'reps' | 'carga'>): string {
  const series = e.series?.trim()
  const reps = e.reps?.trim()
  const volume = series && reps ? (series === '1' ? reps : `${series} × ${reps}`) : series ? `${series} séries` : reps || ''
  return [volume, e.carga?.trim()].filter(Boolean).join(' · ')
}

// Limites do plano (30 dez 2026): numa semana pode marcar-se mais do que o
// plano (com confirmação), mas não passar o limite do mês. Quem recusa de
// facto acima do limite do mês é a gestão; aqui só se avisa antes.
export type LimiteConta = {
  servico: string
  por_semana: number
  meses: Record<string, { limite: number; marcadas: number }>
  semanas: Record<string, number>
}

export type AvisoLimite =
  | { tipo: 'mes_cheio'; texto: string }
  | { tipo: 'semana'; titulo: string; texto: string; botao: string }

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

function segundaFeira(iso: string): string {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

export function avisoDeLimite(aula: Pick<Aula, 'servico' | 'data'>, limites: LimiteConta[] | null | undefined): AvisoLimite | null {
  const l = (limites ?? []).find((x) => x.servico === aula.servico)
  if (!l || !(l.por_semana > 0)) return null
  const mes = l.meses?.[aula.data.slice(0, 7)]
  if (!mes) return null
  const nomeMes = MESES[Number(aula.data.slice(5, 7)) - 1]
  if (mes.marcadas >= mes.limite) {
    return { tipo: 'mes_cheio', texto: `Já tem as ${mes.limite} aulas de ${nomeMes} do seu plano (${l.por_semana}× por semana). Se precisar de mais, fale com a equipa.` }
  }
  const naSemana = l.semanas?.[segundaFeira(aula.data)] ?? 0
  if (naSemana < l.por_semana) return null
  const sobram = mes.limite - mes.marcadas - 1
  return {
    tipo: 'semana',
    titulo: `Marcar a ${naSemana + 1}.ª aula desta semana?`,
    texto:
      `Já tem ${plural(naSemana, 'aula', 'aulas')} de ${aula.servico} nesta semana e o seu plano é ${l.por_semana}× por semana. ` +
      (sobram > 0
        ? `Pode marcar, mas fica só com ${plural(sobram, 'aula', 'aulas')} para o resto de ${nomeMes}.`
        : `Pode marcar, mas com esta atinge o limite de ${nomeMes}.`),
    botao: 'Sim, marcar',
  }
}
