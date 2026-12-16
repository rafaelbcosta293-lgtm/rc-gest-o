// Treino Acompanhado: cada cliente segue na app do cliente o "plano do
// mês" (um plano sem treino da Agenda, marcado "na app"). Aqui decide-se
// o que a lista de clientes mostra para cada um (função pura, testada).

export type PlanoResumo = { id: string; data: string; na_app: boolean; agenda_evento_id: string | null }

export type EstadoPlanoMes =
  | { tipo: 'na_app'; id: string; data: string } // o plano deste mês já está na app
  | { tipo: 'fora'; id: string; data: string } // há um plano deste mês, mas não está na app
  | { tipo: 'antigo'; mes: string } // na app só há planos de meses anteriores
  | { tipo: 'nenhum' }

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

export const nomeDoMes = (dia: string) => MESES[Number(dia.slice(5, 7)) - 1] ?? ''
export const inicioDoMes = (dia: string) => `${dia.slice(0, 7)}-01`
export const tituloPlanoDoMes = (dia: string) => `Plano de ${nomeDoMes(dia)}`

export function estadoPlanoDoMes(planos: PlanoResumo[], hoje: string): EstadoPlanoMes {
  const inicio = inicioDoMes(hoje)
  const porData = [...planos].sort((a, b) => b.data.localeCompare(a.data))
  const doMes = porData.filter((p) => p.data >= inicio)
  const naApp = doMes.find((p) => p.na_app)
  if (naApp) return { tipo: 'na_app', id: naApp.id, data: naApp.data }
  const fora = doMes.find((p) => !p.agenda_evento_id)
  if (fora) return { tipo: 'fora', id: fora.id, data: fora.data }
  const antigo = porData.find((p) => p.na_app)
  if (antigo) return { tipo: 'antigo', mes: nomeDoMes(antigo.data) }
  return { tipo: 'nenhum' }
}
