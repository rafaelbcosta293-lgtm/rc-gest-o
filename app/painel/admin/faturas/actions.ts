'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getSessaoAtual } from '@/lib/data/sessao'
import { podeAcederAdmin } from '@/lib/data/acessos'
import {
  completarComConfig,
  MAXIMO_EMITIR_SELECIONADAS,
  rascunhoDoFormulario,
  normalizarNif,
  nifValido,
  type RascunhoFatura,
} from '@/lib/data/faturas'
import {
  listarClientesZsgo,
  type ClienteListadoZsgo,
} from '@/lib/zsgo'
import { normalizarTexto } from '@/lib/texto'
import { emitirPedido } from '@/lib/faturacao/emitir'
import { lerConfigFatura } from '@/lib/data/pedidosFatura'

const PAGINA = '/painel/admin/faturas'

function voltar(id: string, params: Record<string, string>): never {
  const q = new URLSearchParams(params).toString()
  redirect(`${PAGINA}?${q}#pedido-${id}`)
}

async function exigirAdmin() {
  const sessao = await getSessaoAtual()
  if (!podeAcederAdmin(sessao.email)) redirect('/painel?erro=sem-acesso')
}

async function guardar(id: string, rascunho: RascunhoFatura) {
  const supabase = await createClient()
  const { error } = await supabase
    .from('pedidos_fatura')
    .update({ rascunho, atualizado_em: new Date().toISOString() })
    .eq('id', id)
    .in('estado', ['pendente', 'erro'])
  return error?.message ?? null
}

export async function guardarRascunhoFatura(formData: FormData) {
  await exigirAdmin()
  const id = formData.get('id') as string
  const erro = await guardar(id, rascunhoDoFormulario(formData))
  revalidatePath(PAGINA)
  if (erro) voltar(id, { error: erro })
  voltar(id, { ok: 'Rascunho guardado.' })
}

export async function rejeitarPedidoFatura(formData: FormData) {
  await exigirAdmin()
  const id = formData.get('id') as string
  const motivo = (formData.get('motivo') as string | null)?.trim() || null
  const supabase = await createClient()
  const { data: userData } = await supabase.auth.getUser()

  const { error } = await supabase
    .from('pedidos_fatura')
    .update({
      estado: 'rejeitada',
      motivo_rejeicao: motivo,
      resolvido_por: userData.user?.id ?? null,
      resolvido_em: new Date().toISOString(),
      atualizado_em: new Date().toISOString(),
    })
    .eq('id', id)
    .in('estado', ['pendente', 'erro'])

  revalidatePath(PAGINA)
  revalidatePath('/painel/admin', 'layout')
  if (error) voltar(id, { error: error.message })
  redirect(`${PAGINA}?ok=${encodeURIComponent('Pedido rejeitado — nenhuma fatura foi emitida.')}`)
}

// Rejeita de uma vez os pedidos escolhidos na lista (pedido do Rafael,
// 23 dez 2026): nenhuma fatura é emitida; a equipa vê o motivo.
export async function rejeitarSelecionadas(formData: FormData) {
  await exigirAdmin()
  const ids = [...new Set(formData.getAll('ids').map(String))].filter(Boolean)
  const motivo = (formData.get('motivo') as string | null)?.trim() || null
  const q = new URLSearchParams()
  const antes = new URLSearchParams(String(formData.get('filtros') ?? ''))
  for (const k of ['ver', 'estudio', 'metodo', 'pack', 'est', 'mes', 'nif']) antes.getAll(k).forEach((v) => q.append(k, v))
  if (!ids.length) {
    q.set('error', 'Nenhuma fatura selecionada.')
    redirect(`${PAGINA}?${q.toString()}`)
  }
  const supabase = await createClient()
  const { data: userData } = await supabase.auth.getUser()
  const agora = new Date().toISOString()
  const { data, error } = await supabase
    .from('pedidos_fatura')
    .update({ estado: 'rejeitada', motivo_rejeicao: motivo, resolvido_por: userData.user?.id ?? null, resolvido_em: agora, atualizado_em: agora })
    .in('id', ids)
    .in('estado', ['pendente', 'erro'])
    .select('id')

  revalidatePath(PAGINA)
  revalidatePath('/painel/admin', 'layout')
  if (error) q.set('error', error.message)
  else {
    const n = data?.length ?? 0
    q.set('ok', `${n === 1 ? '1 pedido rejeitado' : `${n} pedidos rejeitados`}: nenhuma fatura foi emitida.`)
    if (n < ids.length) q.set('error', `${ids.length - n} já não estavam por validar e ficaram como estavam.`)
  }
  redirect(`${PAGINA}?${q.toString()}`)
}

// Emite a fatura no ZS Go com os dados do rascunho (tal como estão no
// formulário). Só corre depois de a Administração carregar em "Emitir".
// Formas de pagamento que a app guarda num pagamento (as mesmas do registo).
const METODOS_DO_PAGAMENTO = ['Numerário', 'Multibanco', 'MB Way', 'Transferência']

// Pagamentos antigos (ex.: o botão de seguro que havia até 17 dez 2026)
// ficaram sem forma de pagamento: escolhe-se aqui, grava-se no próprio
// pagamento (fica na auditoria) e na fatura, com o método do ZS Go certo.
export async function definirMetodoPagamento(formData: FormData) {
  await exigirAdmin()
  const id = String(formData.get('id') ?? '')
  const metodo = String(formData.get('metodo') ?? '')
  if (!METODOS_DO_PAGAMENTO.includes(metodo)) voltar(id, { error: 'Escolha a forma de pagamento.' })
  const supabase = await createClient()
  const { data: pedido } = await supabase
    .from('pedidos_fatura')
    .select('pagamento_id, receita_id, rascunho')
    .eq('id', id)
    .in('estado', ['pendente', 'erro'])
    .maybeSingle()
  if (!pedido) voltar(id, { error: 'Este pedido já não está por validar.' })

  const origem = pedido.pagamento_id
    ? supabase.from('pagamentos').update({ metodo }).eq('id', pedido.pagamento_id)
    : supabase.from('receitas_outras').update({ metodo }).eq('id', pedido.receita_id as string)
  const { data: mudou, error } = await origem.is('metodo', null).select('id')
  if (error) voltar(id, { error: error.message })
  if (!mudou?.length) voltar(id, { error: 'O pagamento já tem forma de pagamento.' })

  const config = await lerConfigFatura(supabase)
  const antes = pedido.rascunho as RascunhoFatura
  const rascunho = completarComConfig({ ...antes, documento: { ...antes.documento, metodo } }, config)
  const erroGuardar = await guardar(id, rascunho)
  revalidatePath(PAGINA)
  revalidatePath('/painel/admin', 'layout')
  if (erroGuardar) voltar(id, { error: erroGuardar })
  voltar(id, { ver: 'pendentes', ok: `Forma de pagamento gravada: ${metodo}.` })
}

export async function emitirPedidoFatura(formData: FormData) {
  await exigirAdmin()
  const id = formData.get('id') as string
  const rascunho = rascunhoDoFormulario(formData)
  const supabase = await createClient()
  const { data: userData } = await supabase.auth.getUser()

  // 1) Guarda sempre o que está no ecrã (mesmo que a emissão falhe).
  const erroGuardar = await guardar(id, rascunho)
  if (erroGuardar) voltar(id, { error: erroGuardar })

  // 2) Emite (ver lib/faturacao/emitir.ts — o mesmo da Faturação).
  const r = await emitirPedido(supabase, id, rascunho, userData.user?.id ?? null)
  revalidatePath(PAGINA)
  if (!r.ok) voltar(id, { error: r.erro })

  revalidatePath('/painel/admin', 'layout')
  redirect(
    `${PAGINA}?ok=${encodeURIComponent(
      `Fatura ${r.numero ?? ''} emitida no ZS Go.${r.avisos.length ? ` Avisos: ${r.avisos.join(' · ')}` : ''}`
    )}`
  )
}

// Emite as faturas escolhidas na lista, uma a uma e pela ordem em que
// aparecem (pedido do Rafael, 23 dez 2026). Sai o rascunho guardado de
// cada uma, com o método e o artigo de Acessos / Serviços. Uma que falhe
// não trava as seguintes: fica com o erro, como na emissão uma a uma.
export async function emitirSelecionadas(formData: FormData) {
  await exigirAdmin()
  const ids = [...new Set(formData.getAll('ids').map(String))].filter(Boolean)
  if (!ids.length) redirect(`${PAGINA}?error=${encodeURIComponent('Nenhuma fatura selecionada.')}`)
  if (ids.length > MAXIMO_EMITIR_SELECIONADAS) {
    redirect(`${PAGINA}?error=${encodeURIComponent(`No máximo ${MAXIMO_EMITIR_SELECIONADAS} faturas de cada vez.`)}`)
  }
  const supabase = await createClient()
  const { data: userData } = await supabase.auth.getUser()
  const config = await lerConfigFatura(supabase)

  const numeros: string[] = []
  const falhas: string[] = []
  for (const id of ids) {
    const { data: pedido } = await supabase.from('pedidos_fatura').select('estado, rascunho').eq('id', id).maybeSingle()
    const original = (pedido?.rascunho ?? null) as RascunhoFatura | null
    if (!pedido || !original || !['pendente', 'erro'].includes(pedido.estado as string)) {
      falhas.push(`${original?.cliente.nome ?? 'Pedido'}: já não está por emitir`)
      continue
    }
    const rascunho = completarComConfig(original, config)
    if (JSON.stringify(rascunho) !== JSON.stringify(original)) await guardar(id, rascunho)
    const r = await emitirPedido(supabase, id, rascunho, userData.user?.id ?? null)
    if (r.ok) numeros.push(r.numero ?? '')
    else falhas.push(`${rascunho.cliente.nome}: ${r.erro}`)
  }

  revalidatePath(PAGINA)
  revalidatePath('/painel/admin', 'layout')
  const params: Record<string, string> = {}
  if (numeros.length) {
    params.ok =
      numeros.length === 1
        ? `1 fatura emitida no ZS Go (${numeros[0]}).`
        : `${numeros.length} faturas emitidas no ZS Go (${numeros[0]} a ${numeros[numeros.length - 1]}).`
  }
  if (falhas.length) params.error = `Não emitidas (${falhas.length}): ${falhas.join(' · ')}`
  // Mantém os filtros com que se estava a ver a lista.
  const antes = new URLSearchParams(String(formData.get('filtros') ?? ''))
  const q = new URLSearchParams(params)
  for (const k of ['ver', 'estudio', 'metodo', 'pack', 'est', 'mes', 'nif']) antes.getAll(k).forEach((v) => q.append(k, v))
  redirect(`${PAGINA}?${q.toString()}`)
}

// Se a emissão ficou presa em "a emitir" (ex.: o servidor caiu a meio),
// volta a pôr o pedido em "erro" para se poder rever — com o aviso de
// confirmar primeiro no ZS Go se a fatura chegou a ser criada.
export async function desbloquearPedidoFatura(formData: FormData) {
  await exigirAdmin()
  const id = formData.get('id') as string
  const supabase = await createClient()
  await supabase
    .from('pedidos_fatura')
    .update({
      estado: 'erro',
      ultimo_erro:
        'A emissão foi interrompida. Confirma no ZS Go (Vendas) se a fatura chegou a ser criada antes de emitir outra vez.',
      atualizado_em: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('estado', 'a_emitir')
  revalidatePath(PAGINA)
  voltar(id, {})
}

export type ResultadoSincronizacaoNif = {
  atualizados: { nome: string; nif: string }[]
  ambiguosZsgo: string[]
  ambiguosApp: string[]
  semNifNoZsgo: number
  semCorrespondencia: number
}

const chaveNome = (nome: string) => normalizarTexto(nome).trim().replace(/\s+/g, ' ')

// Preenche o NIF de clientes nossos que ainda não o têm, a partir dos
// clientes já guardados no ZS Go (ex.: de faturas emitidas antes desta
// app existir) — por nome, já que é a única coisa em comum entre os
// dois lados para quem nunca teve uma fatura pedida por aqui. Só
// atualiza quando o nome é inequívoco dos dois lados (nunca um só
// nome com mais do que uma pessoa, de nenhum dos lados) e o NIF
// encontrado é válido — tudo o resto fica listado para se rever à
// mão, nunca a adivinhar.
export async function sincronizarNifsZsgo(): Promise<ResultadoSincronizacaoNif | { error: string }> {
  await exigirAdmin()
  const supabase = await createClient()

  const { data: clientesData, error: erroClientes } = await supabase
    .from('clientes')
    .select('id, nome, nif')
  if (erroClientes) return { error: erroClientes.message }
  const semNif = (clientesData ?? []).filter((c) => !c.nif) as { id: string; nome: string; nif: string | null }[]

  let doZsgo: ClienteListadoZsgo[]
  try {
    doZsgo = await listarClientesZsgo()
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Erro desconhecido ao ler clientes do ZS Go.' }
  }

  const porNomeZsgo = new Map<string, ClienteListadoZsgo[]>()
  for (const c of doZsgo) {
    const k = chaveNome(c.nome)
    porNomeZsgo.set(k, [...(porNomeZsgo.get(k) ?? []), c])
  }
  const porNomeApp = new Map<string, { id: string; nome: string }[]>()
  for (const c of semNif) {
    const k = chaveNome(c.nome)
    porNomeApp.set(k, [...(porNomeApp.get(k) ?? []), c])
  }

  const atualizados: { nome: string; nif: string }[] = []
  const ambiguosZsgo = new Set<string>()
  const ambiguosApp = new Set<string>()
  let semNifNoZsgo = 0
  let semCorrespondencia = 0

  for (const [k, nossos] of porNomeApp) {
    const correspondentes = porNomeZsgo.get(k)
    if (!correspondentes) {
      semCorrespondencia += nossos.length
      continue
    }
    if (nossos.length > 1) {
      ambiguosApp.add(nossos[0].nome)
      continue
    }
    if (correspondentes.length > 1) {
      ambiguosZsgo.add(correspondentes[0].nome)
      continue
    }
    const nif = normalizarNif(correspondentes[0].nif)
    if (!nif || !nifValido(nif)) {
      semNifNoZsgo++
      continue
    }
    const { error } = await supabase.from('clientes').update({ nif }).eq('id', nossos[0].id)
    if (!error) atualizados.push({ nome: nossos[0].nome, nif })
  }

  revalidatePath(PAGINA)
  return {
    atualizados,
    ambiguosZsgo: [...ambiguosZsgo],
    ambiguosApp: [...ambiguosApp],
    semNifNoZsgo,
    semCorrespondencia,
  }
}
