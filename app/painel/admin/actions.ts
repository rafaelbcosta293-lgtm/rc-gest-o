'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { tentarDesbloquear } from '@/lib/data/gate'
import { caminhoSeguro } from '@/lib/caminhoSeguro'

export async function desbloquearAdmin(formData: FormData) {
  const destino = caminhoSeguro(formData.get('destino'), '/painel/admin')
  const senha = formData.get('senha') as string
  const supabase = await createClient()

  const ok = await tentarDesbloquear(supabase, 'admin', senha)
  if (!ok) {
    redirect(`${destino}?erroSenha=1`)
  }

  redirect(destino)
}
