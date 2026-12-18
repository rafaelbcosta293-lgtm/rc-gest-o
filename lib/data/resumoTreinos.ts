// Contas da ficha de presenças de um cliente (pedido de 18 de dezembro de
// 2026): por mês, treinos realizados, faltas e treinos previstos pelo pack
// pago; e quantos treinos tem por repor no dia de hoje.
//
// - Realizado: presença "Presente" (tablet, Agenda ou à mão) que não seja
//   de um treino desmarcado.
// - Falta: treino desmarcado na Agenda (menos "Série interrompida"), ou um
//   registo antigo "Faltou" na ficha. Quando se desmarcou com "conta como
//   realizado", a falta gasta um treino do pack (não se repõe).
// - Previstos: sessões por semana pagas × dias do mês / 7, arredondado.
//   Quem tem duas mensalidades no mesmo serviço soma os planos (ver
//   treinos_por_mes_e_pack, mesma regra do ciclo de pagamento).
// - Por repor: previstos − realizados − faltas que contam − treinos ainda
//   marcados no mês. O que ficou por fazer no mês anterior pode repor-se
//   este mês; um treino a mais este mês desconta no que vinha de trás.

export const MOTIVO_SERIE_INTERROMPIDA = 'Série interrompida'

// Serviços com treinos na Agenda: Treino Personalizado e Acompanhado.
export const SERVICOS_COM_TREINOS = [1, 2]

// Os registos na gestão começaram em outubro de 2026 (presenças a partir de
// 9 de outubro; treinos da Agenda, onde ficam as faltas, só em novembro).
// Antes disso não há como saber o que o cliente fez: a tabela não mostra
// esses meses e outubro aparece sem previstos nem saldo.
export const PRIMEIRO_MES_COM_REGISTOS = '2026-10'
export const PRIMEIRO_MES_COM_SALDO = '2026-11'

export type PresencaResumo = { id: string; data: string; estado: string; agenda_evento_id: string | null }
export type TreinoResumo = {
  id: string
  data: string
  estado: string
  motivo_cancelamento: string | null
  foi_remarcado: boolean | null
}
export type PagamentoResumo = {
  data_pagamento: string
  valido_ate: string | null
  servico_id: number | null
  sessoes_por_semana: number | null
}

export type Falta = {
  data: string
  motivo: string | null
  // Desmarcado com "conta como realizado": gasta um treino do pack.
  contaComoFeito: boolean
  remarcado: boolean
  // Registo antigo da ficha (não veio da Agenda).
  daFicha: boolean
  estado: 'Faltou' | 'Faltou (avisou)' | 'Remarcado'
}

export type ResumoMes = {
  ano: number
  mes: number
  porSemana: number | null
  previstos: number | null
  realizados: number
  faltas: Falta[]
  faltasQueContam: number
  marcados: number
  // previstos − realizados − faltas que contam − marcados (null sem pack).
  saldo: number | null
}

function chaveMes(ano: number, mes: number) {
  return `${ano}-${String(mes).padStart(2, '0')}`
}

export function diasNoMes(ano: number, mes: number) {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate()
}

export function mesAnterior(ano: number, mes: number) {
  return mes === 1 ? { ano: ano - 1, mes: 12 } : { ano, mes: mes - 1 }
}

function somarDias(iso: string, n: number) {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

// Sessões por semana pagas para o mês: as mensalidades do último ciclo
// pago até ao fim do mês (as que acabam até 10 dias antes da validade mais
// recente desse serviço), somadas por serviço.
export function porSemanaNoMes(pagamentos: PagamentoResumo[], ano: number, mes: number): number | null {
  const fim = `${chaveMes(ano, mes)}-${String(diasNoMes(ano, mes)).padStart(2, '0')}`
  const inicio = `${chaveMes(ano, mes)}-01`
  const validos = pagamentos.filter((p) => p.data_pagamento <= fim && p.sessoes_por_semana && p.sessoes_por_semana > 0)
  if (validos.length === 0) return null
  const porServico = new Map<number, PagamentoResumo[]>()
  for (const p of validos) {
    const s = p.servico_id ?? 0
    porServico.set(s, [...(porServico.get(s) ?? []), p])
  }
  let total = 0
  for (const lista of porServico.values()) {
    const ate = (p: PagamentoResumo) => p.valido_ate ?? p.data_pagamento
    const maisRecente = lista.map(ate).sort().at(-1)!
    // Um ciclo que acabou mais de um mês antes deste já não conta (quem
    // deixou de pagar); o mês logo a seguir ainda conta, à espera do
    // pagamento.
    if (maisRecente < somarDias(inicio, -31)) continue
    const limite = somarDias(maisRecente, -10)
    total += lista.filter((p) => ate(p) > limite).reduce((s, p) => s + (p.sessoes_por_semana ?? 0), 0)
  }
  return total || null
}

// O mês tem alguma mensalidade (com ou sem plano) que o cobre, ou que acabou
// no mês anterior (à espera do pagamento). Sem isso nem treinos, o mês não
// tem treinos previstos.
export function mesPago(pagamentos: PagamentoResumo[], ano: number, mes: number): boolean {
  const fim = `${chaveMes(ano, mes)}-${String(diasNoMes(ano, mes)).padStart(2, '0')}`
  const inicio = `${chaveMes(ano, mes)}-01`
  return pagamentos.some((p) => p.data_pagamento <= fim && (p.valido_ate ?? somarDias(p.data_pagamento, 30)) >= somarDias(inicio, -31))
}

export function resumoDoMes(
  ano: number,
  mes: number,
  dados: { presencas: PresencaResumo[]; treinos: TreinoResumo[]; pagamentos: PagamentoResumo[]; frequenciaSemanal: number | null; hoje: string }
): ResumoMes {
  const chave = chaveMes(ano, mes)
  const doMes = (d: string) => d.slice(0, 7) === chave
  const treinosMes = dados.treinos.filter((t) => doMes(t.data))
  const cancelados = new Map(treinosMes.filter((t) => t.estado === 'Cancelado').map((t) => [t.id, t]))
  const presencasMes = dados.presencas.filter((p) => doMes(p.data))
  const presenteDoEvento = new Set(
    presencasMes.filter((p) => p.estado === 'Presente' && p.agenda_evento_id).map((p) => p.agenda_evento_id as string)
  )

  const realizados = presencasMes.filter(
    (p) => p.estado === 'Presente' && !(p.agenda_evento_id && cancelados.has(p.agenda_evento_id))
  ).length

  const faltas: Falta[] = []
  for (const t of cancelados.values()) {
    if ((t.motivo_cancelamento ?? '').trim() === MOTIVO_SERIE_INTERROMPIDA) continue
    const motivo = t.motivo_cancelamento?.trim() || null
    const remarcado = !!t.foi_remarcado
    faltas.push({
      data: t.data,
      motivo,
      contaComoFeito: presenteDoEvento.has(t.id),
      remarcado,
      daFicha: false,
      estado: remarcado ? 'Remarcado' : motivo && /^não avisou/i.test(motivo) ? 'Faltou' : 'Faltou (avisou)',
    })
  }
  for (const p of presencasMes) {
    if (p.estado === 'Faltou' || p.estado === 'Faltou (avisou)') {
      faltas.push({ data: p.data, motivo: null, contaComoFeito: false, remarcado: false, daFicha: true, estado: p.estado })
    }
  }
  faltas.sort((a, b) => b.data.localeCompare(a.data))
  const faltasQueContam = faltas.filter((f) => f.contaComoFeito).length

  const marcados = treinosMes.filter((t) => t.estado === 'Agendado' && t.data >= dados.hoje).length

  const comAtividade = realizados > 0 || faltas.length > 0 || marcados > 0
  const antesDosRegistos = chave < PRIMEIRO_MES_COM_SALDO
  const porSemana = antesDosRegistos
    ? null
    : porSemanaNoMes(dados.pagamentos, ano, mes) ??
    (comAtividade || mesPago(dados.pagamentos, ano, mes) ? dados.frequenciaSemanal || null : null)
  const previstos = porSemana ? Math.round((porSemana * diasNoMes(ano, mes)) / 7) : null
  const saldo = previstos == null ? null : previstos - realizados - faltasQueContam - marcados

  return { ano, mes, porSemana, previstos, realizados, faltas, faltasQueContam, marcados, saldo }
}

// Por repor hoje: o que falta do mês passado (se faltou) mais o que falta
// deste mês; treinos a mais este mês descontam no que vinha de trás.
export function porReporHoje(anterior: ResumoMes, atual: ResumoMes): { total: number; doAnterior: number; desteMes: number } | null {
  if (atual.saldo == null && anterior.saldo == null) return null
  const doAnterior = Math.max(0, anterior.saldo ?? 0)
  const saldoAtual = atual.saldo ?? 0
  const total = Math.max(0, doAnterior + saldoAtual)
  // Quanto do total vem de cada mês (o mês passado repõe-se primeiro).
  const desteMes = Math.max(0, saldoAtual)
  return { total, doAnterior: total - Math.min(total, desteMes), desteMes: Math.min(total, desteMes) }
}
