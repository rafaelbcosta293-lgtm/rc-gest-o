'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { chaveAtivoDispositivo, autorizarEsteComputador, removerAutorizacaoEsteComputador } from '@/lib/data/dispositivo'
import { CHAVES_ZSGO } from '@/lib/data/configZsgo'

const ROTA = '/painel/admin/acessos'

function campoOuNull(formData: FormData, nome: string) {
  const v = formData.get(nome)
  if (typeof v !== 'string' || v.trim() === '') return null
  return v.trim()
}

// Os códigos do ZS Go também se guardam em Serviços / Produtos (artigos):
// volta-se à página de onde veio, só entre estas duas.
const DESTINOS_ZSGO = [ROTA, '/painel/admin/servicos']

function voltar(erro?: string, rota: string = ROTA): never {
  revalidatePath(rota)
  redirect(erro ? `${rota}?error=${encodeURIComponent(erro)}` : `${rota}?ok=1`)
}

// Configuração do ZS Go (métodos de pagamento e artigos). Só aceita as
// chaves conhecidas; usa upsert porque a linha pode ainda não existir.
export async function guardarConfigZsgo(formData: FormData) {
  const chave = String(formData.get('chave') ?? '')
  const pedido = String(formData.get('destino') ?? '')
  const destino = DESTINOS_ZSGO.includes(pedido) ? pedido : ROTA
  const doPlano = /^zsgo_produto_plano_[0-9a-f-]{36}$/.test(chave)
  if (!doPlano && !CHAVES_ZSGO.some((c) => c.chave === chave)) voltar('Definição desconhecida.', destino)
  const supabase = await createClient()
  const { error } = await supabase.from('config').upsert({ chave, valor: campoOuNull(formData, 'valor') }, { onConflict: 'chave' })
  if (error) voltar(error.message, destino)
  voltar(undefined, destino)
}

// Password de acesso a Administração/Coordenação — o campo fica sempre em
// branco (nunca mostra a password atual). Só grava quando se escreve
// algo de novo, para não se apagar sem querer ao guardar o formulário
// vazio. Usa upsert porque a linha em "config" pode ainda não existir.
export async function guardarSenha(formData: FormData) {
  const chave = formData.get('chave') as string
  const senha = campoOuNull(formData, 'senha')
  if (!senha) voltar()
  const supabase = await createClient()
  const { error } = await supabase.from('config').upsert({ chave, valor: senha }, { onConflict: 'chave' })
  if (error) voltar(error.message)
  voltar()
}

// Liga/desliga a restrição por computador da conta partilhada de um
// estúdio (ver lib/data/dispositivo.ts). Autoriza sempre primeiro todos
// os computadores desse estúdio antes de ativar, para não ficarem
// presos fora da própria conta.
export async function alternarRestricaoDispositivo(formData: FormData) {
  const estudio = formData.get('estudio') as string
  const ativo = formData.get('ativo') === 'on'
  const chave = chaveAtivoDispositivo(estudio)
  if (!chave) voltar()
  const supabase = await createClient()
  const { error } = await supabase.from('config').upsert({ chave, valor: ativo ? 'sim' : null }, { onConflict: 'chave' })
  if (error) voltar(error.message)
  voltar()
}

// Autoriza/remove a autorização do computador onde se está a clicar
// (cookie local a este browser, nunca guardado no servidor).
export async function autorizarEsteComputadorAction(formData: FormData) {
  await autorizarEsteComputador(formData.get('estudio') as string)
  voltar()
}

export async function removerAutorizacaoEsteComputadorAction(formData: FormData) {
  await removerAutorizacaoEsteComputador(formData.get('estudio') as string)
  voltar()
}
