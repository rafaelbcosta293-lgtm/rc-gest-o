// Envia as notificações que estão na fila (privado.notificacoes) para os
// telemóveis de cada conta (public.notificacoes_subscricoes).
//
// Chamada pela própria base (gatilho chamar_notificar) sempre que entra
// algo na fila. Sem nada na fila não faz nada, por isso pode ser chamada
// por qualquer pessoa sem perigo: o texto e o destino vêm só da base.
//
// As chaves VAPID são criadas aqui na primeira vez e guardadas em
// privado.vapid; a pública fica também em public.info ('vapid_publica'),
// onde a app a lê para pedir a subscrição.
import webpush from 'npm:web-push@3.6.7'
import postgres from 'npm:postgres@3.4.5'

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { max: 1, prepare: false })

async function chaves(): Promise<{ publica: string; privada: string }> {
  const [atual] = await sql<{ publica: string; privada: string }[]>`select publica, privada from privado.vapid`
  if (atual) return atual
  const novas = webpush.generateVAPIDKeys()
  await sql`insert into privado.vapid (publica, privada) values (${novas.publicKey}, ${novas.privateKey}) on conflict do nothing`
  const [guardada] = await sql<{ publica: string; privada: string }[]>`select publica, privada from privado.vapid`
  await sql`insert into public.info (chave, valor) values ('vapid_publica', ${guardada.publica})
            on conflict (chave) do update set valor = excluded.valor`
  return guardada
}

Deno.serve(async () => {
  try {
    const k = await chaves()
    webpush.setVapidDetails('https://rc-clientes.vercel.app', k.publica, k.privada)

    // Fica com as que vai enviar (marca já, para duas chamadas ao mesmo
    // tempo nunca enviarem a mesma duas vezes).
    const fila = await sql<{ id: number; conta_id: string; titulo: string; corpo: string; url: string }[]>`
      update privado.notificacoes set enviada_em = now()
       where id in (select id from privado.notificacoes where enviada_em is null order by id limit 200 for update skip locked)
      returning id, conta_id, titulo, corpo, url`

    let enviadas = 0
    for (const n of fila) {
      const subs = await sql<{ id: string; endpoint: string; p256dh: string; auth: string }[]>`
        select id, endpoint, p256dh, auth from public.notificacoes_subscricoes where conta_id = ${n.conta_id}`
      const resultados: string[] = []
      for (const s of subs) {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            JSON.stringify({ titulo: n.titulo, corpo: n.corpo, url: n.url, tag: `n${n.id}` }),
            { TTL: 60 * 60 * 24, urgency: 'high' }
          )
          enviadas++
          resultados.push('ok')
        } catch (e) {
          const codigo = (e as { statusCode?: number }).statusCode
          // 404/410: o telemóvel deixou de aceitar (app apagada, permissão tirada).
          if (codigo === 404 || codigo === 410) await sql`delete from public.notificacoes_subscricoes where id = ${s.id}`
          resultados.push(String(codigo ?? (e as Error).message ?? 'erro').slice(0, 60))
        }
      }
      await sql`update privado.notificacoes set resultado = ${resultados.join(',') || 'sem telemóveis'} where id = ${n.id}`
    }
    return Response.json({ fila: fila.length, enviadas })
  } catch (e) {
    return Response.json({ erro: (e as Error).message }, { status: 500 })
  }
})
