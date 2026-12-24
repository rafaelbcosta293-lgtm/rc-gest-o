'use server'

import { criarSupabase } from '@/lib/supabase'

// Guarda (ou apaga) o telemóvel desta conta para receber notificações.
// A base só aceita a conta de quem tem a sessão iniciada (auth.uid()).
export async function guardarSubscricao(s: { endpoint: string; p256dh: string; auth: string }): Promise<{ ok: true } | { erro: string }> {
  const supabase = await criarSupabase()
  const { error } = await supabase.rpc('guardar_subscricao', { p_endpoint: s.endpoint, p_p256dh: s.p256dh, p_auth: s.auth })
  return error ? { erro: 'Não foi possível ligar as notificações. Tente outra vez.' } : { ok: true }
}

export async function apagarSubscricao(endpoint: string): Promise<{ ok: true } | { erro: string }> {
  const supabase = await criarSupabase()
  const { error } = await supabase.rpc('apagar_subscricao', { p_endpoint: endpoint })
  return error ? { erro: 'Não foi possível desligar. Tente outra vez.' } : { ok: true }
}
