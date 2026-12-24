// Cores dos estados de pagamento (Calendário, Despesas, Horas), escolhidas
// pelo Rafael a 24 de dezembro de 2026 (proposta B): cada estado tem a sua
// forma e o seu símbolo, e só o que está pago leva verde. O vermelho fica
// para o que está em atraso. O verde é escrito em hexadecimal de propósito:
// a paleta reduzida (app/globals.css) troca os verdes do Tailwind por
// cinzentos.
export const ESTILO_PAGO = 'bg-[#dcfce7] text-[#166534] dark:bg-[#14532d]/60 dark:text-[#86efac]'
export const ESTILO_POR_PAGAR = 'border border-brand bg-surface text-[#7a5f14] dark:text-brand'
export const ESTILO_EM_ATRASO = 'bg-red-600 text-white'
// O ponto da legenda/lista de cada estado.
export const PONTO_PAGO = 'bg-[#22c55e]'
export const PONTO_POR_PAGAR = 'border-[1.5px] border-brand bg-surface'
export const PONTO_EM_ATRASO = 'bg-red-600'
