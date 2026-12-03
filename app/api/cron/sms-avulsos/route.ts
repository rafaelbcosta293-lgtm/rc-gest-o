import { createAdminClient } from '@/lib/supabase/admin'
import { processarSmsAvulsos } from '@/lib/data/smsAvulsos'

// Fila de SMS avulsos — chamada pelo pg_cron da base de dados de minuto
// a minuto, e só quando há mensagens na fila (ver
// supabase/migrations/*_sms_avulsos.sql). Protegida pelo mesmo segredo
// da sincronização da app do cliente (ou CRON_SECRET). Não devolve
// números nem textos, só contagens.
export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET(request: Request) {
  const recebido = request.headers.get('authorization')
  const segredos = [process.env.APP_CLIENTES_CRON_SECRET, process.env.CRON_SECRET].filter(Boolean)
  if (!segredos.some((s) => recebido === `Bearer ${s}`)) {
    return new Response('unauthorized', { status: 401 })
  }

  try {
    const resumo = await processarSmsAvulsos(createAdminClient())
    return Response.json({ ok: true, ...resumo })
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message : String(erro)
    console.error('[sms-avulsos] falhou:', mensagem)
    return Response.json({ ok: false, error: mensagem }, { status: 500 })
  }
}
