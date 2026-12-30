// Calendário das contagens do inventário (um por estúdio). A Coordenação
// marca de quantos em quantos meses se conta e em que dia; o estúdio vê a
// próxima data e, a partir desse dia, um alerta até a contagem ser feita.
import type { SupabaseClient } from '@supabase/supabase-js'

export type AgendaInventario = {
  estudio_id: number
  meses: number
  regra: 'dia' | 'semana'
  dia: number | null
  ordem: number | null // 1 a 4, ou 5 = a última do mês
  dia_semana: number | null // 1 = segunda … 7 = domingo
  desde: string // AAAA-MM-01: primeiro mês com contagem
}

export const OPCOES_MESES = [
  { valor: 1, texto: 'Todos os meses' },
  { valor: 2, texto: 'De 2 em 2 meses' },
  { valor: 3, texto: 'De 3 em 3 meses' },
  { valor: 6, texto: 'De 6 em 6 meses' },
  { valor: 12, texto: 'Uma vez por ano' },
]
export const NOMES_ORDEM = ['', '1.ª', '2.ª', '3.ª', '4.ª', 'última']
export const NOMES_DIA_SEMANA = ['', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado', 'domingo']

// Unidades que se escolhem para cada produto (a lista é fechada para ficar
// tudo igual nos dois estúdios).
export const UNIDADES = ['un.', 'caixa', 'pack', 'maço', 'rolo', 'embalagem', 'garrafa', 'frasco', 'litro', 'kg']

const iso = (a: number, m: number, d: number) => `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`

// O dia marcado dentro de um mês (m de 1 a 12).
export function diaNoMes(agenda: AgendaInventario, ano: number, mes: number): string {
  if (agenda.regra === 'dia') return iso(ano, mes, Math.min(28, Math.max(1, agenda.dia ?? 1)))
  const alvo = agenda.dia_semana ?? 1 // 1 = segunda
  const ultimoDia = new Date(Date.UTC(ano, mes, 0)).getUTCDate()
  const semanaDe = (d: number) => ((new Date(Date.UTC(ano, mes - 1, d)).getUTCDay() + 6) % 7) + 1
  if ((agenda.ordem ?? 1) >= 5) {
    let d = ultimoDia
    while (semanaDe(d) !== alvo) d--
    return iso(ano, mes, d)
  }
  let d = 1
  while (semanaDe(d) !== alvo) d++
  return iso(ano, mes, d + 7 * ((agenda.ordem ?? 1) - 1))
}

// A última data marcada até hoje (inclusive) e a seguinte depois de hoje.
export function datasDaContagem(agenda: AgendaInventario, hoje: string): { devida: string | null; proxima: string } {
  const [a0, m0] = agenda.desde.split('-').map(Number)
  const passo = Math.max(1, agenda.meses)
  let devida: string | null = null
  for (let i = 0; i < 1200; i++) {
    const total = a0 * 12 + (m0 - 1) + i * passo
    const data = diaNoMes(agenda, Math.floor(total / 12), (total % 12) + 1)
    if (data > hoje) return { devida, proxima: data }
    devida = data
  }
  return { devida, proxima: devida ?? hoje }
}

export function descreverAgenda(agenda: AgendaInventario): string {
  const freq = OPCOES_MESES.find((o) => o.valor === agenda.meses)?.texto ?? `De ${agenda.meses} em ${agenda.meses} meses`
  const quando =
    agenda.regra === 'dia'
      ? `ao dia ${agenda.dia}`
      : `na ${NOMES_ORDEM[agenda.ordem ?? 1]} ${NOMES_DIA_SEMANA[agenda.dia_semana ?? 1]} do mês`
  return `${freq}, ${quando}`
}

export function dataPorExtenso(dataISO: string): string {
  const [a, m, d] = dataISO.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d)).toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
}

// Dia de Lisboa de um instante.
export function diaDeLisboa(instanteISO: string): string {
  return new Date(instanteISO).toLocaleDateString('sv-SE', { timeZone: 'Europe/Lisbon' })
}

// Precisa de contagem: já passou o dia marcado e não houve uma contagem
// completa desde esse dia.
export function contagemEmFalta(agenda: AgendaInventario, hoje: string, ultimaCompleta: string | null): string | null {
  const { devida } = datasDaContagem(agenda, hoje)
  if (!devida) return null
  if (ultimaCompleta && diaDeLisboa(ultimaCompleta) >= devida) return null
  return devida
}

// Abre (um por estúdio) ou fecha o alerta "contar o inventário".
export async function sincronizarAlertaContagem(
  db: SupabaseClient,
  hoje: string,
  estudios: { id: number; nome: string }[]
): Promise<void> {
  if (estudios.length === 0) return
  const ids = estudios.map((e) => e.id)
  const [{ data: regra }, { data: agendas }, { data: contagens }, { data: abertos }] = await Promise.all([
    db.from('alert_rules').select('ativo').eq('chave', 'inventario_contagem').maybeSingle(),
    db.from('inventario_agenda').select('estudio_id, meses, regra, dia, ordem, dia_semana, desde').in('estudio_id', ids),
    db.from('inventario_contagens').select('estudio_id, feito_em').eq('completa', true).in('estudio_id', ids).order('feito_em', { ascending: false }).limit(50),
    db.from('alerts').select('id, estudio_id').eq('regra_chave', 'inventario_contagem').neq('estado', 'Resolvido').in('estudio_id', ids),
  ])
  const ativo = regra?.ativo !== false
  const agendaDe = new Map(((agendas ?? []) as AgendaInventario[]).map((a) => [a.estudio_id, a]))
  const ultimaDe = new Map<number, string>()
  for (const c of contagens ?? []) if (!ultimaDe.has(c.estudio_id)) ultimaDe.set(c.estudio_id, c.feito_em)
  const abertoDe = new Map<number, string[]>()
  for (const a of abertos ?? []) abertoDe.set(a.estudio_id, [...(abertoDe.get(a.estudio_id) ?? []), a.id])

  const novos = []
  const fechar: string[] = []
  for (const e of estudios) {
    const agenda = agendaDe.get(e.id)
    const devida = ativo && agenda ? contagemEmFalta(agenda, hoje, ultimaDe.get(e.id) ?? null) : null
    const jaAberto = abertoDe.get(e.id) ?? []
    if (devida && jaAberto.length === 0) {
      novos.push({
        estudio_id: e.id,
        regra_chave: 'inventario_contagem',
        severidade: 'Atenção' as const,
        titulo: `Contar o inventário de ${e.nome}`,
        descricao: `Contagem marcada para ${dataPorExtenso(devida)}. Abra Inventário e conte tudo.`,
        papel_destinatario: 'pt',
      })
    } else if (!devida && jaAberto.length > 0) {
      fechar.push(...jaAberto)
    }
  }
  if (novos.length) await db.from('alerts').insert(novos)
  if (fechar.length) {
    const agora = new Date().toISOString()
    await db.from('alerts').update({ estado: 'Resolvido', resolvido_em: agora, atualizado_em: agora }).in('id', fechar)
  }
}

// Para o menu do estúdio: 1 se a contagem marcada está por fazer, senão 0.
export async function contarContagemEmFalta(db: SupabaseClient, estudioId: number, hoje: string): Promise<number> {
  const [{ data: agenda }, { data: ultima }] = await Promise.all([
    db.from('inventario_agenda').select('estudio_id, meses, regra, dia, ordem, dia_semana, desde').eq('estudio_id', estudioId).maybeSingle(),
    db.from('inventario_contagens').select('feito_em').eq('estudio_id', estudioId).eq('completa', true).order('feito_em', { ascending: false }).limit(1).maybeSingle(),
  ])
  if (!agenda) return 0
  return contagemEmFalta(agenda as AgendaInventario, hoje, ultima?.feito_em ?? null) ? 1 : 0
}
