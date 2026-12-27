// Substituto de `cache` do React fora do Next: numa Edge Function cada
// pedido é uma execução nova, por isso não guardar nada é o correto.
export const cache = <T extends (...a: never[]) => unknown>(fn: T): T => fn
