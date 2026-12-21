'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getSessaoAtual } from '@/lib/data/sessao'
import { podeAcederAdmin } from '@/lib/data/acessos'

type Resultado = { ok: true; marcacoes: number; aulas: number } | { error: string }

const DATA = /^\d{4}-\d{2}-\d{2}$/

function validar(input: { estudioIds: number[]; datas: string[] }): string | null {
  if (input.estudioIds.length === 0 || input.estudioIds.some((id) => !Number.isInteger(id) || id < 1)) return 'Escolhe o estúdio.'
  if (input.datas.length === 0) return 'Escolhe pelo menos um dia.'
  if (input.datas.length > 366 || input.datas.some((d) => !DATA.test(d))) return 'Dias inválidos.'
  return null
}

// O que já estava marcado nesses dias (fica como está): marcações da
// Agenda (um treino de grupo conta uma vez) e aulas de grupo abertas.
async function jaMarcado(supabase: Awaited<ReturnType<typeof createClient>>, estudioIds: number[], datas: string[]) {
  const [{ data: eventos }, { count: aulas }] = await Promise.all([
    supabase.from('agenda_eventos').select('id, grupo_id').in('estudio_id', estudioIds).in('data', datas).neq('estado', 'Cancelado'),
    supabase.from('aulas').select('id', { count: 'exact', head: true }).in('estudio_id', estudioIds).in('data', datas).neq('estado', 'Cancelada'),
  ])
  const marcacoes = new Set((eventos ?? []).map((e) => (e.grupo_id as string | null) ?? (e.id as string))).size
  return { marcacoes, aulas: aulas ?? 0 }
}

// Fecha o estúdio nesses dias: a Agenda e as Aulas deixam de aceitar
// marcações para lá e o horário semanal não gera aulas nesses dias.
export async function fecharDiasDoAno(input: { estudioIds: number[]; datas: string[]; motivo: string | null }): Promise<Resultado> {
  const sessao = await getSessaoAtual()
  if (!podeAcederAdmin(sessao.email)) return { error: 'Só a Administração pode fechar dias.' }
  const erro = validar(input)
  if (erro) return { error: erro }
  const supabase = await createClient()
  const motivo = input.motivo?.trim().slice(0, 120) || null
  const linhas = input.estudioIds.flatMap((estudio_id) => input.datas.map((data) => ({ estudio_id, data, motivo })))
  const { error } = await supabase.from('dias_fechados').upsert(linhas, { onConflict: 'estudio_id,data' })
  if (error) return { error: error.message }
  const marcado = await jaMarcado(supabase, input.estudioIds, input.datas)
  revalidatePath('/painel', 'layout')
  return { ok: true, ...marcado }
}

export async function reabrirDiasDoAno(input: { estudioIds: number[]; datas: string[] }): Promise<Resultado> {
  const sessao = await getSessaoAtual()
  if (!podeAcederAdmin(sessao.email)) return { error: 'Só a Administração pode reabrir dias.' }
  const erro = validar(input)
  if (erro) return { error: erro }
  const supabase = await createClient()
  const { error } = await supabase.from('dias_fechados').delete().in('estudio_id', input.estudioIds).in('data', input.datas)
  if (error) return { error: error.message }
  revalidatePath('/painel', 'layout')
  return { ok: true, marcacoes: 0, aulas: 0 }
}

// Eventos do estúdio (jantar de Natal, aniversário, …): ficam só no mapa
// do ano. O mesmo nome no mesmo dia não se repete.
export async function marcarEventoDoAno(input: { estudioIds: number[]; datas: string[]; titulo: string }): Promise<Resultado> {
  const sessao = await getSessaoAtual()
  if (!podeAcederAdmin(sessao.email)) return { error: 'Só a Administração pode marcar eventos.' }
  const erro = validar(input)
  if (erro) return { error: erro }
  const titulo = input.titulo.trim().slice(0, 120)
  if (!titulo) return { error: 'Escreve o nome do evento.' }
  const supabase = await createClient()
  const linhas = input.estudioIds.flatMap((estudio_id) => input.datas.map((data) => ({ estudio_id, data, titulo })))
  const { error } = await supabase.from('eventos_estudio').upsert(linhas, { onConflict: 'estudio_id,data,titulo', ignoreDuplicates: true })
  if (error) return { error: error.message }
  revalidatePath('/painel/admin/ferias')
  return { ok: true, marcacoes: 0, aulas: 0 }
}

export async function apagarEventosDoAno(input: { estudioIds: number[]; datas: string[] }): Promise<Resultado> {
  const sessao = await getSessaoAtual()
  if (!podeAcederAdmin(sessao.email)) return { error: 'Só a Administração pode apagar eventos.' }
  const erro = validar(input)
  if (erro) return { error: erro }
  const supabase = await createClient()
  const { error } = await supabase.from('eventos_estudio').delete().in('estudio_id', input.estudioIds).in('data', input.datas)
  if (error) return { error: error.message }
  revalidatePath('/painel/admin/ferias')
  return { ok: true, marcacoes: 0, aulas: 0 }
}
