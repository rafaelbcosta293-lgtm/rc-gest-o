// Cores dos gráficos: a paleta "RC Luxo", validada na auditoria da
// Administração (28 dez 2026) para o fundo claro e o escuro. A ordem é
// fixa e a cor segue a entidade, nunca a posição: Fátima é sempre a série
// 1, Leiria a 3, receita o ouro, despesa a nogueira.
//
// Os valores são variáveis do tema (app/globals.css, --serie-1…6), para
// cada série ter o tom certo no claro (Areia do Deserto) e no escuro
// (Gala Nogueira). Servem em "style" e em atributos SVG (stroke, fill).
// Evitar lado a lado: ouro com terracota (1 e 5) e safira com ametista
// (2 e 6) — confundem-se para quem não distingue bem as cores.
export const SERIE = [
  'var(--serie-1)', // ouro
  'var(--serie-2)', // safira
  'var(--serie-3)', // nogueira
  'var(--serie-4)', // esmeralda
  'var(--serie-5)', // terracota
  'var(--serie-6)', // ametista
] as const

export const COR = {
  ouro: SERIE[0],
  safira: SERIE[1],
  nogueira: SERIE[2],
  esmeralda: SERIE[3],
  terracota: SERIE[4],
  ametista: SERIE[5],
  // "Outros", "sem dados" e o tracejado de comparação.
  neutro: 'var(--neutro-grafico)',
  // Calha das barras e dos anéis (o que falta para o total).
  calha: 'var(--calha)',
} as const

// Receita e despesa no mesmo gráfico: ouro e nogueira (ΔE 15).
export const RECEITA = COR.ouro
export const DESPESA = COR.nogueira

// Estados num gráfico (bom, atenção, crítico): os "cheios" do tema.
export const ESTADO = {
  bom: 'var(--sucesso-cheio)',
  atencao: 'var(--atencao-cheio)',
  critico: 'var(--erro-cheio)',
} as const

// Rampa sequencial dourada (mapas de calor, ocupação): do menos (1) ao
// mais (5). No escuro inverte-se a luminosidade, para "mais" ser sempre
// o que mais se destaca do fundo.
export const SEQ = ['var(--seq-1)', 'var(--seq-2)', 'var(--seq-3)', 'var(--seq-4)', 'var(--seq-5)'] as const
