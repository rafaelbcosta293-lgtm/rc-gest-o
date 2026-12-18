// Treinos marcados a mais do que o pack pago (pedido de 18 de dezembro de
// 2026). Conta-se por mês, não por semana: um cliente pode repor numa semana
// um treino de outra. Quem paga 2× por semana tem direito, num mês de 31
// dias, à média de 2 × 31/7 = 8,9 treinos — até 9 marcados não há aviso.
//
// Um mês acima da média só não dá aviso se o cliente estiver a repor o mês
// anterior: somando os dois meses fica dentro da média dos dois, e o que
// passa deste mês não vai além de MAX_REPOSICAO treinos. Ex.: segunda dia 30
// e quarta dia 2 contam 1 treino em cada mês; quem fez menos um treino em
// novembro e o repõe a 3 de dezembro está certo.
//
// Quem tem duas mensalidades no mesmo serviço (ex.: Express 8 - Dual + Express
// 4) tem os planos somados: 2× + 1× = 3× por semana.
//
// Os números vêm da função treinos_por_mes_e_pack da base de dados.

import { MESES } from './presencas'
import { nomeCurto } from './clientes'
import type { SupabaseClient } from '@supabase/supabase-js'

export const MAX_REPOSICAO = 2

export type LinhaTreinosPack = {
  cliente_id: string
  nome: string
  servico_id: number
  servico: string | null
  sessoes_por_semana: number
  treinos_mes: number
  treinos_anterior: number
}

export type AvisoTreinosAMais = {
  clienteId: string
  nome: string
  servico: string | null
  porSemana: number
  marcados: number
  // Máximo deste mês (média do pack, arredondada para cima).
  limite: number
  anterior: number
  limiteAnterior: number
  mes: string
  mesAnterior: string
}

function diasNoMes(ano: number, mes: number) {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate()
}

function mesAnteriorDe(ano: number, mes: number) {
  return mes === 1 ? { ano: ano - 1, mes: 12 } : { ano, mes: mes - 1 }
}

// Máximo de treinos num período de `dias` dias com `porSemana` treinos por
// semana: a média, arredondada para cima (contas em inteiros, sem erros de
// vírgula: 2 × 28 / 7 dá 8 certos).
export function limiteDeTreinos(porSemana: number, dias: number) {
  return Math.ceil((porSemana * dias) / 7)
}

export function avaliarTreinosAMais(linha: LinhaTreinosPack, ano: number, mes: number): AvisoTreinosAMais | null {
  const porSemana = linha.sessoes_por_semana
  if (!porSemana || porSemana <= 0) return null
  const ant = mesAnteriorDe(ano, mes)
  const dias = diasNoMes(ano, mes)
  const diasAnt = diasNoMes(ant.ano, ant.mes)
  const limite = limiteDeTreinos(porSemana, dias)
  const n = linha.treinos_mes
  const na = linha.treinos_anterior
  if (n <= limite) return null
  // A repor o mês anterior: os dois meses juntos cabem na média dos dois e
  // a reposição é pequena.
  const reposicao = na > 0 && n + na <= limiteDeTreinos(porSemana, dias + diasAnt) && n - limite <= MAX_REPOSICAO
  if (reposicao) return null
  return {
    clienteId: linha.cliente_id,
    nome: linha.nome,
    servico: linha.servico,
    porSemana,
    marcados: n,
    limite,
    anterior: na,
    limiteAnterior: limiteDeTreinos(porSemana, diasAnt),
    mes: MESES[mes - 1].toLowerCase(),
    mesAnterior: MESES[ant.mes - 1].toLowerCase(),
  }
}

export function avisosTreinosAMais(linhas: LinhaTreinosPack[], ano: number, mes: number): AvisoTreinosAMais[] {
  return linhas
    .map((l) => avaliarTreinosAMais(l, ano, mes))
    .filter((a): a is AvisoTreinosAMais => a !== null)
    .sort((a, b) => b.marcados - b.limite - (a.marcados - a.limite) || a.nome.localeCompare(b.nome, 'pt'))
}

// "14 marcados (máx. 9) · novembro: 12 (máx. 9)" — o mês vem no título do aviso.
export function textoAviso(a: AvisoTreinosAMais) {
  const base = `${a.marcados} marcados (máx. ${a.limite})`
  return a.anterior > 0 ? `${base} · ${a.mesAnterior}: ${a.anterior} (máx. ${a.limiteAnterior})` : base
}

// Meses (primeiro dia) que o período [inicio, fimExclusivo) toca: uma
// semana pode passar de um mês para o outro.
export function mesesDoPeriodo(inicio: string, fimExclusivo: string): string[] {
  const ultimo = new Date(`${fimExclusivo}T00:00:00Z`)
  ultimo.setUTCDate(ultimo.getUTCDate() - 1)
  const a = `${inicio.slice(0, 7)}-01`
  const b = `${ultimo.toISOString().slice(0, 7)}-01`
  return a === b ? [a] : [a, b]
}

// Avisos de cada mês que o período toca. Um erro aqui não deita a Agenda
// abaixo: sem números, não há aviso.
export async function carregarTreinosAMais(
  supabase: SupabaseClient,
  estudioId: number,
  meses: string[]
): Promise<{ mes: string; avisos: AvisoTreinosAMais[] }[]> {
  try {
    const porMes = await Promise.all(
      meses.map(async (m) => {
        const { data, error } = await supabase.rpc('treinos_por_mes_e_pack', { p_estudio: estudioId, p_mes: m })
        if (error) throw new Error(error.message)
        const ano = Number(m.slice(0, 4))
        const mes = Number(m.slice(5, 7))
        return { mes: m, avisos: avisosTreinosAMais((data ?? []) as LinhaTreinosPack[], ano, mes) }
      })
    )
    // Nome como na Agenda (primeiro e último, ou o preferido).
    const ids = [...new Set(porMes.flatMap((p) => p.avisos.map((a) => a.clienteId)))]
    if (ids.length > 0) {
      const { data } = await supabase.from('clientes').select('id, nome, nome_preferido').in('id', ids)
      const nomes = new Map(
        ((data ?? []) as { id: string; nome: string; nome_preferido: string | null }[]).map((c) => [c.id, nomeCurto(c.nome, c.nome_preferido)])
      )
      for (const p of porMes) for (const a of p.avisos) a.nome = nomes.get(a.clienteId) ?? a.nome
    }
    return porMes.filter((p) => p.avisos.length > 0)
  } catch (e) {
    console.error('treinos a mais:', e)
    return []
  }
}
