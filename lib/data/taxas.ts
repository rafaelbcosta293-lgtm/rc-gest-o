// Inscrição, seguro e reativação: no registo do pagamento escolhem-se
// como qualquer serviço, cada um com o seu valor (pode ter desconto).
// Desde 18 de dezembro de 2026 são planos de um serviço (planos.taxa,
// Administração → Serviços / Produtos), com nome e preço próprios — ex.:
// "Seguro · Treino Personalizado". Os valores antigos de config
// (taxa_inscricao, seguro_anual, taxa_reativacao) já não se editam: só
// servem às faturas de pagamentos antigos. No pagamento guarda-se o valor pago de
// cada uma (valor_inscricao, valor_seguro, valor_reativacao) e o "valor"
// do pagamento é o total — é esse que entra na caixa.

export type ChaveTaxa = 'inscricao' | 'seguro' | 'reativacao'

export type Taxa = {
  chave: ChaveTaxa
  nome: string
  // Chave do preço de tabela em config.
  config: 'taxa_inscricao' | 'seguro_anual' | 'taxa_reativacao'
  coluna: 'valor_inscricao' | 'valor_seguro' | 'valor_reativacao'
  marca: 'inclui_inscricao' | 'inclui_seguro' | 'inclui_reativacao'
}

export const TAXAS: Taxa[] = [
  { chave: 'inscricao', nome: 'Inscrição', config: 'taxa_inscricao', coluna: 'valor_inscricao', marca: 'inclui_inscricao' },
  { chave: 'seguro', nome: 'Seguro', config: 'seguro_anual', coluna: 'valor_seguro', marca: 'inclui_seguro' },
  { chave: 'reativacao', nome: 'Reativação', config: 'taxa_reativacao', coluna: 'valor_reativacao', marca: 'inclui_reativacao' },
]

const arred = (n: number) => Math.round(n * 100) / 100

// "18,50" / "18.50" / " 18 " → 18.5; vazio ou inválido → null.
export function lerEuros(texto: string | null | undefined): number | null {
  if (texto == null) return null
  const limpo = String(texto).replace(/\s/g, '').replace('€', '').replace(',', '.')
  if (limpo === '') return null
  const n = Number(limpo)
  return Number.isFinite(n) ? arred(n) : null
}

// Preço de tabela de cada taxa (0 se a Administração ainda não o pôs).
export function precosDasTaxas(config: Record<string, string | null | undefined>): Record<ChaveTaxa, number> {
  return {
    inscricao: lerEuros(config.taxa_inscricao) ?? 0,
    seguro: lerEuros(config.seguro_anual) ?? 0,
    reativacao: lerEuros(config.taxa_reativacao) ?? 0,
  }
}

export type TaxasPagas = Partial<Record<ChaveTaxa, number>>

// As taxas escolhidas no formulário: cada uma vem num campo
// "taxa_<chave>" com o valor pago (só existe se foi escolhida).
// Devolve o erro em texto se algum valor não for válido.
export function taxasDoFormulario(formData: FormData): { taxas: TaxasPagas; erro: string | null } {
  const taxas: TaxasPagas = {}
  for (const t of TAXAS) {
    const bruto = formData.get(`taxa_${t.chave}`)
    if (bruto === null) continue
    const v = lerEuros(String(bruto))
    if (v === null || v < 0) return { taxas: {}, erro: `O valor de ${t.nome.toLowerCase()} não é válido.` }
    taxas[t.chave] = v
  }
  return { taxas, erro: null }
}

export function somarTaxas(taxas: TaxasPagas): number {
  return arred(TAXAS.reduce((s, t) => s + (taxas[t.chave] ?? 0), 0))
}

// Colunas a gravar no pagamento: marca e valor de cada taxa escolhida.
export function colunasDasTaxas(taxas: TaxasPagas) {
  return {
    inclui_inscricao: taxas.inscricao !== undefined,
    inclui_seguro: taxas.seguro !== undefined,
    inclui_reativacao: taxas.reativacao !== undefined,
    valor_inscricao: taxas.inscricao ?? null,
    valor_seguro: taxas.seguro ?? null,
    valor_reativacao: taxas.reativacao ?? null,
  }
}

// "Inscrição + Seguro" — o nome de um pagamento só de taxas.
export function nomeDasTaxas(p: { inclui_inscricao: boolean; inclui_seguro: boolean; inclui_reativacao: boolean }): string {
  return TAXAS.filter((t) => p[t.marca]).map((t) => t.nome).join(' + ')
}
