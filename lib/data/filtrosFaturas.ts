// Filtros da lista "Por validar" da Faturação (pedido do Rafael, 23 dez
// 2026): forma de pagamento, pack, estúdio, mês do pagamento e quem não
// tem contribuinte. Valores vindos do endereço (?metodo=…&pack=…).

export type DadosFiltro = {
  metodo: string | null
  pack: string | null
  mes: string | null // AAAA-MM do pagamento
  estudioId: number
  semNif: boolean
}

export type Filtros = { metodo?: string; pack?: string; mes?: string; estudio?: number; semNif?: boolean }

export const SEM_METODO = '(sem método)'

export function passaFiltros(d: DadosFiltro, f: Filtros): boolean {
  if (f.metodo && (d.metodo ?? SEM_METODO) !== f.metodo) return false
  if (f.pack && d.pack !== f.pack) return false
  if (f.mes && d.mes !== f.mes) return false
  if (f.estudio && d.estudioId !== f.estudio) return false
  if (f.semNif && !d.semNif) return false
  return true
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
