'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import {
  CHAVE_TEMPLATE_LEMBRETE,
  CHAVE_TEMPLATE_LEMBRETE_SABADO,
} from '@/lib/data/lembretesSms'
import { enviarSms } from '@/lib/sms/gateway'

const ROTA = '/painel/admin/lembretes-sms'

export async function guardarTemplateLembrete(formData: FormData) {
  const valor = (formData.get('valor') as string)?.trim() || null
  const chave = formData.get('tipo') === 'sabado' ? CHAVE_TEMPLATE_LEMBRETE_SABADO : CHAVE_TEMPLATE_LEMBRETE
  const supabase = await createClient()

  const { error } = await supabase.from('config').upsert({ chave, valor }, { onConflict: 'chave' })

  if (error) {
    redirect(`${ROTA}?error=${encodeURIComponent(error.message)}`)
  }

  revalidatePath(ROTA)
  redirect(`${ROTA}?guardado=${chave === CHAVE_TEMPLATE_LEMBRETE_SABADO ? 'sabado' : 'diario'}`)
}

export async function enviarSmsTeste(formData: FormData) {
  const estudioSlug = formData.get('estudio_slug') as string
  const telefone = (formData.get('telefone') as string)?.trim()
  const texto = (formData.get('texto') as string)?.trim()

  if (!telefone || !texto) {
    redirect(`${ROTA}?erroTeste=${encodeURIComponent('Indica o número e o texto da mensagem.')}`)
  }

  const resultado = await enviarSms(estudioSlug, telefone, texto)

  if (!resultado.ok) {
    redirect(`${ROTA}?erroTeste=${encodeURIComponent(resultado.mensagem)}`)
  }

  redirect(`${ROTA}?testeEnviado=${estudioSlug}`)
}
