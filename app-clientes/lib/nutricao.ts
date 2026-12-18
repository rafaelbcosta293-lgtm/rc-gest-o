// Consultas de nutrição: o que a app mostra e quando. Funções puras
// (testadas). Os horários livres vêm prontos da gestão (info
// 'nutricao'); a gestão confirma cada marcação.

export type DiaNutricao = { data: string; estudio: string; estudio_nome: string; h60: string[]; h45: string[] }
export type NutricaoInfo = { preco: number | null; dias: DiaNutricao[] }

export type Consulta = {
  id: string
  data: string
  hora_inicio: string
  duracao_min: number
  modo: 'presencial' | 'online'
  estudio_nome: string | null
  primeira: boolean
  estado: string
  confirmacao: string | null
  ajustada: boolean
}

export const HORAS_DESMARCAR_CONSULTA = 24

export function lerNutricaoInfo(valor: string | null | undefined): NutricaoInfo {
  try {
    const o = JSON.parse(valor ?? '')
    const dias = Array.isArray(o?.dias)
      ? (o.dias as DiaNutricao[]).filter(
          (d) => d && typeof d.data === 'string' && typeof d.estudio === 'string' && Array.isArray(d.h60) && Array.isArray(d.h45)
        )
      : []
    return { preco: typeof o?.preco === 'number' ? o.preco : null, dias }
  } catch {
    return { preco: null, dias: [] }
  }
}

export type HorarioEscolha = { hora: string; estudio: string; estudio_nome: string }
export type DiaEscolha = { data: string; horarios: HorarioEscolha[] }

// Os dias e horas para escolher. Presencial: só os do estúdio escolhido.
// Online: os de qualquer estúdio (a nutricionista atende de onde estiver),
// sem horas repetidas.
export function diasParaEscolher(info: NutricaoInfo, escolha: { primeira: boolean; modo: 'presencial' | 'online'; estudio: string | null }): DiaEscolha[] {
  const porDia = new Map<string, Map<string, HorarioEscolha>>()
  for (const d of info.dias) {
    if (escolha.modo === 'presencial' && d.estudio !== escolha.estudio) continue
    const horas = escolha.primeira ? d.h60 : d.h45
    if (horas.length === 0) continue
    const m = porDia.get(d.data) ?? new Map<string, HorarioEscolha>()
    for (const h of horas) if (!m.has(h)) m.set(h, { hora: h, estudio: d.estudio, estudio_nome: d.estudio_nome })
    porDia.set(d.data, m)
  }
  return [...porDia.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([data, m]) => ({ data, horarios: [...m.values()].sort((a, b) => a.hora.localeCompare(b.hora)) }))
}

// Estúdios com horas (para o presencial), pela ordem do nome.
export function estudiosComHoras(info: NutricaoInfo): { slug: string; nome: string }[] {
  const m = new Map<string, string>()
  for (const d of info.dias) if (d.h45.length || d.h60.length) m.set(d.estudio, d.estudio_nome)
  return [...m.entries()].map(([slug, nome]) => ({ slug, nome })).sort((a, b) => a.nome.localeCompare(b.nome))
}

// O pedido que segue para a gestão (nota em JSON curto).
export const notaMarcacao = (p: { estudio: string; data: string; hora: string; primeira: boolean; modo: 'presencial' | 'online' }) =>
  JSON.stringify({ e: p.estudio, d: p.data, h: p.hora, p: p.primeira, m: p.modo })

const instante = (data: string, hora: string, desvioMin: number) => {
  const [a, m, d] = data.split('-').map(Number)
  const [h, mi] = hora.split(':').map(Number)
  return Date.UTC(a, m - 1, d, h, mi) - desvioMin * 60_000
}
// Desvio de Lisboa em relação a UTC nesse momento (0 no inverno, 60 no verão).
function desvioLisboa(data: string, hora: string): number {
  const aprox = new Date(instante(data, hora, 0))
  const partes = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', hour: '2-digit', hourCycle: 'h23' }).format(aprox)
  return ((Number(partes) - aprox.getUTCHours() + 24) % 24) * 60
}
export const inicioDaConsulta = (c: Pick<Consulta, 'data' | 'hora_inicio'>) => new Date(instante(c.data, c.hora_inicio, desvioLisboa(c.data, c.hora_inicio)))

// Desmarca sozinho até 24 horas antes.
export function podeDesmarcar(c: Consulta, agora: Date): boolean {
  return c.estado === 'Marcada' && inicioDaConsulta(c).getTime() - agora.getTime() >= HORAS_DESMARCAR_CONSULTA * 3600_000
}

// Na véspera (e no próprio dia, até à hora), a app pergunta se vem.
export function pedeConfirmacao(c: Consulta, hoje: string, amanha: string, agora: Date): boolean {
  return c.estado === 'Marcada' && !c.confirmacao && (c.data === hoje || c.data === amanha) && inicioDaConsulta(c) > agora
}

export const ondeConsulta = (c: Pick<Consulta, 'modo' | 'estudio_nome'>) => (c.modo === 'online' ? 'Online' : `Presencial${c.estudio_nome ? ` em ${c.estudio_nome}` : ''}`)

export const precoTexto = (preco: number | null) => (preco == null ? null : `${Number.isInteger(preco) ? preco : preco.toFixed(2).replace('.', ',')} €`)
