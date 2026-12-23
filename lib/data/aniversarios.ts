import { primeiroNomeExibicao } from './clientes'

export function proximoAniversario(nascimentoISO: string, hoje: Date): { data: Date; dias: number } {
  const nasc = new Date(`${nascimentoISO}T00:00:00`)
  const hojeSemHora = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())
  let proximo = new Date(hojeSemHora.getFullYear(), nasc.getMonth(), nasc.getDate())
  if (proximo < hojeSemHora) {
    proximo = new Date(hojeSemHora.getFullYear() + 1, nasc.getMonth(), nasc.getDate())
  }
  const dias = Math.round((proximo.getTime() - hojeSemHora.getTime()) / 86400000)
  return { data: proximo, dias }
}

export function idadeEm(nascimentoISO: string, naData: Date): number {
  const nasc = new Date(`${nascimentoISO}T00:00:00`)
  let idade = naData.getFullYear() - nasc.getFullYear()
  const aindaNaoFezAnos =
    naData.getMonth() < nasc.getMonth() ||
    (naData.getMonth() === nasc.getMonth() && naData.getDate() < nasc.getDate())
  if (aindaNaoFezAnos) idade--
  return idade
}

// Género desconhecido usa "estimado" (convenção, não é perfeito, mas
// evita deixar a frase incompleta para quem ainda não tem o campo
// preenchido na ficha).
export function preencherMensagem(
  template: string,
  nome: string,
  genero?: 'Masculino' | 'Feminino' | null,
  nomePreferido?: string | null
) {
  const estimado = genero === 'Feminino' ? 'estimada' : 'estimado'
  return template.replaceAll('{nome}', primeiroNomeExibicao(nome, nomePreferido)).replaceAll('{estimado}', estimado)
}

export function fmtDiaMes(data: Date) {
  return data.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' })
}

// Aniversários dos próximos 7 dias (hoje incluído), para a equipa dar os
// parabéns em pessoa (pedido de 23 dez 2026). Para cada pessoa diz quando
// treina: no próprio dia, senão o primeiro treino da semana; sem nenhum,
// fica "sem treino marcado". "treinos" vem da Agenda (já sem cancelados).
export type AniversarioDaSemana = {
  id: string
  nome: string
  dias: number
  data: Date
  idade: number
  treino: { data: string; hora: string } | null
  noDia: boolean
}

export function aniversariosDaSemana(
  clientes: { id: string; nome: string; nascimento: string | null }[],
  hoje: Date,
  treinos: { cliente_id: string | null; data: string; hora_inicio: string }[]
): AniversarioDaSemana[] {
  const porCliente = new Map<string, { data: string; hora: string }[]>()
  for (const t of [...treinos].sort((a, b) => `${a.data}${a.hora_inicio}`.localeCompare(`${b.data}${b.hora_inicio}`))) {
    if (!t.cliente_id) continue
    const l = porCliente.get(t.cliente_id) ?? []
    l.push({ data: t.data, hora: t.hora_inicio.slice(0, 5) })
    porCliente.set(t.cliente_id, l)
  }
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return clientes
    .filter((c) => c.nascimento)
    .map((c) => {
      const { data, dias } = proximoAniversario(c.nascimento!, hoje)
      return { c, data, dias }
    })
    .filter((x) => x.dias <= 6)
    .map(({ c, data, dias }) => {
      const lista = porCliente.get(c.id) ?? []
      const noDiaDele = lista.find((t) => t.data === iso(data))
      return {
        id: c.id,
        nome: c.nome,
        dias,
        data,
        idade: idadeEm(c.nascimento!, data),
        treino: noDiaDele ?? lista[0] ?? null,
        noDia: !!noDiaDele,
      }
    })
    .sort((a, b) => a.dias - b.dias || a.nome.localeCompare(b.nome, 'pt'))
}
