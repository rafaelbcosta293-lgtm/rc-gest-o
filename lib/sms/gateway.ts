// Cliente para o SMS Gate (android-sms-gateway, app instalada no
// telemóvel que faz de gateway) — API "3rdparty" v1, autenticação
// HTTP Basic com o utilizador/password definidos na própria app do
// telemóvel. Documentação: https://docs.sms-gate.app
//
// Cada estúdio tem o seu próprio telemóvel/gateway — por isso as
// credenciais vêm de três variáveis por estúdio:
// SMS_GATEWAY_{URL,USERNAME,PASSWORD}_FATIMA e o equivalente _LEIRIA.
//
// Se o telemóvel/instância self-hosted usar uma versão da API que
// difira neste detalhe, este é o único sítio a ajustar.
const CAMINHO_ENVIO = '/3rdparty/v1/message'
const TIMEOUT_MS = 15_000

export type ResultadoEnvioSms =
  // "id" é o número que o telemóvel dá à mensagem — serve para lhe
  // perguntar depois se ela saiu mesmo (ver estadoDoSms).
  | { ok: true; id?: string }
  | { ok: false; tipo: 'offline'; mensagem: string }
  | { ok: false; tipo: 'rejeitado'; mensagem: string }
  | { ok: false; tipo: 'configuracao'; mensagem: string }

// Normaliza para o formato internacional que o gateway espera. Os
// números na app nem sempre têm o "+351" (ver limpeza feita em
// Clientes) — assume-se Portugal quando não há indicação de outro
// país. Devolve null quando não há dados suficientes para enviar.
export function normalizarTelefoneSms(telefone: string | null): string | null {
  if (!telefone) return null
  const limpo = telefone.replace(/[\s()-]/g, '')
  if (!limpo) return null
  if (limpo.startsWith('+')) return limpo
  if (/^9\d{8}$/.test(limpo)) return `+351${limpo}`
  if (/^351\d{9}$/.test(limpo)) return `+${limpo}`
  return null
}

function credenciaisDoEstudio(estudioSlug: string): {
  url: string | undefined
  utilizador: string | undefined
  password: string | undefined
} {
  const sufixo = estudioSlug.toUpperCase()
  return {
    url: process.env[`SMS_GATEWAY_URL_${sufixo}`],
    utilizador: process.env[`SMS_GATEWAY_USERNAME_${sufixo}`],
    password: process.env[`SMS_GATEWAY_PASSWORD_${sufixo}`],
  }
}

// Prioridades "normais" do SMS Gate vão de 0 a 99 (a partir de 100 a
// mensagem salta os limites de envio do telemóvel — não é o que se
// quer aqui) e as baixas de -128 a -1. O telemóvel envia primeiro as de
// prioridade mais alta.
const PRIORIDADE_MAX = 99
const PRIORIDADE_MIN = -128

// Prioridade para a mensagem nº `indice` (0 = primeira) de uma lista que
// tem de sair por ordem: a primeira leva a mais alta e cada uma das
// seguintes uma abaixo. É isto que garante a ordem no telemóvel — a
// fila dele ordena por prioridade, não pela ordem de chegada.
export function prioridadePorOrdem(indice: number): number {
  return Math.max(PRIORIDADE_MIN, PRIORIDADE_MAX - Math.max(0, Math.floor(indice)))
}

export async function enviarSms(
  estudioSlug: string,
  telefoneDestino: string,
  texto: string,
  opcoes: { prioridade?: number } = {}
): Promise<ResultadoEnvioSms> {
  const { url, utilizador, password } = credenciaisDoEstudio(estudioSlug)
  if (!url || !utilizador || !password) {
    const sufixo = estudioSlug.toUpperCase()
    return {
      ok: false,
      tipo: 'configuracao',
      mensagem: `SMS_GATEWAY_URL/USERNAME/PASSWORD_${sufixo} não estão todas configuradas.`,
    }
  }

  const numero = normalizarTelefoneSms(telefoneDestino)
  if (!numero) {
    return { ok: false, tipo: 'rejeitado', mensagem: `Número inválido: "${telefoneDestino}".` }
  }

  const autenticacao = Buffer.from(`${utilizador}:${password}`).toString('base64')
  const controlador = new AbortController()
  const temporizador = setTimeout(() => controlador.abort(), TIMEOUT_MS)

  try {
    const resposta = await fetch(`${url.replace(/\/$/, '')}${CAMINHO_ENVIO}`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${autenticacao}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: texto,
        phoneNumbers: [numero],
        ...(opcoes.prioridade === undefined ? {} : { priority: opcoes.prioridade }),
      }),
      signal: controlador.signal,
    })

    if (resposta.ok) {
      const dados = (await resposta.json().catch(() => null)) as { id?: unknown } | null
      return typeof dados?.id === 'string' && dados.id ? { ok: true, id: dados.id } : { ok: true }
    }

    const corpo = await resposta.text().catch(() => '')
    // Uma instância mais antiga do gateway pode recusar o campo da
    // prioridade (400/422): a mensagem tem de sair na mesma, por isso
    // tenta-se de novo sem ele — perde-se a ordem, não o lembrete.
    if (opcoes.prioridade !== undefined && (resposta.status === 400 || resposta.status === 422)) {
      clearTimeout(temporizador)
      return enviarSms(estudioSlug, telefoneDestino, texto)
    }
    // 401/403 (credenciais erradas ou dispositivo não autorizado) e
    // 5xx (app no telemóvel em baixo/sem resposta) tratam-se como
    // "gateway offline" — o resto (ex.: 400 por número inválido) é um
    // problema deste envio específico, não da ligação ao telemóvel.
    if (resposta.status === 401 || resposta.status === 403 || resposta.status >= 500) {
      return { ok: false, tipo: 'offline', mensagem: `HTTP ${resposta.status}: ${corpo}` }
    }
    return { ok: false, tipo: 'rejeitado', mensagem: `HTTP ${resposta.status}: ${corpo}` }
  } catch (erro) {
    // Falha de rede/timeout a chegar ao telemóvel — sem bateria, sem
    // rede, ou o endereço deixou de responder.
    const mensagem = erro instanceof Error ? erro.message : String(erro)
    return { ok: false, tipo: 'offline', mensagem }
  } finally {
    clearTimeout(temporizador)
  }
}

// O que o telemóvel diz de uma mensagem que já aceitou: ainda na fila
// dele ('a_aguardar'), saiu ('enviado') ou não conseguiu ('falhou').
export type EstadoDoSms =
  | { ok: true; estado: 'a_aguardar' | 'enviado' | 'falhou'; detalhe: string }
  | { ok: false; mensagem: string }

// Traduz o estado do SMS Gate (Pending, Processed, Sent, Delivered,
// Failed). "Processed" ainda não é envio: o telemóvel só pegou nela.
export function lerEstadoDoGateway(estado: unknown): 'a_aguardar' | 'enviado' | 'falhou' {
  if (estado === 'Sent' || estado === 'Delivered') return 'enviado'
  if (estado === 'Failed') return 'falhou'
  return 'a_aguardar'
}

// Pergunta ao telemóvel o que aconteceu a uma mensagem que ele aceitou.
export async function estadoDoSms(estudioSlug: string, id: string): Promise<EstadoDoSms> {
  const { url, utilizador, password } = credenciaisDoEstudio(estudioSlug)
  if (!url || !utilizador || !password) return { ok: false, mensagem: 'Gateway por configurar.' }

  const autenticacao = Buffer.from(`${utilizador}:${password}`).toString('base64')
  const controlador = new AbortController()
  const temporizador = setTimeout(() => controlador.abort(), TIMEOUT_MS)
  try {
    const resposta = await fetch(`${url.replace(/\/$/, '')}${CAMINHO_ENVIO}/${encodeURIComponent(id)}`, {
      headers: { Authorization: `Basic ${autenticacao}` },
      signal: controlador.signal,
    })
    if (!resposta.ok) {
      const corpo = await resposta.text().catch(() => '')
      return { ok: false, mensagem: `HTTP ${resposta.status}: ${corpo}`.slice(0, 300) }
    }
    const dados = (await resposta.json().catch(() => null)) as {
      state?: unknown
      recipients?: { state?: unknown; error?: unknown }[]
    } | null
    const destinatario = dados?.recipients?.[0]
    const bruto = destinatario?.state ?? dados?.state
    const erro = typeof destinatario?.error === 'string' ? destinatario.error : ''
    return { ok: true, estado: lerEstadoDoGateway(bruto), detalhe: [String(bruto ?? '?'), erro].filter(Boolean).join(' — ') }
  } catch (erro) {
    return { ok: false, mensagem: erro instanceof Error ? erro.message : String(erro) }
  } finally {
    clearTimeout(temporizador)
  }
}
