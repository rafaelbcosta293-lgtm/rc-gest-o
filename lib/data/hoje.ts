// "Hoje" para o negócio é sempre o dia em Portugal continental. O
// servidor corre em UTC: no horário de verão, entre a meia-noite e a
// uma da manhã de Lisboa ainda é "ontem" em UTC — um pagamento ou um
// fecho de caixa registado a essa hora ficava com a data errada.
// Função pura (sem base de dados), por isso serve tanto no servidor
// como em componentes do browser.
export function hojeEmLisboa(agora: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(agora)
}

// Hora (em Lisboa) a que um pagamento foi registado, ex. "14:32" — só se
// foi registado no próprio dia do pagamento. Os pagamentos importados ou
// lançados mais tarde têm a hora do lançamento, que não diz quem estava
// no estúdio quando o cliente pagou: nesses não se mostra hora.
export function horaDoRegisto(criadoEm: string | null | undefined, dataPagamento: string): string | null {
  if (!criadoEm) return null
  const d = new Date(criadoEm)
  if (Number.isNaN(d.getTime()) || hojeEmLisboa(d) !== dataPagamento) return null
  return new Intl.DateTimeFormat('pt-PT', { timeZone: 'Europe/Lisbon', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d)
}
