// QR do tablet de presenças: um código que muda a cada 30 segundos. São os
// primeiros 12 caracteres de sha256("<token do tablet>:<janela>"), a mesma
// conta que a base de dados faz em registar_checkin_app. O tablet calcula-o
// sozinho (já conhece o seu token), sem pedidos ao servidor.

export const SEGUNDOS_QR = 30

export function janelaQr(ms: number): number {
  return Math.floor(ms / 1000 / SEGUNDOS_QR)
}

export async function codigoQr(token: string, janela: number): Promise<string> {
  const bytes = new TextEncoder().encode(`${token}:${janela}`)
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return Array.from(hash.slice(0, 6), (b) => b.toString(16).padStart(2, '0')).join('')
}

// O QR leva o endereço da app do cliente: lido pela app abre o registo;
// lido pela câmara normal do telemóvel abre a mesma página na app.
export function urlPresenca(baseApp: string, codigo: string): string {
  return `${baseApp.replace(/\/$/, '')}/presenca?c=${codigo}`
}
