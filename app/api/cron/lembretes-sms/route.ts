import { createAdminClient } from '@/lib/supabase/admin'
import { processarLembretesSms } from '@/lib/data/lembretesSms'

// Disparado todos os dias às 10h UTC (10h em Lisboa no inverno, 11h no
// verão) pelo Cron do Vercel (ver vercel.json). Há mais duas passagens
// pela agenda — perto do meio-dia (11h UTC) e ao fim do dia (19h UTC),
// em /api/cron/lembretes-sms-meio-dia e -noite — para enviar os
// lembretes das marcações feitas depois do envio das 10h; cada uma só
// envia o que ainda não saiu. O GitHub Actions (.github/workflows/lembretes-sms.yml)
// falhava em disparar à hora certa sem aviso, por isso deixou de ser o
// agendador; fica só disponível para disparar à mão, com as tentativas
// espaçadas de 1 minuto quando o gateway está offline. Protegido por
// CRON_SECRET, como os outros crons (o Vercel Cron já inclui este
// cabeçalho sozinho, por a variável estar configurada no projeto).
export const dynamic = 'force-dynamic'
// Com o telemóvel sem resposta, cada passagem tenta de novo (até ~2 min).
export const maxDuration = 300

export async function GET(request: Request) {
  const esperado = process.env.CRON_SECRET
  const recebido = request.headers.get('authorization')
  if (!esperado || recebido !== `Bearer ${esperado}`) {
    return new Response('unauthorized', { status: 401 })
  }

  const admin = createAdminClient()

  try {
    // A passagem das 10h (esta rota; as outras horas reutilizam este
    // GET noutro caminho) também avisa o que ficou por avisar para hoje:
    // marcações feitas depois da última passagem da véspera ou fora da
    // janela do envio imediato da Agenda.
    const primeiraDoDia = new URL(request.url).pathname.replace(/\/$/, '').endsWith('/api/cron/lembretes-sms')
    const resultado = await processarLembretesSms(admin, { incluirHoje: primeiraDoDia })
    return Response.json({ ok: true, ...resultado })
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message : String(erro)
    return Response.json({ ok: false, error: mensagem }, { status: 500 })
  }
}
