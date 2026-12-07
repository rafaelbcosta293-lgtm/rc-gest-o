import { createAdminClient } from '@/lib/supabase/admin'
import { appClientesConfigurada } from '@/lib/appClientes/ligacao'
import { correrSincronizacao } from '@/lib/appClientes/correr'

// Sincronização com a app do cliente — chamada pelo pg_cron da base da
// gestão de minuto a minuto, e só quando há contas na app (ver
// supabase/migrations/*_app_clientes_cron*.sql; começou de 20 em 20
// segundos, o que gastava processamento do servidor sem necessidade).
// Os pedidos dos clientes não esperam por esta volta: a app avisa na
// hora (ver app/api/app-clientes/aviso). Esta fica como rede de
// segurança e para manter a cópia dos dados em dia.
// Protegida por APP_CLIENTES_CRON_SECRET (ou CRON_SECRET). Não devolve
// dados nenhuns, só contagens.
export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET(request: Request) {
  const recebido = request.headers.get('authorization')
  const segredos = [process.env.APP_CLIENTES_CRON_SECRET, process.env.CRON_SECRET].filter(Boolean)
  if (!segredos.some((s) => recebido === `Bearer ${s}`)) {
    return new Response('unauthorized', { status: 401 })
  }
  if (!appClientesConfigurada()) return Response.json({ ok: true, configurada: false })

  const r = await correrSincronizacao(createAdminClient())
  if (r.correu) return Response.json({ ok: r.rel.erros.length === 0, ...r.rel })
  if (r.motivo === 'em_curso') return Response.json({ ok: true, emCurso: true })
  return Response.json({ ok: false, erro: r.erro }, { status: 500 })
}
