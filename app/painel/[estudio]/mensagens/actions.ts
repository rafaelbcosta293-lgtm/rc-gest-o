'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getEstudioPorSlug } from '@/lib/data/estudios'
import { podeAcederEstudio, podeAcederEstudioAprovado } from '@/lib/data/acessos'
import { processarLembretesSmsDoEstudio } from '@/lib/data/lembretesSms'

// "Reenviar lembretes" na página Mensagens de cada estúdio: a mesma
// passagem do envio automático, só para este estúdio (ex.: assim que o
// telemóvel volta a ficar ligado). A equipa do estúdio pode usá-lo; por
// isso confirma-se primeiro que quem carrega tem acesso a este estúdio.
export async function reenviarLembretesDoEstudio(formData: FormData) {
  const slug = String(formData.get('estudio_slug') ?? '')
  const rota = `/painel/${slug}/mensagens`
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  const estudio = await getEstudioPorSlug(supabase, slug)
  const user = data.user
  const autorizado =
    !!user && !!estudio && (podeAcederEstudio(user.email ?? null, slug) || (await podeAcederEstudioAprovado(supabase, user.id, estudio.id)))
  if (!autorizado) redirect(`${rota}?erro=${encodeURIComponent('Sem acesso a este estúdio.')}`)

  const resultado = await processarLembretesSmsDoEstudio(createAdminClient(), slug)
  revalidatePath(rota)
  redirect(
    `${rota}?enviados=${resultado.enviados}&rejeitados=${resultado.falhasPorNumero}` +
      `&porEnviar=${resultado.pendentesRestantes}&offline=${resultado.gatewayOffline}`
  )
}
