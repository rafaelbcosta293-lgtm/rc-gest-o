import { MESES } from '@/lib/data/presencas'

// Página Análise da Administração: junta o que estava em "Este mês",
// "Agora", "Relatório" e "Relatório comercial" (pedido do Rafael, 22 de
// dezembro de 2026). Aqui ficam as contas de período, sem base de dados,
// para se poderem testar.

export type Periodo = 'dia' | 'mes' | 'ano'
export type Vista = 'tudo' | 'clientes' | 'comercial' | 'financeiro' | 'treinos'

export const VISTAS: { chave: Vista; rotulo: string }[] = [
  { chave: 'tudo', rotulo: 'Tudo' },
  { chave: 'clientes', rotulo: 'Clientes' },
  { chave: 'comercial', rotulo: 'Leads e vendas' },
  { chave: 'financeiro', rotulo: 'Financeiro' },
  { chave: 'treinos', rotulo: 'Treinos' },
]

export function lerPeriodo(v: string | undefined): Periodo {
  return v === 'dia' || v === 'ano' ? v : 'mes'
}

export function lerVista(v: string | undefined): Vista {
  return VISTAS.some((x) => x.chave === v) ? (v as Vista) : 'tudo'
}

// Dia de referência válido (AAAA-MM-DD), nunca depois de hoje.
export function lerDia(v: string | undefined, hoje: string): string {
  return v && /^\d{4}-\d{2}-\d{2}$/.test(v) && v <= hoje ? v : hoje
}

const p2 = (n: number) => String(n).padStart(2, '0')

function isoDe(d: Date): string {
  return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`
}

function utc(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`)
}

// [inicio, fimExclusivo) do período que contém o dia.
export function intervaloDoPeriodo(periodo: Periodo, dia: string): { inicio: string; fimExclusivo: string } {
  const d = utc(dia)
  if (periodo === 'dia') {
    const f = new Date(d)
    f.setUTCDate(f.getUTCDate() + 1)
    return { inicio: dia, fimExclusivo: isoDe(f) }
  }
  if (periodo === 'mes') {
    const ini = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1))
    const fim = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))
    return { inicio: isoDe(ini), fimExclusivo: isoDe(fim) }
  }
  return { inicio: `${d.getUTCFullYear()}-01-01`, fimExclusivo: `${d.getUTCFullYear() + 1}-01-01` }
}

// O mesmo dia, um período para trás ou para a frente. No mês, um dia 31
// passa para o último dia do mês vizinho.
export function deslocarDia(periodo: Periodo, dia: string, n: number): string {
  const d = utc(dia)
  if (periodo === 'dia') {
    d.setUTCDate(d.getUTCDate() + n)
    return isoDe(d)
  }
  if (periodo === 'mes') {
    const alvo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1))
    const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate()
    alvo.setUTCDate(Math.min(d.getUTCDate(), ultimo))
    return isoDe(alvo)
  }
  const alvo = new Date(Date.UTC(d.getUTCFullYear() + n, d.getUTCMonth(), 1))
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate()
  alvo.setUTCDate(Math.min(d.getUTCDate(), ultimo))
  return isoDe(alvo)
}

export function tituloDoPeriodo(periodo: Periodo, dia: string): string {
  const [a, m, d] = dia.split('-').map(Number)
  if (periodo === 'dia') return `${d} ${MESES[m - 1].slice(0, 3).toLowerCase()} ${a}`
  if (periodo === 'mes') return `${MESES[m - 1]} ${a}`
  return String(a)
}

// Período anterior para comparar. Com o período ainda a decorrer, o
// anterior corta-se no mesmo ponto (ex.: 1 a 22 de novembro contra 1 a 22
// de dezembro), para não comparar um mês a meio com um mês inteiro.
export function intervaloAnterior(periodo: Periodo, dia: string, hoje: string): { inicio: string; fimExclusivo: string } {
  const atual = intervaloDoPeriodo(periodo, dia)
  const ant = intervaloDoPeriodo(periodo, deslocarDia(periodo, dia, -1))
  if (hoje < atual.inicio || hoje >= atual.fimExclusivo) return ant
  const corte = utc(deslocarDia(periodo, hoje, -1))
  corte.setUTCDate(corte.getUTCDate() + 1)
  const fim = isoDe(corte)
  return { inicio: ant.inicio, fimExclusivo: fim < ant.fimExclusivo ? fim : ant.fimExclusivo }
}

// Variação face ao período anterior, em %. Sem base (0) não há variação.
export function variacao(atual: number, anterior: number): number | null {
  if (!anterior) return null
  return Math.round(((atual - anterior) / anterior) * 100)
}

// Os meses dos gráficos (AAAA-MM): no ano, os meses desse ano até hoje;
// no mês ou no dia, os 12 meses que acabam no mês escolhido.
export function mesesDoGrafico(periodo: Periodo, dia: string, hoje: string): string[] {
  const [a, m] = dia.split('-').map(Number)
  const chave = (ano: number, mes: number) => `${ano}-${String(mes).padStart(2, '0')}`
  if (periodo === 'ano') {
    const ultimo = a === Number(hoje.slice(0, 4)) ? Number(hoje.slice(5, 7)) : 12
    return Array.from({ length: ultimo }, (_, i) => chave(a, i + 1))
  }
  return Array.from({ length: 12 }, (_, i) => {
    const t = a * 12 + (m - 1) - (11 - i)
    return chave(Math.floor(t / 12), (t % 12) + 1)
  })
}
