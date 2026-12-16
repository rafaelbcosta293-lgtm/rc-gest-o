'use server'

import { headers } from 'next/headers'
import { criarSupabase } from '@/lib/supabase'

// Link de convite da conta (o código cria-se da primeira vez). Quem o
// abre deixa o nome e o telefone, e o estúdio liga-lhe.
export async function linkConvite(): Promise<{ url: string } | { erro: string }> {
  const supabase = await criarSupabase()
  const { data, error } = await supabase.rpc('meu_codigo_convite')
  if (error || !data) return { erro: 'Não foi possível criar o convite. Tente de novo.' }
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'rc-clientes.vercel.app'
  const protocolo = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')
  return { url: `${protocolo}://${host}/c/${data as string}` }
}
