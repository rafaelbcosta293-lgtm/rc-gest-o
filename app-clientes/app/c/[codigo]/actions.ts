'use server'

import { criarSupabase } from '@/lib/supabase'

export type EstadoConvite = { erro?: string; ok?: boolean } | undefined

// Quem recebeu um convite deixa o nome e o telefone. A base de dados
// valida (consentimento, telefone, limites) e a gestão cria a lead.
export async function registarConvite(_: EstadoConvite, formData: FormData): Promise<EstadoConvite> {
  const codigo = String(formData.get('codigo') ?? '').slice(0, 20)
  const nome = String(formData.get('nome') ?? '').slice(0, 120)
  const telefone = String(formData.get('telefone') ?? '').slice(0, 30)
  const interesse = String(formData.get('interesse') ?? '').slice(0, 60)
  const consentimento = formData.get('consentimento') === 'on'
  const supabase = await criarSupabase()
  const { error } = await supabase.rpc('registar_convite', {
    p_codigo: codigo,
    p_nome: nome,
    p_telefone: telefone,
    p_interesse: interesse || null,
    p_consentimento: consentimento,
  })
  if (error) return { erro: error.code === 'P0001' ? error.message : 'Não foi possível enviar. Tente de novo.' }
  return { ok: true }
}
