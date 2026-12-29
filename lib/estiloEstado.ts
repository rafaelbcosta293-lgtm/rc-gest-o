// Cores dos estados de pagamento (Calendário, Despesas, Horas), escolhidas
// pelo Rafael a 24 de dezembro de 2026 (proposta B): cada estado tem a sua
// forma e o seu símbolo, e só o que está pago leva verde. O vermelho fica
// para o que está em atraso. Desde 28 dez 2026 usam os estados do tema
// (app/globals.css): o verde e o vermelho trocam sozinhos entre o claro e
// o escuro, sempre com a letra a ≥ 4,5:1.
export const ESTILO_PAGO = 'bg-sucesso-fundo text-sucesso'
export const ESTILO_POR_PAGAR = 'border border-brand bg-surface text-accent'
export const ESTILO_EM_ATRASO = 'bg-red-600 text-white'
// O ponto da legenda/lista de cada estado.
export const PONTO_PAGO = 'bg-sucesso-cheio'
export const PONTO_POR_PAGAR = 'border-[1.5px] border-brand bg-surface'
export const PONTO_EM_ATRASO = 'bg-erro-cheio'
