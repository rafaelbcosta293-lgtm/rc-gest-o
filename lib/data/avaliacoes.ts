// Valores calculados de uma avaliação física — as mesmas fórmulas das
// colunas geradas na base de dados (massa_gorda_kg e imc, arredondadas
// a 2 casas), para o formulário mostrar o resultado enquanto se escreve.

const arredondar2 = (n: number) => Math.round(n * 100) / 100

export function calcularDerivados(
  pesoKg: number | null,
  massaGordaPct: number | null,
  alturaCm: number | null
): { massaGordaKg: number | null; imc: number | null } {
  const massaGordaKg = pesoKg != null && massaGordaPct != null ? arredondar2((pesoKg * massaGordaPct) / 100) : null
  const imc = pesoKg != null && alturaCm ? arredondar2(pesoKg / ((alturaCm / 100) * (alturaCm / 100))) : null
  return { massaGordaKg, imc }
}

// Número escrito à portuguesa ("76,1") ou com ponto ("76.1").
export function lerNumero(texto: string | null | undefined): number | null {
  if (texto == null) return null
  const limpo = texto.trim().replace(/\s/g, '').replace(',', '.')
  if (limpo === '') return null
  const n = Number(limpo)
  return Number.isFinite(n) ? n : null
}

// A altura escreve-se em metros ("1,63"), mas guarda-se em centímetros.
// Quem ainda escrever em centímetros ("163") também fica certo.
export function alturaEmCm(texto: string | null | undefined): number | null {
  const n = lerNumero(texto)
  if (n == null || n <= 0) return null
  return n < 3 ? Math.round(n * 1000) / 10 : n
}

// Para mostrar no campo: 163 → "1,63".
export function alturaEmMetros(cm: number | null | undefined): string {
  if (cm == null || !Number.isFinite(cm) || cm <= 0) return ''
  return (cm / 100).toFixed(2).replace('.', ',')
}
