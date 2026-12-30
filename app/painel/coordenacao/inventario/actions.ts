'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getSessaoAtual } from '@/lib/data/sessao'
import { podeAcederCoordenacao } from '@/lib/data/acessos'
import { getEstudios } from '@/lib/data/estudios'
import {
  COLUNAS_PRODUTO,
  lerQuantidade,
  numero,
  sincronizarAlertasInventario,
  type ProdutoInventario,
} from '@/lib/data/inventario'
import { OPCOES_MESES, sincronizarAlertaContagem, UNIDADES } from '@/lib/data/inventarioAgenda'
import { hojeEmLisboa } from '@/lib/data/hoje'

const ROTA = '/painel/coordenacao/inventario'

function voltar(estudioId: number, extra = ''): never {
  redirect(`${ROTA}?estudio=${estudioId}${extra}`)
}

function comErro(estudioId: number, msg: string): never {
  voltar(estudioId, `&error=${encodeURIComponent(msg)}`)
}

async function contexto(formData: FormData) {
  const sessao = await getSessaoAtual()
  if (!sessao.userId || !podeAcederCoordenacao(sessao.email)) redirect('/painel?erro=sem-acesso')
  const estudioId = Number(formData.get('estudio_id'))
  if (!Number.isInteger(estudioId) || estudioId <= 0) redirect(ROTA)
  const supabase = await createClient()
  const estudios = await getEstudios(supabase)
  const nomeEstudio = (id: number) => estudios.find((e) => e.id === id)?.nome ?? ''
  return { sessao, estudioId, supabase, nomeEstudio }
}

function texto(formData: FormData, campo: string, max: number): string {
  return String(formData.get(campo) ?? '').trim().replace(/\s+/g, ' ').slice(0, max)
}

function normalizar(p: Record<string, unknown>): ProdutoInventario {
  return { ...(p as ProdutoInventario), quantidade: numero(p.quantidade), minimo: numero(p.minimo) }
}

function mensagemDeErro(code: string | undefined, fallback: string): string {
  return code === '23505' ? 'Já existe um produto com esse nome (neste estúdio ou no outro escolhido).' : fallback
}

function lerCampos(formData: FormData) {
  return {
    nome: texto(formData, 'nome', 80),
    categoria: texto(formData, 'categoria', 40) || 'Geral',
    unidade: UNIDADES.includes(texto(formData, 'unidade', 15)) ? texto(formData, 'unidade', 15) : 'un.',
    notas: texto(formData, 'notas', 300) || null,
    minimo: lerQuantidade(formData.get('minimo') ?? '0'),
  }
}

function semMinimo<T extends { minimo: unknown }>(c: T) {
  const { minimo: _m, ...resto } = c
  void _m
  return resto
}

// Um produto novo pode ficar logo nos dois estúdios ("também em…"). A
// quantidade é opcional: sem ela, o produto fica "por contar" até à primeira
// contagem no estúdio, e não dá aviso.
export async function criarProduto(formData: FormData) {
  const { sessao, estudioId, supabase, nomeEstudio } = await contexto(formData)
  const campos = lerCampos(formData)
  const brutoQ = String(formData.get('quantidade') ?? '').trim()
  const quantidade = brutoQ === '' ? null : lerQuantidade(brutoQ)
  if (!campos.nome) comErro(estudioId, 'Escreva o nome do produto.')
  if (campos.minimo === null || (brutoQ !== '' && quantidade === null)) comErro(estudioId, 'A quantidade e o mínimo têm de ser números iguais ou maiores que 0.')
  const outros = formData
    .getAll('tambem_em')
    .map(Number)
    .filter((id) => Number.isInteger(id) && id > 0 && id !== estudioId && nomeEstudio(id))
  const agora = new Date().toISOString()
  const linhas = [estudioId, ...outros].map((id) => ({
    ...campos,
    estudio_id: id,
    quantidade: id === estudioId ? (quantidade ?? 0) : 0,
    contado_em: id === estudioId && quantidade !== null ? agora : null,
    contado_por: id === estudioId && quantidade !== null ? sessao.userId : null,
    atualizado_por: sessao.userId,
  }))
  const { data, error } = await supabase.from('inventario_produtos').insert(linhas).select(COLUNAS_PRODUTO)
  if (error || !data?.length) comErro(estudioId, mensagemDeErro(error?.code, 'Não foi possível adicionar o produto.'))
  const contados = data.map(normalizar).filter((p) => p.contado_em)
  if (contados.length) {
    await supabase
      .from('inventario_movimentos')
      .insert(contados.map((p) => ({ produto_id: p.id, estudio_id: p.estudio_id, tipo: 'contagem', antes: 0, depois: p.quantidade, feito_por: sessao.userId })))
    await sincronizarAlertasInventario(supabase, contados, nomeEstudio)
  }
  revalidatePath('/painel', 'layout')
  voltar(estudioId, '&ok=adicionado')
}

export async function editarProduto(formData: FormData) {
  const { sessao, estudioId, supabase, nomeEstudio } = await contexto(formData)
  const id = String(formData.get('id') ?? '')
  const lidos = lerCampos(formData)
  if (!id) voltar(estudioId)
  if (!lidos.nome) comErro(estudioId, 'Escreva o nome do produto.')
  // O mínimo edita-se na própria linha da lista; aqui só se o formulário o trouxer.
  const temMinimo = formData.has('minimo')
  if (temMinimo && lidos.minimo === null) comErro(estudioId, 'O mínimo tem de ser um número igual ou maior que 0.')
  const campos = temMinimo ? lidos : semMinimo(lidos)
  const { data, error } = await supabase
    .from('inventario_produtos')
    .update({ ...campos, atualizado_em: new Date().toISOString(), atualizado_por: sessao.userId })
    .eq('id', id)
    .eq('estudio_id', estudioId)
    .select(COLUNAS_PRODUTO)
    .single()
  if (error || !data) comErro(estudioId, mensagemDeErro(error?.code, 'Não foi possível guardar o produto.'))
  // Mudar o mínimo pode abrir ou fechar o alerta.
  await sincronizarAlertasInventario(supabase, [normalizar(data)], nomeEstudio)
  revalidatePath('/painel', 'layout')
  voltar(estudioId, '&ok=guardado')
}

export async function apagarProduto(formData: FormData) {
  const { estudioId, supabase } = await contexto(formData)
  const id = String(formData.get('id') ?? '')
  // Os alertas e o histórico do produto saem com ele (on delete cascade).
  const { error } = await supabase.from('inventario_produtos').delete().eq('id', id).eq('estudio_id', estudioId)
  if (error) comErro(estudioId, 'Não foi possível apagar o produto.')
  revalidatePath('/painel', 'layout')
  voltar(estudioId, '&ok=apagado')
}

// A lista inteira de uma vez (campos q_<id> e m_<id>): grava só as linhas
// que mudaram. Mudar a quantidade conta como contagem desse produto.
export async function guardarLista(formData: FormData) {
  const { sessao, estudioId, supabase, nomeEstudio } = await contexto(formData)
  const { data: lista } = await supabase.from('inventario_produtos').select(COLUNAS_PRODUTO).eq('estudio_id', estudioId)
  const produtos = (lista ?? []).map(normalizar)
  const agora = new Date().toISOString()
  const atualizados: ProdutoInventario[] = []
  const movimentos: Record<string, unknown>[] = []
  for (const p of produtos) {
    const brutoQ = formData.get(`q_${p.id}`)
    const brutoM = formData.get(`m_${p.id}`)
    if (brutoQ === null && brutoM === null) continue
    const q = brutoQ === null || String(brutoQ).trim() === '' ? p.quantidade : lerQuantidade(brutoQ)
    const m = brutoM === null || String(brutoM).trim() === '' ? p.minimo : lerQuantidade(brutoM)
    if (q === null || m === null) comErro(estudioId, `"${p.nome}": a quantidade e o mínimo têm de ser números iguais ou maiores que 0.`)
    const mudouQ = q !== p.quantidade
    if (!mudouQ && m === p.minimo) continue
    const { error } = await supabase
      .from('inventario_produtos')
      .update({ quantidade: q, minimo: m, ...(mudouQ ? { contado_em: agora } : {}), atualizado_em: agora, atualizado_por: sessao.userId })
      .eq('id', p.id)
    if (error) comErro(estudioId, `Não foi possível guardar "${p.nome}". As linhas anteriores ficaram guardadas.`)
    if (mudouQ) movimentos.push({ produto_id: p.id, estudio_id: estudioId, tipo: 'contagem', antes: p.quantidade, depois: q, feito_por: sessao.userId })
    atualizados.push({ ...p, quantidade: q, minimo: m })
  }
  if (movimentos.length) await supabase.from('inventario_movimentos').insert(movimentos)
  // Um produto ainda por contar não dá aviso.
  await sincronizarAlertasInventario(supabase, atualizados.filter((p) => p.contado_em), nomeEstudio)
  revalidatePath('/painel', 'layout')
  voltar(estudioId, `&ok=lista&n=${atualizados.length}`)
}

// Quando se conta o inventário deste estúdio (30 dez 2026).
export async function guardarAgenda(formData: FormData) {
  const { sessao, estudioId, supabase, nomeEstudio } = await contexto(formData)
  const meses = Number(formData.get('meses'))
  const regra = formData.get('regra') === 'dia' ? 'dia' : 'semana'
  const dia = Number(formData.get('dia'))
  const ordem = Number(formData.get('ordem'))
  const diaSemana = Number(formData.get('dia_semana'))
  const desde = String(formData.get('desde') ?? '')
  if (!OPCOES_MESES.some((o) => o.valor === meses)) comErro(estudioId, 'Escolha de quanto em quanto tempo se conta.')
  if (!/^\d{4}-\d{2}$/.test(desde)) comErro(estudioId, 'Escolha o mês da primeira contagem.')
  if (regra === 'dia' && !(Number.isInteger(dia) && dia >= 1 && dia <= 28)) comErro(estudioId, 'O dia do mês tem de ser entre 1 e 28.')
  if (regra === 'semana' && !(ordem >= 1 && ordem <= 5 && diaSemana >= 1 && diaSemana <= 7)) comErro(estudioId, 'Escolha a semana e o dia.')

  const { error } = await supabase.from('inventario_agenda').upsert({
    estudio_id: estudioId,
    meses,
    regra,
    dia: regra === 'dia' ? dia : null,
    ordem: regra === 'semana' ? ordem : null,
    dia_semana: regra === 'semana' ? diaSemana : null,
    desde: `${desde}-01`,
    atualizado_em: new Date().toISOString(),
    atualizado_por: sessao.userId,
  })
  if (error) comErro(estudioId, 'Não foi possível guardar o calendário da contagem.')
  await sincronizarAlertaContagem(supabase, hojeEmLisboa(), [{ id: estudioId, nome: nomeEstudio(estudioId) }])
  revalidatePath('/painel', 'layout')
  voltar(estudioId, '&ok=agenda')
}

export async function apagarAgenda(formData: FormData) {
  const { estudioId, supabase, nomeEstudio } = await contexto(formData)
  const { error } = await supabase.from('inventario_agenda').delete().eq('estudio_id', estudioId)
  if (error) comErro(estudioId, 'Não foi possível tirar o calendário da contagem.')
  await sincronizarAlertaContagem(supabase, hojeEmLisboa(), [{ id: estudioId, nome: nomeEstudio(estudioId) }])
  revalidatePath('/painel', 'layout')
  voltar(estudioId, '&ok=agenda_apagada')
}
