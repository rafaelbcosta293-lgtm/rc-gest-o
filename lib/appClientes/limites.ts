// Limites de reservas e perfil que vão para a app do cliente (30 dez 2026).
// A regra do plano é a mesma das funções pack_semanal e limite_mensal da
// base da gestão, que é quem recusa uma reserva acima do limite do mês.

export type PagamentoMensalidade = {
  servico_id: number | null
  valido_ate: string | null
  data_pagamento: string
  plano: { nome: string; servico_id: number | null; sessoes_por_semana: number | null } | null
}

export type InscricaoParaLimite = { data: string; servico_id: number; estado: string }

export type LimiteApp = {
  servico: string
  por_semana: number
  // 'AAAA-MM' → limite do mês e aulas marcadas nesse mês.
  meses: Record<string, { limite: number; marcadas: number }>
  // Segunda-feira 'AAAA-MM-DD' → aulas marcadas nessa semana.
  semanas: Record<string, number>
}

export type PerfilApp = {
  idade: number | null
  mensalidades: { servico: string; plano: string; valido_ate: string }[]
}

const servicoDe = (p: PagamentoMensalidade) => p.servico_id ?? p.plano?.servico_id ?? null
const ateDe = (p: PagamentoMensalidade) => p.valido_ate ?? p.data_pagamento

function somarDias(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function segundaDe(iso: string): string {
  const dia = new Date(`${iso}T12:00:00Z`).getUTCDay() // 0 = domingo
  return somarDias(iso, -((dia + 6) % 7))
}

function mesSeguinte(mes: string): string {
  const [a, m] = mes.split('-').map(Number)
  return m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, '0')}`
}

export function limiteMensal(porSemana: number, mes: string): number {
  const [a, m] = mes.split('-').map(Number)
  const dias = new Date(Date.UTC(a, m, 0)).getUTCDate()
  return Math.ceil((porSemana * dias) / 7)
}

// Vezes por semana pagas num serviço: mensalidades do último ciclo (as que
// acabam até 10 dias antes da validade mais recente), somadas.
export function packSemanal(pagamentos: PagamentoMensalidade[], servicoId: number): number {
  // Como em pack_semanal: o ciclo conta com todas as mensalidades do serviço.
  const doServico = pagamentos.filter((p) => servicoDe(p) === servicoId && p.plano)
  if (doServico.length === 0) return 0
  const ultimo = doServico.map(ateDe).sort().at(-1)!
  const corte = somarDias(ultimo, -10)
  return doServico.filter((p) => ateDe(p) > corte).reduce((t, p) => t + Math.max(0, p.plano?.sessoes_por_semana ?? 0), 0)
}

export function montarLimites(input: {
  pagamentos: PagamentoMensalidade[]
  inscricoes: InscricaoParaLimite[]
  servicosDoCliente: number[]
  servicos: Map<number, { nome: string }>
  hoje: string
}): LimiteApp[] {
  const mes1 = input.hoje.slice(0, 7)
  const mes2 = mesSeguinte(mes1)
  const fim = `${mesSeguinte(mes2)}-01`
  const inicio = segundaDe(`${mes1}-01`)
  const out: LimiteApp[] = []
  for (const servicoId of [...new Set(input.servicosDoCliente)].sort((a, b) => a - b)) {
    const porSemana = packSemanal(input.pagamentos, servicoId)
    const nome = input.servicos.get(servicoId)?.nome
    if (!porSemana || !nome) continue
    const marcadas = input.inscricoes.filter((i) => i.servico_id === servicoId && i.estado !== 'Cancelada' && i.data >= inicio && i.data < fim)
    const meses: LimiteApp['meses'] = {}
    for (const m of [mes1, mes2]) meses[m] = { limite: limiteMensal(porSemana, m), marcadas: marcadas.filter((i) => i.data.startsWith(m)).length }
    const semanas: Record<string, number> = {}
    for (const i of marcadas) {
      const s = segundaDe(i.data)
      semanas[s] = (semanas[s] ?? 0) + 1
    }
    out.push({ servico: nome, por_semana: porSemana, meses, semanas })
  }
  return out
}

export function idadeEm(nascimento: string | null, hoje: string): number | null {
  if (!nascimento || !/^\d{4}-\d{2}-\d{2}/.test(nascimento)) return null
  const [a, m, d] = nascimento.slice(0, 10).split('-').map(Number)
  const [ah, mh, dh] = hoje.split('-').map(Number)
  const idade = ah - a - (mh < m || (mh === m && dh < d) ? 1 : 0)
  return idade >= 0 && idade < 120 ? idade : null
}

// Mensalidades em vigor: a de validade mais longa de cada serviço.
export function montarPerfil(input: {
  nascimento: string | null
  pagamentos: PagamentoMensalidade[]
  servicos: Map<number, { nome: string }>
  hoje: string
}): PerfilApp {
  const porServico = new Map<number, PagamentoMensalidade>()
  for (const p of input.pagamentos) {
    const s = servicoDe(p)
    if (s == null || !p.plano || !p.valido_ate || p.valido_ate < input.hoje) continue
    const atual = porServico.get(s)
    if (!atual || p.valido_ate > (atual.valido_ate ?? '')) porServico.set(s, p)
  }
  const mensalidades = [...porServico.entries()]
    .map(([s, p]) => ({ servico: input.servicos.get(s)?.nome ?? 'Serviço', plano: p.plano!.nome.trim(), valido_ate: p.valido_ate! }))
    .sort((a, b) => a.servico.localeCompare(b.servico, 'pt'))
  return { idade: idadeEm(input.nascimento, input.hoje), mensalidades }
}
