import { ehDiaUtil } from './assiduidade'

// Equipa (recursos humanos), decisões do Rafael de 21 dez 2026:
// 22 dias úteis de férias por ano para cada pessoa, faltas justificadas
// e injustificadas em separado, fotos e documentos de cada pessoa.

export const DIAS_FERIAS_ANO = 22

export const MOTIVOS_FALTA = ['Doença', 'Assistência à família', 'Consulta médica', 'Formação', 'Outro'] as const
export type MotivoFalta = (typeof MOTIVOS_FALTA)[number]

export const CATEGORIAS_DOCUMENTO = ['Contrato', 'Identificação', 'Certificado', 'Justificação de falta', 'Outro'] as const
export type CategoriaDocumento = (typeof CATEGORIAS_DOCUMENTO)[number]

export const BALDE_EQUIPA = 'equipa'
export const TAMANHO_MAXIMO = 10 * 1024 * 1024
export const TIPOS_ACEITES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]

export const NOMES_PAPEIS: Record<string, string> = {
  pt: 'Instrutor',
  master_trainer: 'Master Trainer',
  comercial: 'Comercial',
  studio_manager: 'Responsável de estúdio',
  admin: 'Administração',
}

const DATA = /^\d{4}-\d{2}-\d{2}$/

function somarDia(dataISO: string): string {
  const d = new Date(`${dataISO}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

// Dias úteis entre duas datas (inclusive), com os feriados do estúdio.
export function diasUteisEntre(inicio: string, fim: string, slug: string): number {
  if (!DATA.test(inicio) || !DATA.test(fim) || fim < inicio) return 0
  let n = 0
  for (let d = inicio; d <= fim; d = somarDia(d)) if (ehDiaUtil(d, slug)) n++
  return n
}

export type PedidoFeriasPessoa = { ano: number; dias: string[]; dias_uteis: number; estado: 'Aprovado' | 'Pendente' | 'Recusado' }

export type ResumoFerias = {
  direito: number
  aprovados: number
  pendentes: number
  porMarcar: number // o que falta pedir (nunca negativo)
  aMais: number // dias pedidos (aprovados + pendentes) acima do direito
}

// Férias de uma pessoa num ano, em dias úteis. Um pedido que atravessa
// o ano conta só os dias desse ano.
export function resumoFerias(pedidos: PedidoFeriasPessoa[], ano: number, slug: string): ResumoFerias {
  const doAno = (p: PedidoFeriasPessoa) => {
    const dias = p.dias.filter((d) => d.startsWith(`${ano}-`))
    if (dias.length === p.dias.length) return p.dias_uteis
    return dias.filter((d) => ehDiaUtil(d, slug)).length
  }
  const aprovados = pedidos.filter((p) => p.estado === 'Aprovado').reduce((s, p) => s + doAno(p), 0)
  const pendentes = pedidos.filter((p) => p.estado === 'Pendente').reduce((s, p) => s + doAno(p), 0)
  return {
    direito: DIAS_FERIAS_ANO,
    aprovados,
    pendentes,
    porMarcar: Math.max(0, DIAS_FERIAS_ANO - aprovados - pendentes),
    aMais: Math.max(0, aprovados + pendentes - DIAS_FERIAS_ANO),
  }
}

export type FaltaEquipa = {
  id: string
  perfil_id: string
  inicio: string
  fim: string
  justificada: boolean
  motivo: string | null
  nota: string | null
  dias_uteis: number
  documento_id: string | null
}

export type ResumoFaltas = { justificadas: number; injustificadas: number; vezes: number }

// Faltas de um ano: dias úteis justificados e injustificados, e quantas
// vezes faltou. Uma falta que atravessa o ano conta nos dois anos pelo
// número de dias úteis de cada lado.
export function resumoFaltas(faltas: FaltaEquipa[], ano: number, slug: string): ResumoFaltas {
  const r: ResumoFaltas = { justificadas: 0, injustificadas: 0, vezes: 0 }
  const de = `${ano}-01-01`
  const ate = `${ano}-12-31`
  for (const f of faltas) {
    if (f.fim < de || f.inicio > ate) continue
    const dentro = f.inicio >= de && f.fim <= ate ? f.dias_uteis : diasUteisEntre(f.inicio < de ? de : f.inicio, f.fim > ate ? ate : f.fim, slug)
    r.vezes++
    if (f.justificada) r.justificadas += dentro
    else r.injustificadas += dentro
  }
  return r
}

export function validarFalta(input: { inicio: string; fim: string; justificada: boolean; motivo: string | null; nota: string | null }): string | null {
  if (!DATA.test(input.inicio) || !DATA.test(input.fim)) return 'Escolha as datas da falta.'
  if (input.fim < input.inicio) return 'A data final tem de ser depois da inicial.'
  const dias = (Date.parse(`${input.fim}T00:00:00Z`) - Date.parse(`${input.inicio}T00:00:00Z`)) / 86_400_000
  if (dias > 366) return 'Uma falta não pode passar de um ano.'
  if (input.justificada && !MOTIVOS_FALTA.includes(input.motivo as MotivoFalta)) return 'Escolha o motivo da falta.'
  if (!input.justificada && input.motivo) return 'Uma falta injustificada não leva motivo.'
  if (input.nota && input.nota.length > 300) return 'A nota é demasiado comprida.'
  return null
}

export function rotuloFalta(f: Pick<FaltaEquipa, 'justificada' | 'motivo'>): string {
  return f.justificada ? `Justificada${f.motivo ? ` · ${f.motivo}` : ''}` : 'Injustificada'
}

// Nome de ficheiro seguro para o caminho no balde (sem acentos, espaços
// nem barras), mantendo a extensão.
export function nomeSeguro(nome: string): string {
  const limpo = nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+|-+$/g, '')
  const partes = limpo.split('.')
  const ext = partes.length > 1 ? partes.pop()!.slice(0, 8) : ''
  const base = partes.join('-').replace(/^-+|-+$/g, '').slice(0, 60) || 'ficheiro'
  return ext ? `${base}.${ext}` : base
}

// Os ficheiros de cada pessoa ficam numa pasta com o seu id.
export function caminhoDoFicheiro(perfilId: string, tipo: 'documentos' | 'foto', nome: string, agora: number = Date.now()): string {
  return `${perfilId}/${tipo}/${agora}-${nomeSeguro(nome)}`
}

export function caminhoDaPessoa(caminho: string, perfilId: string): boolean {
  return caminho.startsWith(`${perfilId}/`) && !caminho.includes('..') && caminho.length <= 200
}

export function tamanhoLegivel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
}

export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean)
  if (partes.length === 0) return '?'
  const primeira = partes[0][0]
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : ''
  return (primeira + ultima).toUpperCase()
}
