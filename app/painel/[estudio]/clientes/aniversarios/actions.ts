'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { processarAniversariosSmsDoEstudio } from '@/lib/data/aniversariosSms'
import { getEstudioPorSlug } from '@/lib/data/estudios'
import { podeAcederEstudio, podeAcederEstudioAprovado } from '@/lib/data/acessos'

export async function marcarEnviado(formData: FormData) {
  const estudioSlug = formData.get('estudio_slug') as string
  const clienteId = formData.get('cliente_id') as string
  const ano = Number(formData.get('ano'))
  const supabase = await createClient()
  const { data: userData } = await supabase.auth.getUser()

  const { error } = await supabase.from('envios_aniversario').insert({
    cliente_id: clienteId,
    ano,
    enviado_por: userData.user?.id ?? null,
  })

  if (error) {
    redirect(`/painel/${estudioSlug}/clientes/aniversarios?error=${encodeURIComponent(error.message)}`)
  }

  revalidatePath(`/painel/${estudioSlug}/clientes/aniversarios`)
  redirect(`/painel/${estudioSlug}/clientes/aniversarios`)
}

export async function desfazerEnvio(formData: FormData) {
  const estudioSlug = formData.get('estudio_slug') as string
  const id = formData.get('id') as string
  const supabase = await createClient()

  const { error } = await supabase.from('envios_aniversario').delete().eq('id', id)

  if (error) {
    redirect(`/painel/${estudioSlug}/clientes/aniversarios?error=${encodeURIComponent(error.message)}`)
  }

  revalidatePath(`/painel/${estudioSlug}/clientes/aniversarios`)
  redirect(`/painel/${estudioSlug}/clientes/aniversarios`)
}

// "Tentar Reenvio de Parabéns Pendentes" — mesma lógica do cron diário,
// chamada manualmente para este estúdio (ex.: assim que o telemóvel
// volta a ficar online).
export async function reenviarAniversariosPendentes(formData: FormData) {
  const estudioSlug = String(formData.get('estudio_slug') ?? '')
  // Envia SMS com a chave de administrador: primeiro confirma-se que quem
  // carrega tem acesso a este estúdio (como em Mensagens).
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  const estudio = await getEstudioPorSlug(supabase, estudioSlug)
  const user = data.user
  const autorizado =
    !!user && !!estudio && (podeAcederEstudio(user.email ?? null, estudioSlug) || (await podeAcederEstudioAprovado(supabase, user.id, estudio.id)))
  if (!autorizado) redirect(`/painel/${estudioSlug}/clientes/aniversarios?error=${encodeURIComponent('Sem acesso a este estúdio.')}`)
  const admin = createAdminClient()
  const resultado = await processarAniversariosSmsDoEstudio(admin, estudioSlug)

  revalidatePath(`/painel/${estudioSlug}/clientes/aniversarios`)
  redirect(
    `/painel/${estudioSlug}/clientes/aniversarios?reenvioEnviados=${resultado.enviados}` +
      `&reenvioFalhas=${resultado.falhasPorNumero}&reenvioPendentes=${resultado.pendentesRestantes}` +
      `&reenvioOffline=${resultado.gatewayOffline}`
  )
}

export async function guardarConfigAniversario(formData: FormData) {
  const estudioSlug = formData.get('estudio_slug') as string
  const chave = formData.get('chave') as string
  const valor = (formData.get('valor') as string) || null
  const supabase = await createClient()

  const { error } = await supabase.from('config').update({ valor }).eq('chave', chave)

  if (error) {
    redirect(`/painel/${estudioSlug}/clientes/aniversarios?error=${encodeURIComponent(error.message)}`)
  }

  revalidatePath(`/painel/${estudioSlug}/clientes/aniversarios`)
  redirect(`/painel/${estudioSlug}/clientes/aniversarios`)
}
