'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getSessaoAtual } from '@/lib/data/sessao'
import { podeAcederAdmin } from '@/lib/data/acessos'
import { getEstudios } from '@/lib/data/estudios'
import {
  BALDE_EQUIPA,
  CATEGORIAS_DOCUMENTO,
  TAMANHO_MAXIMO,
  caminhoDaPessoa,
  diasUteisEntre,
  validarFalta,
  type CategoriaDocumento,
} from '@/lib/data/equipaRH'

type Resultado = { ok: true } | { error: string }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type DocumentoEnviado = {
  nome: string
  categoria: string
  caminho: string
  tamanho: number
  tipo: string | null
}

async function sessaoAdmin() {
  const sessao = await getSessaoAtual()
  if (!podeAcederAdmin(sessao.email) || !sessao.userId) return null
  return { sessao, supabase: await createClient() }
}

function refrescar(perfilId: string) {
  revalidatePath('/painel/admin/equipa')
  revalidatePath(`/painel/admin/equipa/${perfilId}`)
}

function validarDocumento(perfilId: string, d: DocumentoEnviado): string | null {
  if (!caminhoDaPessoa(d.caminho, perfilId)) return 'Ficheiro inválido.'
  if (!CATEGORIAS_DOCUMENTO.includes(d.categoria as CategoriaDocumento)) return 'Escolha o tipo de documento.'
  if (!d.nome.trim()) return 'Dê um nome ao documento.'
  if (!Number.isFinite(d.tamanho) || d.tamanho <= 0 || d.tamanho > TAMANHO_MAXIMO) return 'O ficheiro passa dos 10 MB.'
  return null
}

async function inserirDocumento(
  supabase: Awaited<ReturnType<typeof createClient>>,
  perfilId: string,
  criadoPor: string,
  d: DocumentoEnviado
): Promise<{ id: string } | { error: string }> {
  const { data, error } = await supabase
    .from('equipa_documentos')
    .insert({
      perfil_id: perfilId,
      nome: d.nome.trim().slice(0, 120),
      categoria: d.categoria,
      caminho: d.caminho,
      tamanho: Math.round(d.tamanho),
      tipo_mime: d.tipo?.slice(0, 120) ?? null,
      criado_por: criadoPor,
    })
    .select('id')
    .single()
  if (error || !data) {
    // O ficheiro já foi enviado: sem a linha na tabela ficaria perdido.
    await supabase.storage.from(BALDE_EQUIPA).remove([d.caminho])
    return { error: error?.message ?? 'Não foi possível guardar o documento.' }
  }
  return { id: data.id as string }
}

export async function registarDocumento(perfilId: string, d: DocumentoEnviado): Promise<Resultado> {
  const ctx = await sessaoAdmin()
  if (!ctx) return { error: 'Só a Administração pode guardar documentos da equipa.' }
  if (!UUID.test(perfilId)) return { error: 'Pessoa inválida.' }
  const erro = validarDocumento(perfilId, d)
  if (erro) return { error: erro }
  const r = await inserirDocumento(ctx.supabase, perfilId, ctx.sessao.userId!, d)
  if ('error' in r) return r
  refrescar(perfilId)
  return { ok: true }
}

export async function apagarDocumento(perfilId: string, documentoId: string): Promise<Resultado> {
  const ctx = await sessaoAdmin()
  if (!ctx) return { error: 'Só a Administração pode apagar documentos da equipa.' }
  if (!UUID.test(perfilId) || !UUID.test(documentoId)) return { error: 'Documento inválido.' }
  const { data, error } = await ctx.supabase
    .from('equipa_documentos')
    .delete()
    .eq('id', documentoId)
    .eq('perfil_id', perfilId)
    .select('caminho')
    .maybeSingle()
  if (error) return { error: error.message }
  if (data?.caminho) await ctx.supabase.storage.from(BALDE_EQUIPA).remove([data.caminho as string])
  refrescar(perfilId)
  return { ok: true }
}

export async function registarFalta(
  perfilId: string,
  input: { inicio: string; fim: string; justificada: boolean; motivo: string | null; nota: string | null; documento: DocumentoEnviado | null }
): Promise<Resultado> {
  const ctx = await sessaoAdmin()
  if (!ctx) return { error: 'Só a Administração pode registar faltas.' }
  if (!UUID.test(perfilId)) return { error: 'Pessoa inválida.' }
  const motivo = input.justificada ? input.motivo : null
  const nota = input.nota?.trim() || null
  const erro = validarFalta({ ...input, motivo, nota })
  if (erro) return { error: erro }
  if (input.documento) {
    const e = validarDocumento(perfilId, input.documento)
    if (e) return { error: e }
  }

  // Dias úteis com os feriados do estúdio principal da pessoa.
  const [{ data: ligacoes }, estudios] = await Promise.all([
    ctx.supabase.from('perfis_estudios').select('estudio_id').eq('perfil_id', perfilId),
    getEstudios(ctx.supabase),
  ])
  const principal = ((ligacoes ?? []) as { estudio_id: number }[]).map((l) => l.estudio_id).sort((a, b) => a - b)[0]
  const slug = estudios.find((e) => e.id === principal)?.slug ?? estudios[0]?.slug ?? 'fatima'

  let documentoId: string | null = null
  if (input.documento) {
    const r = await inserirDocumento(ctx.supabase, perfilId, ctx.sessao.userId!, input.documento)
    if ('error' in r) return r
    documentoId = r.id
  }
  const { error } = await ctx.supabase.from('equipa_faltas').insert({
    perfil_id: perfilId,
    inicio: input.inicio,
    fim: input.fim,
    justificada: input.justificada,
    motivo,
    nota,
    dias_uteis: diasUteisEntre(input.inicio, input.fim, slug),
    documento_id: documentoId,
    criado_por: ctx.sessao.userId,
  })
  if (error) {
    if (documentoId) await apagarDocumento(perfilId, documentoId)
    return { error: error.message }
  }
  refrescar(perfilId)
  return { ok: true }
}

// Apagar uma falta não apaga o documento que a justificava: fica na
// lista de documentos (apaga-se lá, se for o caso).
export async function apagarFalta(perfilId: string, faltaId: string): Promise<Resultado> {
  const ctx = await sessaoAdmin()
  if (!ctx) return { error: 'Só a Administração pode apagar faltas.' }
  if (!UUID.test(perfilId) || !UUID.test(faltaId)) return { error: 'Falta inválida.' }
  const { error } = await ctx.supabase.from('equipa_faltas').delete().eq('id', faltaId).eq('perfil_id', perfilId)
  if (error) return { error: error.message }
  refrescar(perfilId)
  return { ok: true }
}

// Troca (ou tira, com caminho null) a foto da pessoa; a anterior é apagada.
export async function definirFoto(perfilId: string, caminho: string | null): Promise<Resultado> {
  const ctx = await sessaoAdmin()
  if (!ctx) return { error: 'Só a Administração pode mudar a foto.' }
  if (!UUID.test(perfilId)) return { error: 'Pessoa inválida.' }
  if (caminho !== null && !caminhoDaPessoa(caminho, perfilId)) return { error: 'Ficheiro inválido.' }
  const { data: antes } = await ctx.supabase.from('perfis').select('foto_caminho').eq('id', perfilId).maybeSingle()
  const { error } = await ctx.supabase.from('perfis').update({ foto_caminho: caminho }).eq('id', perfilId)
  if (error) return { error: error.message }
  const anterior = (antes?.foto_caminho as string | null) ?? null
  if (anterior && anterior !== caminho) await ctx.supabase.storage.from(BALDE_EQUIPA).remove([anterior])
  refrescar(perfilId)
  return { ok: true }
}
