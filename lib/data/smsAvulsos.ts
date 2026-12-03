import type { SupabaseClient } from '@supabase/supabase-js'
import { enviarSms, estadoDoSms } from '@/lib/sms/gateway'

// SMS avulsos: mensagens soltas (fora dos lembretes e dos parabéns) que
// saem pelo telemóvel de um estúdio. Ficam numa fila (tabela
// sms_avulsos) e saem UMA DE CADA VEZ: a seguinte só sai depois de o
// telemóvel confirmar que a anterior foi mesmo enviada. Se uma ficar
// por confirmar, a fila desse estúdio pára — antes parar do que
// despejar mensagens sem saber o que lhes aconteceu.

export type SmsAvulso = {
  id: string
  estudio_id: number
  destinatario: string | null
  telefone: string
  texto: string
  estado: 'pendente' | 'a_enviar' | 'aceite' | 'enviado' | 'falhou'
  gateway_id: string | null
  tentativas: number
}

export type ResumoSmsAvulsos = { enviados: number; falhados: number; porConfirmar: number; pendentes: number }

// Tentativas de entrega ao telemóvel antes de desistir de uma mensagem.
export const MAX_TENTATIVAS = 5
const ESPERA_ENTRE_PERGUNTAS_MS = 4_000

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))

// A fila de um estúdio está presa enquanto houver uma mensagem entregue
// ao telemóvel (ou a meio da entrega) sem confirmação de envio.
export function filaPresa(mensagens: Pick<SmsAvulso, 'estado'>[]): boolean {
  return mensagens.some((m) => m.estado === 'aceite' || m.estado === 'a_enviar')
}

async function confirmar(admin: SupabaseClient, slug: string, m: SmsAvulso): Promise<SmsAvulso['estado']> {
  if (!m.gateway_id) return m.estado
  const r = await estadoDoSms(slug, m.gateway_id)
  if (!r.ok) {
    await admin.from('sms_avulsos').update({ erro: `Sem confirmação: ${r.mensagem}`.slice(0, 500) }).eq('id', m.id)
    return 'aceite'
  }
  if (r.estado === 'enviado') {
    await admin.from('sms_avulsos').update({ estado: 'enviado', enviado_em: new Date().toISOString(), erro: null }).eq('id', m.id)
  } else if (r.estado === 'falhou') {
    await admin.from('sms_avulsos').update({ estado: 'falhou', erro: `O telemóvel não conseguiu enviar: ${r.detalhe}`.slice(0, 500) }).eq('id', m.id)
  }
  return r.estado === 'a_aguardar' ? 'aceite' : r.estado
}

async function processarEstudio(
  admin: SupabaseClient,
  estudio: { id: number; slug: string },
  ate: number,
  resumo: ResumoSmsAvulsos
) {
  while (Date.now() < ate) {
    const { data } = await admin
      .from('sms_avulsos')
      .select('id, estudio_id, destinatario, telefone, texto, estado, gateway_id, tentativas')
      .eq('estudio_id', estudio.id)
      .in('estado', ['pendente', 'a_enviar', 'aceite'])
      .order('ordem', { ascending: true })
      .order('criado_em', { ascending: true })
    const fila = (data ?? []) as SmsAvulso[]
    if (fila.length === 0) return

    // 1) Há uma entregue ao telemóvel por confirmar? Pergunta por ela.
    const porConfirmar = fila.find((m) => m.estado === 'aceite')
    if (porConfirmar) {
      const estado = await confirmar(admin, estudio.slug, porConfirmar)
      if (estado === 'enviado') resumo.enviados++
      else if (estado === 'falhou') resumo.falhados++
      else await esperar(ESPERA_ENTRE_PERGUNTAS_MS)
      continue
    }
    // Uma que ficou a meio da entrega (o servidor caiu nesse instante):
    // não se sabe se saiu, por isso não se repete nem se avança.
    if (filaPresa(fila)) return

    // 2) Entrega a seguinte ao telemóvel — só uma.
    const proxima = fila[0]
    const { data: reclamada } = await admin
      .from('sms_avulsos')
      .update({ estado: 'a_enviar' })
      .eq('id', proxima.id)
      .eq('estado', 'pendente')
      .select('id')
    if (!reclamada?.length) return // outra passagem pegou nela

    const r = await enviarSms(estudio.slug, proxima.telefone, proxima.texto)
    if (r.ok) {
      await admin
        .from('sms_avulsos')
        .update({ estado: 'aceite', gateway_id: r.id ?? null, aceite_em: new Date().toISOString(), erro: r.id ? null : 'O telemóvel aceitou mas não deu número à mensagem — não dá para confirmar o envio.' })
        .eq('id', proxima.id)
      if (!r.id) return
      await esperar(ESPERA_ENTRE_PERGUNTAS_MS)
      continue
    }

    // Número recusado: é desta mensagem, não vale a pena repetir. Telemóvel
    // sem resposta: fica para a passagem seguinte, até ao limite.
    const tentativas = proxima.tentativas + 1
    const desiste = r.tipo === 'rejeitado' || tentativas >= MAX_TENTATIVAS
    await admin
      .from('sms_avulsos')
      .update({ estado: desiste ? 'falhou' : 'pendente', tentativas, erro: r.mensagem.slice(0, 500) })
      .eq('id', proxima.id)
    if (desiste) {
      resumo.falhados++
      continue
    }
    return
  }
}

export async function processarSmsAvulsos(admin: SupabaseClient, orcamentoMs = 40_000): Promise<ResumoSmsAvulsos> {
  const ate = Date.now() + orcamentoMs
  const resumo: ResumoSmsAvulsos = { enviados: 0, falhados: 0, porConfirmar: 0, pendentes: 0 }
  const { data: estudios } = await admin.from('estudios').select('id, slug')
  // Cada estúdio tem o seu telemóvel, por isso as filas andam em paralelo.
  await Promise.all(((estudios ?? []) as { id: number; slug: string }[]).map((e) => processarEstudio(admin, e, ate, resumo)))

  const { data: resto } = await admin.from('sms_avulsos').select('estado').in('estado', ['pendente', 'a_enviar', 'aceite'])
  for (const m of (resto ?? []) as Pick<SmsAvulso, 'estado'>[]) {
    if (m.estado === 'pendente') resumo.pendentes++
    else resumo.porConfirmar++
  }
  return resumo
}
