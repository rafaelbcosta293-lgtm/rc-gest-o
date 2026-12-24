import { esperarPedido } from '@/app/(app)/pedidosActions'

// Espera pela resposta do estúdio a um pedido (o estúdio é avisado na
// hora e costuma responder em 2 a 3 segundos). Devolve null se não
// chegar dentro do limite ou se o ecrã já fechou.
export async function esperarResposta(id: string, limiteMs: number, vivo: () => boolean): Promise<{ estado: string; resposta: string | null } | null> {
  const ate = Date.now() + limiteMs
  while (vivo() && Date.now() < ate) {
    const e = await esperarPedido(id, ate - Date.now())
    if (e && e.estado !== 'pendente') return e
    // Sem resposta: uma pausa curta antes de voltar a esperar.
    if (vivo() && Date.now() < ate) await new Promise((ok) => setTimeout(ok, 500))
  }
  return null
}
