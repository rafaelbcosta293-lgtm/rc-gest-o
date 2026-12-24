'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getSessaoAtual } from '@/lib/data/sessao'
import { podeAcederCoordenacao } from '@/lib/data/acessos'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { criarLeadAutomatica } from '@/lib/data/leads'
import { normalizarTelefoneSms } from '@/lib/sms/gateway'
import { juntarALeadAberta } from '@/lib/appClientes/recebidos'
import { ORIGEM_RECOMENDACAO } from '@/lib/data/recomendacoes'

type Resultado = { ok: true } | { error: string }

async function clienteDaCoordenacao(clienteId: string) {
  const sessao = await getSessaoAtual()
  if (!podeAcederCoordenacao(sessao.email)) throw new Error('Sem acesso à Coordenação.')
  const supabase = await createClient()
  const { data } = await supabase.from('clientes').select('id, nome, estudio_id, estudios(slug)').eq('id', clienteId).maybeSingle()
  const cliente = data as unknown as { id: string; nome: string; estudio_id: number; estudios: { slug: string } | null } | null
  return { sessao, supabase, cliente }
}

// "Já pedi" / "Não pedir a esta pessoa": fica no histórico do cliente.
export async function registarPedido(input: { clienteId: string; recomendacao: 'pedida' | 'nao_pedir' }): Promise<Resultado> {
  const { sessao, supabase, cliente } = await clienteDaCoordenacao(input.clienteId)
  if (!cliente) return { error: 'Cliente não encontrado.' }
  if (input.recomendacao !== 'pedida' && input.recomendacao !== 'nao_pedir') return { error: 'Pedido inválido.' }
  const { error } = await supabase.from('activities').insert({
    estudio_id: cliente.estudio_id,
    cliente_id: cliente.id,
    tipo: 'WhatsApp',
    descricao: input.recomendacao === 'pedida' ? 'Pedida uma recomendação' : 'Não pedir recomendações',
    metadados: { recomendacao: input.recomendacao },
    criado_por: sessao.userId,
  })
  if (error) return { error: error.message }
  revalidatePath('/painel/coordenacao/recomendacoes')
  return { ok: true }
}

// O cliente deu o contacto de um amigo: entra no funil como lead quente,
// com quem recomendou na nota. Se já houver uma lead em aberto com o mesmo
// telefone, junta-se a essa.
export async function registarAmigo(input: { clienteId: string; nome: string; telefone: string; sabe: boolean }): Promise<Resultado> {
  const { supabase, cliente } = await clienteDaCoordenacao(input.clienteId)
  if (!cliente) return { error: 'Cliente não encontrado.' }
  const nome = input.nome.trim().slice(0, 80)
  if (!nome) return { error: 'Escreva o nome do amigo.' }
  const telefone = normalizarTelefoneSms(input.telefone)
  if (!telefone) return { error: 'Número de telemóvel inválido.' }
  if (!input.sabe) return { error: 'Confirme que a pessoa sabe que a vamos contactar.' }
  const hoje = hojeEmLisboa()
  const nota = `Recomendado(a) por ${cliente.nome}. Sabe que vai ser contactado(a).`
  const r = await criarLeadAutomatica(supabase, {
    estudioId: cliente.estudio_id,
    nome,
    telefone,
    email: null,
    origem: ORIGEM_RECOMENDACAO,
    nota,
    temperatura: 'Quente',
    proximoContacto: hoje,
  })
  if ('error' in r) return r
  if (r.duplicado && !(await juntarALeadAberta(supabase, r.id, nota, hoje))) {
    return { error: 'Já existe uma lead com este número, mas não deu para a atualizar.' }
  }
  revalidatePath('/painel/coordenacao/recomendacoes')
  revalidatePath('/painel/coordenacao/leads-do-dia')
  if (cliente.estudios?.slug) revalidatePath(`/painel/${cliente.estudios.slug}/leads`)
  return { ok: true }
}
