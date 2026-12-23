// Filtros da lista "Por validar" da Faturação (pedido do Rafael, 23 dez
// 2026): forma de pagamento, pack, estúdio, mês do pagamento e
// contribuinte. Em cada um pode-se escolher várias opções; vazio = todas.
// Vêm do endereço, repetidos (?metodo=MB Way&metodo=Transferência).

export type DadosFiltro = {
  metodo: string | null
  pack: string | null
  mes: string | null // AAAA-MM do pagamento
  estudioId: number
  semNif: boolean
}

export type Filtros = {
  metodos?: string[]
  packs?: string[]
  meses?: string[]
  estudios?: number[]
  nif?: ('com' | 'sem')[]
}

export const SEM_METODO = '(sem método)'

const tem = <T,>(lista: T[] | undefined, v: T) => !lista?.length || lista.includes(v)

export function passaFiltros(d: DadosFiltro, f: Filtros): boolean {
  return (
    tem(f.metodos, d.metodo ?? SEM_METODO) &&
    (!f.packs?.length || (!!d.pack && f.packs.includes(d.pack))) &&
    (!f.meses?.length || (!!d.mes && f.meses.includes(d.mes))) &&
    tem(f.estudios, d.estudioId) &&
    tem(f.nif, d.semNif ? 'sem' : 'com')
  )
}

// Lê os filtros do endereço (um valor ou vários).
export function filtrosDoEndereco(sp: Record<string, string | string[] | undefined>): Filtros {
  const lista = (k: string) => {
    const v = sp[k]
    return (Array.isArray(v) ? v : v ? [v] : []).filter(Boolean)
  }
  return {
    metodos: lista('metodo'),
    packs: lista('pack'),
    meses: lista('mes'),
    estudios: lista('est').map(Number).filter((n) => Number.isFinite(n) && n > 0),
    nif: lista('nif').filter((v): v is 'com' | 'sem' => v === 'com' || v === 'sem'),
  }
}

// Opções de cada filtro: só o que existe na lista, ordenado.
export function opcoesDeFiltro(lista: DadosFiltro[]) {
  const unicos = (v: (string | null)[]) => [...new Set(v.filter((x): x is string => !!x))]
  return {
    metodos: unicos(lista.map((d) => d.metodo ?? SEM_METODO)).sort((a, b) => a.localeCompare(b, 'pt')),
    packs: unicos(lista.map((d) => d.pack)).sort((a, b) => a.localeCompare(b, 'pt', { numeric: true })),
    meses: unicos(lista.map((d) => d.mes)).sort().reverse(),
  }
}
