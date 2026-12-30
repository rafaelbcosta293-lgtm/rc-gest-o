// Página detalhada da avaliação física (pedido de 30 dez 2026: "uma coisa
// mais tipo alto rendimento"). Só contas puras, testadas à parte.

export type AvaliacaoCompleta = {
  id: string
  data: string
  peso_kg: number | null
  altura_cm: number | null
  massa_gorda_pct: number | null
  massa_gorda_kg: number | null
  massa_magra_kg: number | null
  massa_muscular_kg: number | null
  gordura_visceral: number | null
  hidratacao_pct: number | null
  metabolismo_kcal: number | null
  idade_metabolica: number | null
  imc: number | null
  proxima_reavaliacao: string | null
}

export type Campo = Exclude<keyof AvaliacaoCompleta, 'id' | 'data' | 'proxima_reavaliacao' | 'altura_cm'>

// bom: o sentido em que a mudança é boa; sem ele (peso, IMC) depende do
// objetivo de cada pessoa e a variação fica neutra.
export const MEDIDAS: { campo: Campo; titulo: string; unidade: string; casas: number; bom?: 'subir' | 'descer' }[] = [
  { campo: 'peso_kg', titulo: 'Peso', unidade: 'kg', casas: 1 },
  { campo: 'massa_gorda_pct', titulo: 'Massa gorda', unidade: '%', casas: 1, bom: 'descer' },
  { campo: 'massa_muscular_kg', titulo: 'Massa muscular', unidade: 'kg', casas: 1, bom: 'subir' },
  { campo: 'massa_magra_kg', titulo: 'Massa magra', unidade: 'kg', casas: 1, bom: 'subir' },
  { campo: 'imc', titulo: 'IMC', unidade: '', casas: 1 },
  { campo: 'gordura_visceral', titulo: 'Gordura visceral', unidade: '', casas: 1, bom: 'descer' },
  { campo: 'hidratacao_pct', titulo: 'Hidratação', unidade: '%', casas: 1, bom: 'subir' },
  { campo: 'metabolismo_kcal', titulo: 'Metabolismo basal', unidade: 'kcal', casas: 0, bom: 'subir' },
  { campo: 'idade_metabolica', titulo: 'Idade metabólica', unidade: 'anos', casas: 0, bom: 'descer' },
]

export type Tom = 'ok' | 'aviso' | 'neutro'

export function tomDaVariacao(d: number | null, bom?: 'subir' | 'descer'): Tom {
  if (d == null || d === 0 || !bom) return 'neutro'
  return (bom === 'subir' ? d > 0 : d < 0) ? 'ok' : 'aviso'
}

// Referências gerais (OMS para o IMC; escala das balanças de bioimpedância
// para a gordura visceral). Não substituem a leitura do treinador.
export function zonaImc(imc: number | null): { texto: string; tom: Tom } | null {
  if (imc == null) return null
  const v = Number(imc)
  if (v < 18.5) return { texto: 'Abaixo do peso de referência', tom: 'aviso' }
  if (v < 25) return { texto: 'Peso de referência (18,5 a 24,9)', tom: 'ok' }
  if (v < 30) return { texto: 'Acima do peso de referência', tom: 'aviso' }
  return { texto: 'Bem acima do peso de referência', tom: 'aviso' }
}

export function zonaVisceral(v: number | null): { texto: string; tom: Tom } | null {
  if (v == null) return null
  return Number(v) <= 12 ? { texto: 'Nível saudável (1 a 12)', tom: 'ok' } : { texto: 'Acima do nível saudável (mais de 12)', tom: 'aviso' }
}

export function idadeMetabolicaVsReal(metabolica: number | null, real: number | null | undefined): { texto: string; tom: Tom } | null {
  if (metabolica == null || real == null) return null
  const d = Math.round(Number(metabolica)) - real
  if (d === 0) return { texto: 'Igual à sua idade', tom: 'neutro' }
  const anos = Math.abs(d) === 1 ? '1 ano' : `${Math.abs(d)} anos`
  return d < 0 ? { texto: `${anos} abaixo da sua idade`, tom: 'ok' } : { texto: `${anos} acima da sua idade`, tom: 'aviso' }
}

// Composição do peso: massa gorda e o resto (massa magra), em kg.
export function composicao(a: AvaliacaoCompleta): { gorda: number; magra: number; pctGorda: number } | null {
  const peso = a.peso_kg == null ? null : Number(a.peso_kg)
  let gorda = a.massa_gorda_kg == null ? null : Number(a.massa_gorda_kg)
  if (gorda == null && peso != null && a.massa_gorda_pct != null) gorda = (peso * Number(a.massa_gorda_pct)) / 100
  if (gorda == null) return null
  const magra = a.massa_magra_kg != null ? Number(a.massa_magra_kg) : peso != null ? peso - gorda : null
  if (magra == null || gorda + magra <= 0) return null
  return { gorda: Math.round(gorda * 10) / 10, magra: Math.round(magra * 10) / 10, pctGorda: Math.round((gorda / (gorda + magra)) * 1000) / 10 }
}

// Variações de uma medida: desde a avaliação anterior e desde a primeira.
// avaliacoes vem da mais recente para a mais antiga.
export function variacoes(avaliacoes: AvaliacaoCompleta[], campo: Campo): { atual: number | null; anterior: number | null; primeira: number | null } {
  const com = avaliacoes.filter((a) => a[campo] != null)
  const atual = com[0] ? Number(com[0][campo]) : null
  const dif = (a?: AvaliacaoCompleta) => (atual == null || !a || a === com[0] ? null : Math.round((atual - Number(a[campo])) * 10) / 10)
  return { atual, anterior: dif(com[1]), primeira: com.length > 2 ? dif(com[com.length - 1]) : null }
}
