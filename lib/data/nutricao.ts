// Consultas de nutrição: regras partilhadas pela página da gestão e pela
// sincronização com a app do cliente. Funções puras (testadas).
//
// A nutricionista diz quando está disponível em cada estúdio (um período
// por linha: dia, hora de início e de fim). A app parte o tempo livre
// desses períodos em horários: 1 hora na primeira consulta, 45 minutos
// nas seguintes.

export const DURACAO_PRIMEIRA = 60
export const DURACAO_SEGUINTE = 45

export type Disponibilidade = { id: string; estudio_id: number; data: string; hora_inicio: string; hora_fim: string }
export type ConsultaNutricao = {
  id: string
  estudio_id: number
  cliente_id: string
  cliente_nome: string
  data: string
  hora_inicio: string
  duracao_min: number
  primeira: boolean
  modo: 'presencial' | 'online'
  estado: 'Marcada' | 'Cancelada' | 'Concluída'
  origem: 'app' | 'gestao'
  revista_em: string | null
  confirmacao: 'vem' | 'nao_vem' | null
  nota: string | null
  motivo_cancelamento: string | null
}

export const minutos = (hora: string) => {
  const [h, m] = hora.split(':').map(Number)
  return h * 60 + (m || 0)
}
export const hora = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

// Intervalos livres de um período, tirando as consultas marcadas (de
// qualquer estúdio: a nutricionista é uma só).
function livresDoPeriodo(inicio: number, fim: number, ocupadas: { ini: number; fim: number }[]): { ini: number; fim: number }[] {
  const livres: { ini: number; fim: number }[] = []
  let cursor = inicio
  for (const o of [...ocupadas].sort((a, b) => a.ini - b.ini)) {
    if (o.fim <= cursor || o.ini >= fim) continue
    if (o.ini > cursor) livres.push({ ini: cursor, fim: Math.min(o.ini, fim) })
    cursor = Math.max(cursor, o.fim)
    if (cursor >= fim) break
  }
  if (cursor < fim) livres.push({ ini: cursor, fim })
  return livres
}

// Os horários de início possíveis num dia, para uma consulta com esta
// duração: em cada intervalo livre, um a seguir ao outro desde o início.
export function horariosLivres(
  periodos: { hora_inicio: string; hora_fim: string }[],
  consultasDoDia: { hora_inicio: string; duracao_min: number; estado: string }[],
  duracao: number
): string[] {
  const ocupadas = consultasDoDia
    .filter((c) => c.estado === 'Marcada')
    .map((c) => ({ ini: minutos(c.hora_inicio), fim: minutos(c.hora_inicio) + c.duracao_min }))
  const horas = new Set<number>()
  for (const p of periodos) {
    for (const l of livresDoPeriodo(minutos(p.hora_inicio), minutos(p.hora_fim), ocupadas)) {
      for (let t = l.ini; t + duracao <= l.fim; t += duracao) horas.add(t)
    }
  }
  return [...horas].sort((a, b) => a - b).map(hora)
}

// Último dia em que se marca pela app: o fim do mês seguinte.
export function fimDoMesSeguinte(hoje: string): string {
  const [a, m] = hoje.split('-').map(Number)
  const ultimo = new Date(Date.UTC(a, m + 1, 0)) // dia 0 do mês m+2 (base 1) = último do mês m+1
  return ultimo.toISOString().slice(0, 10)
}

export type DiaNutricaoApp = { data: string; estudio: string; estudio_nome: string; h60: string[]; h45: string[] }
export type NutricaoInfo = { preco: number | null; dias: DiaNutricaoApp[] }

// O que vai para a app: o preço e, por dia e estúdio, os horários livres
// para uma primeira consulta (1 h) e para as seguintes (45 min), de
// amanhã até ao fim do mês seguinte. Sem nomes nem dados de clientes.
export function montarNutricaoInfo(
  disponibilidade: Disponibilidade[],
  consultas: { data: string; hora_inicio: string; duracao_min: number; estado: string }[],
  estudios: Map<number, { slug: string; nome: string }>,
  hoje: string,
  preco: number | null
): NutricaoInfo {
  const ate = fimDoMesSeguinte(hoje)
  const porDia = new Map<string, Disponibilidade[]>()
  for (const d of disponibilidade) {
    if (d.data <= hoje || d.data > ate || !estudios.has(d.estudio_id)) continue
    const chave = `${d.data}|${d.estudio_id}`
    porDia.set(chave, [...(porDia.get(chave) ?? []), d])
  }
  const dias: DiaNutricaoApp[] = []
  for (const [chave, periodos] of porDia) {
    const [data, est] = chave.split('|')
    const doDia = consultas.filter((c) => c.data === data)
    const e = estudios.get(Number(est))!
    const h60 = horariosLivres(periodos, doDia, DURACAO_PRIMEIRA)
    const h45 = horariosLivres(periodos, doDia, DURACAO_SEGUINTE)
    if (h60.length || h45.length) dias.push({ data, estudio: e.slug, estudio_nome: e.nome, h60, h45 })
  }
  dias.sort((a, b) => a.data.localeCompare(b.data) || a.estudio.localeCompare(b.estudio))
  return { preco, dias }
}

// O pedido de marcação feito na app (nota em JSON curto).
export type PedidoMarcacao = { estudio: string; data: string; hora: string; primeira: boolean; modo: 'presencial' | 'online' }

export function lerPedidoMarcacao(nota: string | null): PedidoMarcacao | null {
  if (!nota) return null
  let o: Record<string, unknown>
  try {
    const v = JSON.parse(nota)
    if (!v || typeof v !== 'object') return null
    o = v as Record<string, unknown>
  } catch {
    return null
  }
  const estudio = typeof o.e === 'string' ? o.e : ''
  const data = typeof o.d === 'string' ? o.d : ''
  const h = typeof o.h === 'string' ? o.h : ''
  if (!/^[a-z-]{2,20}$/.test(estudio) || !/^\d{4}-\d{2}-\d{2}$/.test(data) || !/^\d{2}:\d{2}$/.test(h)) return null
  return { estudio, data, hora: h, primeira: o.p === true, modo: o.m === 'online' ? 'online' : 'presencial' }
}

// Respostas que chegam à app.
export const diaCurto = (data: string) => {
  const [, m, d] = data.split('-').map(Number)
  return `${d}/${m}`
}
export const respostaMarcada = (p: PedidoMarcacao, estudioNome: string) =>
  `Consulta marcada para ${diaCurto(p.data)} às ${p.hora} (${p.modo === 'online' ? 'online' : `presencial em ${estudioNome}`}). Pagamento no estúdio ou por MB Way.`

// Até quando o cliente desmarca sozinho pela app (depois, fala com o estúdio).
export const HORAS_DESMARCAR_CONSULTA = 24

// Preço que a app mostra: o plano mais barato de Nutrição (o de cliente RC).
export function precoDaConsulta(planos: { valor: number | string; ativo: boolean }[]): number | null {
  const valores = planos.filter((p) => p.ativo).map((p) => Number(p.valor)).filter((v) => v > 0)
  return valores.length ? Math.min(...valores) : null
}

// Marcações da app ainda por rever pela nutricionista.
export function porRever(consultas: Pick<ConsultaNutricao, 'origem' | 'revista_em' | 'estado'>[]): number {
  return consultas.filter((c) => c.origem === 'app' && !c.revista_em && c.estado !== 'Concluída').length
}
