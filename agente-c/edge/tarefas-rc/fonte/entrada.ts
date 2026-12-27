// Ponto de entrada da Edge Function "tarefas-rc" (projeto rc-gestao).
// Reaproveita TAL E QUAL o código da app (lib/...) — nada é reescrito;
// o esbuild junta tudo num só ficheiro (../index.ts) para o Deno.
//
// Uma só função para todas as tarefas que hoje são rotas /api/cron/*:
//   POST /functions/v1/tarefas-rc?tarefa=app-clientes        (pg_cron, minuto a minuto)
//   POST /functions/v1/tarefas-rc?tarefa=app-clientes-aviso  (gatilho da BD rc-clientes)
//   POST /functions/v1/tarefas-rc?tarefa=sms-avulsos         (pg_cron, só com fila)
//   POST /functions/v1/tarefas-rc?tarefa=lembretes-sms[&primeira=1]
//   POST /functions/v1/tarefas-rc?tarefa=aniversarios-sms
// Protegida pelo mesmo segredo de hoje (Authorization: Bearer <TAREFAS_SECRET>).
import { createAdminClient } from '@/lib/supabase/admin'
import { appClientesConfigurada } from '@/lib/appClientes/ligacao'
import { correrSincronizacao } from '@/lib/appClientes/correr'
import { processarSmsAvulsos } from '@/lib/data/smsAvulsos'
import { processarLembretesSms } from '@/lib/data/lembretesSms'
import { processarAniversariosSms } from '@/lib/data/aniversariosSms'

function segredoCerto(recebido: string | null): boolean {
  const segredos = [process.env.TAREFAS_SECRET, process.env.APP_CLIENTES_AVISO_SECRET].filter(Boolean) as string[]
  if (!recebido) return false
  const enc = new TextEncoder()
  return segredos.some((s) => {
    const a = enc.encode(recebido), b = enc.encode(`Bearer ${s}`)
    if (a.length !== b.length) return false
    let d = 0
    for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]
    return d === 0
  })
}

export async function tratar(request: Request): Promise<Response> {
  if (!segredoCerto(request.headers.get('authorization'))) return new Response('unauthorized', { status: 401 })
  const url = new URL(request.url)
  const tarefa = url.searchParams.get('tarefa') ?? ''
  const admin = createAdminClient()
  try {
    switch (tarefa) {
      case 'app-clientes': {
        if (!appClientesConfigurada()) return Response.json({ ok: true, configurada: false })
        const r = await correrSincronizacao(admin)
        if (r.correu) return Response.json({ ok: r.rel.erros.length === 0, ...r.rel })
        if (r.motivo === 'em_curso') return Response.json({ ok: true, emCurso: true })
        return Response.json({ ok: false, erro: r.erro }, { status: 500 })
      }
      case 'app-clientes-aviso': {
        if (!appClientesConfigurada()) return new Response(null, { status: 204 })
        const r = await correrSincronizacao(admin, { soPedidos: true, esperarMs: 15_000, segundosTrinco: 30 })
        return new Response(null, { status: r.correu || r.motivo === 'em_curso' ? 204 : 500 })
      }
      case 'sms-avulsos':
        return Response.json({ ok: true, ...(await processarSmsAvulsos(admin)) })
      case 'lembretes-sms':
        return Response.json({ ok: true, ...(await processarLembretesSms(admin, { incluirHoje: url.searchParams.get('primeira') === '1' })) })
      case 'aniversarios-sms':
        return Response.json({ ok: true, ...(await processarAniversariosSms(admin)) })
      default:
        return Response.json({ ok: false, erro: 'tarefa desconhecida' }, { status: 400 })
    }
  } catch (e) {
    return Response.json({ ok: false, erro: e instanceof Error ? e.message : String(e) }, { status: 500 })
  }
}
