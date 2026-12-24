'use server'

import { revalidatePath } from 'next/cache'
import { criarSupabase } from '@/lib/supabase'

// O cliente só cria PEDIDOS; a gestão valida-os (vagas, janela de reserva,
// mensalidade, prazos) e responde — em regra em poucos segundos (a base de
// dados avisa a gestão na hora), no pior caso na volta do minuto.
export type ResultadoPedido = { id: string } | { erro: string }
const TIPOS = ['inscrever_aula', 'cancelar_aula', 'desmarcar_treino', 'lista_espera', 'sair_lista_espera', 'responder_aviso', 'interesse_servico', 'voucher', 'checkin', 'marcar_nutricao', 'desmarcar_nutricao', 'confirmar_nutricao'] as const
export type TipoPedido = (typeof TIPOS)[number]

export async function criarPedido(tipo: TipoPedido, alvo: string, nota?: string): Promise<ResultadoPedido> {
  if (!(TIPOS as readonly string[]).includes(tipo)) return { erro: 'Pedido inválido.' }
  if (!/^[0-9a-f-]{36}$/i.test(alvo)) return { erro: 'Pedido inválido.' }
  const supabase = await criarSupabase()
  const { data, error } = await supabase
    .from('pedidos')
    .insert({ tipo, alvo, nota: nota?.trim().slice(0, 300) || null })
    .select('id')
    .single()
  // Erros das regras da base de dados (raise exception) já vêm em
  // português para o cliente; os restantes ficam genéricos.
  if (error || !data) return { erro: error?.code === 'P0001' ? error.message : 'Não foi possível enviar o pedido. Tente de novo.' }
  return { id: data.id as string }
}

export async function estadoPedido(id: string): Promise<{ estado: string; resposta: string | null } | null> {
  const supabase = await criarSupabase()
  const { data } = await supabase.from('pedidos').select('estado, resposta').eq('id', id).maybeSingle()
  return data ?? null
}

// Espera no servidor (até `ms`, no máximo 9 s) que o estúdio responda ao
// pedido: o telemóvel faz uma ou duas perguntas em vez de uma por segundo.
export async function esperarPedido(id: string, ms: number): Promise<{ estado: string; resposta: string | null } | null> {
  const supabase = await criarSupabase()
  const ate = Date.now() + Math.min(Math.max(ms, 0), 9_000)
  for (;;) {
    const { data } = await supabase.from('pedidos').select('estado, resposta').eq('id', id).maybeSingle()
    if (!data || data.estado !== 'pendente' || Date.now() + 700 > ate) return data ?? null
    await new Promise((ok) => setTimeout(ok, 700))
  }
}

export async function atualizar() {
  revalidatePath('/', 'layout')
}
