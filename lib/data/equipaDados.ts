import type { SupabaseClient } from '@supabase/supabase-js'
import { idsContasPartilhadas } from './contasPartilhadas'
import {
  BALDE_EQUIPA,
  resumoFaltas,
  resumoFerias,
  type FaltaEquipa,
  type PedidoFeriasPessoa,
  type ResumoFaltas,
  type ResumoFerias,
} from './equipaRH'

// Leitura dos dados da página Equipa (só a Administração: as tabelas de
// faltas e documentos e o balde de ficheiros só abrem ao papel admin).

export type PessoaEquipa = {
  id: string
  nome: string
  papel: string
  telefone: string | null
  ativo: boolean
  saiuEm: string | null
  estudioIds: number[]
  slug: string // estúdio principal, para os feriados
  foto: string | null // link temporário
  fotoCaminho: string | null
  tipoContrato: 'contrato' | 'recibos_verdes' | null
  horasDiarias: number | null
  ferias: ResumoFerias
  faltas: ResumoFaltas
  documentos: number
}

export type DocumentoEquipa = {
  id: string
  nome: string
  categoria: string
  caminho: string
  tamanho: number
  tipo_mime: string | null
  criado_em: string
  link: string | null
}

type LinhaPerfil = {
  id: string
  nome: string
  papel: string
  telefone: string | null
  ativo: boolean
  saiu_em: string | null
  foto_caminho: string | null
  eliminado_em: string | null
  ligacoes: { estudio_id: number }[] | null
}

const VALIDADE_LINKS = 60 * 60 // 1 hora

export async function linksTemporarios(supabase: SupabaseClient, caminhos: string[]): Promise<Map<string, string>> {
  const unicos = [...new Set(caminhos.filter(Boolean))]
  const mapa = new Map<string, string>()
  if (unicos.length === 0) return mapa
  const { data } = await supabase.storage.from(BALDE_EQUIPA).createSignedUrls(unicos, VALIDADE_LINKS)
  for (const l of data ?? []) if (l.path && l.signedUrl) mapa.set(l.path, l.signedUrl)
  return mapa
}

export async function carregarEquipa(
  supabase: SupabaseClient,
  ano: number,
  estudios: { id: number; slug: string }[],
  apenas?: string
): Promise<PessoaEquipa[]> {
  let consultaPerfis = supabase
    .from('perfis')
    .select('id, nome, papel, telefone, ativo, saiu_em, foto_caminho, eliminado_em, ligacoes:perfis_estudios(estudio_id)')
    .is('eliminado_em', null)
    .neq('papel', 'admin')
  if (apenas) consultaPerfis = consultaPerfis.eq('id', apenas)
  let consultaFaltas = supabase
    .from('equipa_faltas')
    .select('id, perfil_id, inicio, fim, justificada, motivo, nota, dias_uteis, documento_id')
    .lte('inicio', `${ano}-12-31`)
    .gte('fim', `${ano}-01-01`)
  if (apenas) consultaFaltas = consultaFaltas.eq('perfil_id', apenas)
  let consultaFerias = supabase.from('pedidos_ferias').select('perfil_id, ano, dias, dias_uteis, estado').in('ano', [ano - 1, ano, ano + 1])
  if (apenas) consultaFerias = consultaFerias.eq('perfil_id', apenas)
  let consultaDocs = supabase.from('equipa_documentos').select('perfil_id')
  if (apenas) consultaDocs = consultaDocs.eq('perfil_id', apenas)

  const [perfis, partilhadas, faltas, ferias, docs, configs] = await Promise.all([
    consultaPerfis,
    idsContasPartilhadas(),
    consultaFaltas,
    consultaFerias,
    consultaDocs,
    supabase.from('config_assiduidade').select('perfil_id, horas_diarias, tipo_contrato'),
  ])
  const erro = perfis.error ?? faltas.error ?? ferias.error ?? docs.error ?? configs.error
  if (erro) throw new Error(erro.message)

  const slugDe = new Map(estudios.map((e) => [e.id, e.slug]))
  const linhas = ((perfis.data ?? []) as unknown as LinhaPerfil[]).filter((p) => !partilhadas.has(p.id))
  const fotos = await linksTemporarios(
    supabase,
    linhas.map((p) => p.foto_caminho ?? '')
  )
  const todasFaltas = (faltas.data ?? []) as FaltaEquipa[]
  const todosPedidos = (ferias.data ?? []) as (PedidoFeriasPessoa & { perfil_id: string })[]
  const nDocs = new Map<string, number>()
  for (const d of (docs.data ?? []) as { perfil_id: string }[]) nDocs.set(d.perfil_id, (nDocs.get(d.perfil_id) ?? 0) + 1)
  const config = new Map(
    ((configs.data ?? []) as { perfil_id: string; horas_diarias: number | string; tipo_contrato: 'contrato' | 'recibos_verdes' }[]).map((c) => [c.perfil_id, c])
  )

  return linhas
    .map((p) => {
      const estudioIds = (p.ligacoes ?? []).map((l) => l.estudio_id).sort((a, b) => a - b)
      const slug = slugDe.get(estudioIds[0]) ?? estudios[0]?.slug ?? 'fatima'
      const c = config.get(p.id)
      return {
        id: p.id,
        nome: p.nome.trim(),
        papel: p.papel,
        telefone: p.telefone,
        ativo: p.ativo,
        saiuEm: p.saiu_em,
        estudioIds,
        slug,
        foto: p.foto_caminho ? fotos.get(p.foto_caminho) ?? null : null,
        fotoCaminho: p.foto_caminho,
        tipoContrato: c?.tipo_contrato ?? null,
        horasDiarias: c ? Number(c.horas_diarias) : null,
        ferias: resumoFerias(
          todosPedidos.filter((x) => x.perfil_id === p.id),
          ano,
          slug
        ),
        faltas: resumoFaltas(
          todasFaltas.filter((f) => f.perfil_id === p.id),
          ano,
          slug
        ),
        documentos: nDocs.get(p.id) ?? 0,
      }
    })
    .sort((a, b) => Number(b.ativo) - Number(a.ativo) || a.nome.localeCompare(b.nome, 'pt'))
}

export async function carregarFichaPessoa(supabase: SupabaseClient, perfilId: string, ano: number) {
  const [faltas, pedidos, docs] = await Promise.all([
    supabase
      .from('equipa_faltas')
      .select('id, perfil_id, inicio, fim, justificada, motivo, nota, dias_uteis, documento_id')
      .eq('perfil_id', perfilId)
      .order('inicio', { ascending: false }),
    supabase
      .from('pedidos_ferias')
      .select('id, ano, dias, dias_uteis, estado, estudio_id')
      .eq('perfil_id', perfilId)
      .in('ano', [ano - 1, ano, ano + 1])
      .order('criado_em', { ascending: false }),
    supabase
      .from('equipa_documentos')
      .select('id, nome, categoria, caminho, tamanho, tipo_mime, criado_em')
      .eq('perfil_id', perfilId)
      .order('criado_em', { ascending: false }),
  ])
  const erro = faltas.error ?? pedidos.error ?? docs.error
  if (erro) throw new Error(erro.message)
  const documentosSemLink = (docs.data ?? []) as Omit<DocumentoEquipa, 'link'>[]
  const links = await linksTemporarios(
    supabase,
    documentosSemLink.map((d) => d.caminho)
  )
  return {
    faltas: (faltas.data ?? []) as FaltaEquipa[],
    pedidos: (pedidos.data ?? []) as (PedidoFeriasPessoa & { id: string; estudio_id: number })[],
    documentos: documentosSemLink.map((d) => ({ ...d, link: links.get(d.caminho) ?? null })),
  }
}
