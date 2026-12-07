import { timingSafeEqual } from 'node:crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import { appClientesConfigurada } from '@/lib/appClientes/ligacao'
import { correrSincronizacao } from '@/lib/appClientes/correr'

// "Campainha" da app do cliente: quando um cliente faz um pedido
// (reservar, cancelar, desmarcar), a base de dados da app toca aqui e a
// gestão vai buscá-lo logo, em vez de esperar pela volta do minuto.
//
// É só um toque: não recebe o pedido nem devolve dado nenhum (responde
// sempre vazio). A gestão é que vai à base da app, com as suas próprias
// credenciais, ler e validar o pedido — exatamente como na volta normal.
// O segredo (APP_CLIENTES_AVISO_SECRET) é só desta rota: não abre mais
// nada na gestão, e quem o tivesse só conseguiria pedir "sincroniza
// agora" (com o trinco, nunca duas voltas ao mesmo tempo).
export const dynamic = 'force-dynamic'
export const maxDuration = 60

function segredoCerto(recebido: string | null): boolean {
  const segredo = process.env.APP_CLIENTES_AVISO_SECRET
  if (!segredo || !recebido) return false
  const a = Buffer.from(recebido)
  const b = Buffer.from(`Bearer ${segredo}`)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function POST(request: Request) {
  if (!segredoCerto(request.headers.get('authorization'))) return new Response(null, { status: 401 })
  if (!appClientesConfigurada()) return new Response(null, { status: 204 })

  // Se a volta do minuto estiver a meio, espera por ela (pode ter lido
  // os pedidos antes de este entrar) e corre a seguir.
  const r = await correrSincronizacao(createAdminClient(), { soPedidos: true, esperarMs: 15_000, segundosTrinco: 30 })
  return new Response(null, { status: r.correu || r.motivo === 'em_curso' ? 204 : 500 })
}
