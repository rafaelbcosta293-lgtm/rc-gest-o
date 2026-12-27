// SUBSTITUI lib/data/arquivoRegistos.ts (ramo rc-atual) — mesma interface pública,
// mas guarda os PDFs no Supabase Storage (bucket privado "arquivo" da rc-gestao) em vez
// do Vercel Blob, para o arquivo mensal deixar de depender da Vercel.
// O bucket cria-se com sql/rc-gestao/07_bucket_arquivo.sql. Os PDFs antigos do Blob
// copiam-se uma vez (ver o relatório, "Antes de sair da Vercel").
import { createAdminClient } from '@/lib/supabase/admin'
import { gerarPdfRegistos } from '@/lib/pdf/registosInstrutoresPdf'
import { gerarPdfPagamentosCaixa } from '@/lib/pdf/pagamentosCaixaPdf'
import { carregarRegistosDoMes, chaveDoMes } from './registosInstrutores'
import { carregarPagamentosCaixaDoMes } from './pagamentosCaixaMes'

export type TipoDeArquivo = 'registos-instrutores' | 'pagamentos-caixa'
export const TIPOS_DE_ARQUIVO: TipoDeArquivo[] = ['registos-instrutores', 'pagamentos-caixa']

const BUCKET = 'arquivo'
const pasta = (tipo: TipoDeArquivo) => `${tipo}/`
export const caminhoNoArquivo = (tipo: TipoDeArquivo, ano: number, mes: number) => `${pasta(tipo)}${chaveDoMes(ano, mes)}.pdf`
export const nomeDoFicheiro = (tipo: TipoDeArquivo, ano: number, mes: number) => `${tipo}-${chaveDoMes(ano, mes)}.pdf`

export async function gerarPdfDoMes(tipo: TipoDeArquivo, ano: number, mes: number, hoje: string): Promise<Uint8Array> {
  const admin = createAdminClient()
  return tipo === 'registos-instrutores'
    ? gerarPdfRegistos(await carregarRegistosDoMes(admin, ano, mes, hoje))
    : gerarPdfPagamentosCaixa(await carregarPagamentosCaixaDoMes(admin, ano, mes))
}

// Gera e guarda no arquivo (substitui o que lá estiver desse mês).
export async function arquivarDoMes(tipo: TipoDeArquivo, ano: number, mes: number, hoje: string) {
  const pdf = await gerarPdfDoMes(tipo, ano, mes, hoje)
  const caminho = caminhoNoArquivo(tipo, ano, mes)
  const { error } = await createAdminClient()
    .storage.from(BUCKET)
    .upload(caminho, pdf, { contentType: 'application/pdf', upsert: true })
  if (error) throw new Error(`Arquivo (${caminho}): ${error.message}`)
  return { ficheiro: caminho, bytes: pdf.length }
}

export type MesArquivado = { mes: string; guardadoEm: string; bytes: number }

// Os meses que já têm PDF guardado, do mais recente para o mais antigo. Nunca parte a página.
export async function listarArquivo(tipo: TipoDeArquivo): Promise<MesArquivado[]> {
  try {
    const { data, error } = await createAdminClient()
      .storage.from(BUCKET)
      .list(tipo, { limit: 1000, sortBy: { column: 'name', order: 'desc' } })
    if (error || !data) return []
    return data
      .map((f) => ({
        mes: /(\d{4}-\d{2})\.pdf$/.exec(f.name)?.[1] ?? '',
        guardadoEm: new Date(f.updated_at ?? f.created_at ?? Date.now()).toISOString(),
        bytes: Number((f.metadata as { size?: number } | null)?.size ?? 0),
      }))
      .filter((f) => f.mes)
      .sort((a, b) => b.mes.localeCompare(a.mes))
  } catch {
    return []
  }
}

// O PDF guardado de um mês (ou null se ainda não há).
export async function lerDoArquivo(tipo: TipoDeArquivo, ano: number, mes: number): Promise<ReadableStream<Uint8Array> | null> {
  const { data, error } = await createAdminClient().storage.from(BUCKET).download(caminhoNoArquivo(tipo, ano, mes))
  return error || !data ? null : data.stream()
}
