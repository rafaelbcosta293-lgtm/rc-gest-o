import { diaDaSemana, diasDoMesISO, diasUteisEm, feriadosDoEstudio } from './assiduidade'
import { MESES } from './presencas'

// Calendário anual da Administração ("Férias e fecho"), como no Excel da
// equipa: um mês por linha e os dias em colunas, com os feriados do
// estúdio, os dias em que o estúdio fecha e as férias da equipa.

export type EstadoFerias = 'Aprovado' | 'Pendente'
export type PessoaDeFerias = { perfilId: string; nome: string; estado: EstadoFerias }

export type DiaAnual = {
  data: string
  // 0 = domingo … 6 = sábado
  semana: number
  fimDeSemana: boolean
  feriado: string | null
  // Motivo do fecho (null = aberto).
  fechado: string | null
  ferias: PessoaDeFerias[]
  // Eventos do estúdio nesse dia (jantar de Natal, aniversário, …): só
  // aparecem no mapa do ano, não fecham o estúdio.
  eventos: string[]
}

export type MesAnual = { mes: number; nome: string; dias: DiaAnual[] }

export type PedidoDoAno = { perfil_id: string; nome: string; estado: EstadoFerias; dias: string[] }

export type ResumoPessoa = {
  perfilId: string
  nome: string
  // Dias úteis (os sábados, domingos e feriados não contam).
  aprovados: number
  pendentes: number
  periodos: { de: string; ate: string; estado: EstadoFerias }[]
}

export const LETRA_DIA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

export function calendarioAnual(input: {
  ano: number
  slug: string
  fechados: Record<string, string>
  pedidos: PedidoDoAno[]
  eventos?: Record<string, string[]>
}): MesAnual[] {
  const feriados = new Map(feriadosDoEstudio(input.slug, input.ano).map((f) => [f.data, f.nome]))
  const ferias = new Map<string, PessoaDeFerias[]>()
  for (const p of input.pedidos) {
    for (const d of new Set(p.dias)) {
      if (!d.startsWith(`${input.ano}-`)) continue
      const lista = ferias.get(d) ?? []
      // Uma pessoa com um pedido aprovado e outro pendente no mesmo dia
      // conta uma vez, como aprovada.
      const ja = lista.find((x) => x.perfilId === p.perfil_id)
      if (ja) {
        if (p.estado === 'Aprovado') ja.estado = 'Aprovado'
      } else lista.push({ perfilId: p.perfil_id, nome: p.nome, estado: p.estado })
      ferias.set(d, lista)
    }
  }
  return MESES.map((nome, i) => ({
    mes: i + 1,
    nome,
    dias: diasDoMesISO(input.ano, i + 1).map((data) => {
      const semana = diaDaSemana(data)
      return {
        data,
        semana,
        fimDeSemana: semana === 0 || semana === 6,
        feriado: feriados.get(data) ?? null,
        fechado: input.fechados[data] ?? null,
        ferias: (ferias.get(data) ?? []).sort((a, b) => a.nome.localeCompare(b.nome, 'pt')),
        eventos: input.eventos?.[data] ?? [],
      }
    }),
  }))
}

// Dias seguidos (sem contar os fins de semana e feriados pelo meio) do
// mesmo estado juntam-se num período: "10/08 a 21/08".
function periodos(dias: string[], estado: EstadoFerias, slug: string): ResumoPessoa['periodos'] {
  const ordenados = [...new Set(dias)].sort()
  const saida: ResumoPessoa['periodos'] = []
  for (const d of ordenados) {
    const ultimo = saida[saida.length - 1]
    if (ultimo && soPausasEntre(ultimo.ate, d, slug)) ultimo.ate = d
    else saida.push({ de: d, ate: d, estado })
  }
  return saida
}

function somarDia(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

// Entre "a" e "b" (exclusive) só há fins de semana e feriados?
function soPausasEntre(a: string, b: string, slug: string): boolean {
  let d = somarDia(a)
  let passos = 0
  while (d < b) {
    if (diasUteisEm([d], slug) > 0) return false
    d = somarDia(d)
    if (++passos > 10) return false
  }
  return true
}

export function resumoFeriasDoAno(pedidos: PedidoDoAno[], ano: number, slug: string): ResumoPessoa[] {
  const porPessoa = new Map<string, { nome: string; aprovados: string[]; pendentes: string[] }>()
  for (const p of pedidos) {
    const linha = porPessoa.get(p.perfil_id) ?? { nome: p.nome, aprovados: [], pendentes: [] }
    const doAno = p.dias.filter((d) => d.startsWith(`${ano}-`))
    if (p.estado === 'Aprovado') linha.aprovados.push(...doAno)
    else linha.pendentes.push(...doAno)
    porPessoa.set(p.perfil_id, linha)
  }
  return [...porPessoa.entries()]
    .map(([perfilId, l]) => {
      const aprovados = [...new Set(l.aprovados)]
      const pendentes = [...new Set(l.pendentes)].filter((d) => !aprovados.includes(d))
      return {
        perfilId,
        nome: l.nome,
        aprovados: diasUteisEm(aprovados, slug),
        pendentes: diasUteisEm(pendentes, slug),
        periodos: [...periodos(aprovados, 'Aprovado', slug), ...periodos(pendentes, 'Pendente', slug)].sort((a, b) =>
          a.de.localeCompare(b.de)
        ),
      }
    })
    .filter((r) => r.periodos.length > 0)
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt'))
}
