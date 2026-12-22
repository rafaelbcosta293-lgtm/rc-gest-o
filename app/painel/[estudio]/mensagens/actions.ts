'use server'

import { contarParabensPorEnviar, parabensJaSairam } from '@/lib/data/estadoMensagens'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getEstudioPorSlug } from '@/lib/data/estudios'
import { podeAcederEstudio, podeAcederEstudioAprovado } from '@/lib/data/acessos'
import { processarLembretesSmsDoEstudio } from '@/lib/data/lembretesSms'
import { processarAniversariosSmsDoEstudio } from '@/lib/data/aniversariosSms'

// "Reenviar" na página Mensagens (lembretes e parabéns) de cada estúdio: a mesma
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

  // Lembretes e parabéns de aniversário por enviar, um a seguir ao outro
  // (o mesmo telemóvel). Se o telemóvel não responder aos lembretes, não
  // vale a pena tentar logo os parabéns.
  const admin = createAdminClient()
  const lembretes = await processarLembretesSmsDoEstudio(admin, slug)
  // Os parabéns só saem depois do envio da manhã (9:10 UTC): antes disso
  // ficam à espera, mesmo que se carregue em Reenviar.
  const parabens =
    lembretes.gatewayOffline || !parabensJaSairam()
      ? {
          enviados: 0,
          falhasPorNumero: 0,
          pendentesRestantes: lembretes.gatewayOffline ? await contarParabensPorEnviar(admin, estudio!.id) : 0,
          gatewayOffline: lembretes.gatewayOffline,
        }
      : await processarAniversariosSmsDoEstudio(admin, slug)
  revalidatePath(rota)
  redirect(
    `${rota}?enviados=${lembretes.enviados + parabens.enviados}&rejeitados=${lembretes.falhasPorNumero + parabens.falhasPorNumero}` +
      `&porEnviar=${lembretes.pendentesRestantes + parabens.pendentesRestantes}&offline=${lembretes.gatewayOffline || parabens.gatewayOffline}`
  )
}
