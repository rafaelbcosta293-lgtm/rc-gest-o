import { horaLisboa } from './datas'

// Presença pelo QR do tablet da receção.

// O QR traz o endereço da página de presença ("…/presenca?c=<código>").
// Aceita também o código sozinho. Devolve null se não for do estúdio.
export function codigoDoQr(texto: string): string | null {
  const t = texto.trim()
  if (/^[0-9a-f]{12}$/.test(t)) return t
  try {
    const url = new URL(t)
    const c = url.searchParams.get('c') ?? ''
    return url.pathname.replace(/\/$/, '') === '/presenca' && /^[0-9a-f]{12}$/.test(c) ? c : null
  } catch {
    return null
  }
}

export type SessaoHoje = {
  tipo: 'treino' | 'aula'
  id: string
  data: string
  hora: string // HH:MM
  duracao: number
  titulo: string
  instrutor: string | null
}

const MARGEM_MIN = 30
const minutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5))

// A sessão de hoje a que o cliente pode registar presença agora: de 30
// minutos antes do início até 30 minutos depois do fim (a mesma janela do
// tablet). Havendo mais do que uma, a de início mais próximo.
export function sessaoParaPresenca(sessoes: SessaoHoje[], hoje: string, agora: Date): SessaoHoje | null {
  const agoraMin = minutos(horaLisboa(agora))
  const dentro = sessoes.filter((s) => {
    if (s.data !== hoje) return false
    const ini = minutos(s.hora)
    return agoraMin >= ini - MARGEM_MIN && agoraMin <= ini + s.duracao + MARGEM_MIN
  })
  dentro.sort((a, b) => Math.abs(agoraMin - minutos(a.hora)) - Math.abs(agoraMin - minutos(b.hora)))
  return dentro[0] ?? null
}
