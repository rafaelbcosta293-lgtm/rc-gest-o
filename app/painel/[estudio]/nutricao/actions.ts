'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { fimDoMesSeguinte, minutos } from '@/lib/data/nutricao'
import { somarDiasIso } from '@/lib/appClientes/tempo'

const HORA = /^\d{2}:\d{2}$/
const DATA = /^\d{4}-\d{2}-\d{2}$/

function voltar(slug: string, params: Record<string, string>): never {
  const q = new URLSearchParams(params).toString()
  revalidatePath(`/painel/${slug}/nutricao`)
  redirect(`/painel/${slug}/nutricao${q ? `?${q}` : ''}`)
}

const texto = (fd: FormData, campo: string) => String(fd.get(campo) ?? '').trim()

// Horas disponíveis da nutricionista num estúdio. Com "repetir", o mesmo
// período fica em todas as semanas até ao fim do mês seguinte.
export async function adicionarDisponibilidade(formData: FormData) {
  const slug = texto(formData, 'estudio_slug')
  const estudioId = Number(formData.get('estudio_id'))
  const data = texto(formData, 'data')
  const inicio = texto(formData, 'hora_inicio')
  const fim = texto(formData, 'hora_fim')
  const repetir = formData.get('repetir') === 'on'
  if (!DATA.test(data) || !HORA.test(inicio) || !HORA.test(fim)) voltar(slug, { erro: 'Indica o dia e as horas.' })
  if (minutos(fim) - minutos(inicio) < 45) voltar(slug, { erro: 'O período tem de ter pelo menos 45 minutos.' })
  const hoje = hojeEmLisboa()
  if (data < hoje) voltar(slug, { erro: 'Esse dia já passou.' })

  const dias = [data]
  if (repetir) {
    const ate = fimDoMesSeguinte(hoje)
    for (let d = somarDiasIso(data, 7); d <= ate; d = somarDiasIso(d, 7)) dias.push(d)
  }
  const supabase = await createClient()
  const { data: user } = await supabase.auth.getUser()
  // Não repete um período igual que já exista.
  const { data: existentes } = await supabase
    .from('nutricao_disponibilidade')
    .select('data, hora_inicio, hora_fim')
    .eq('estudio_id', estudioId)
    .in('data', dias)
  const ja = new Set((existentes ?? []).map((e) => `${e.data}|${String(e.hora_inicio).slice(0, 5)}|${String(e.hora_fim).slice(0, 5)}`))
  const novas = dias
    .filter((d) => !ja.has(`${d}|${inicio}|${fim}`))
    .map((d) => ({ estudio_id: estudioId, data: d, hora_inicio: inicio, hora_fim: fim, criado_por: user.user?.id ?? null }))
  if (novas.length) {
    const { error } = await supabase.from('nutricao_disponibilidade').insert(novas)
    if (error) voltar(slug, { erro: error.message })
  }
  voltar(slug, { ok: novas.length === 1 ? 'Horas guardadas.' : `Horas guardadas em ${novas.length} dias.` })
}

export async function apagarDisponibilidade(formData: FormData) {
  const slug = texto(formData, 'estudio_slug')
  const supabase = await createClient()
  const { error } = await supabase.from('nutricao_disponibilidade').delete().eq('id', texto(formData, 'id'))
  if (error) voltar(slug, { erro: error.message })
  voltar(slug, { ok: 'Horas apagadas. As consultas já marcadas ficam.' })
}

// Consulta marcada pela equipa (ou pela nutricionista): pode ser fora das
// horas disponíveis, mas nunca por cima de outra consulta.
export async function marcarConsulta(formData: FormData) {
  const slug = texto(formData, 'estudio_slug')
  const estudioId = Number(formData.get('estudio_id'))
  const clienteId = texto(formData, 'cliente_id')
  const data = texto(formData, 'data')
  const hora = texto(formData, 'hora')
  const duracao = Number(formData.get('duracao'))
  const modo = formData.get('modo') === 'online' ? 'online' : 'presencial'
  if (!clienteId) voltar(slug, { erro: 'Escolhe o cliente.' })
  if (!DATA.test(data) || !HORA.test(hora) || !(duracao >= 15)) voltar(slug, { erro: 'Indica o dia, a hora e a duração.' })
  const supabase = await createClient()
  const { data: user } = await supabase.auth.getUser()
  const { error } = await supabase.rpc('marcar_consulta_nutricao', {
    p_cliente: clienteId,
    p_estudio: estudioId,
    p_data: data,
    p_hora: hora,
    p_duracao: duracao,
    p_primeira: formData.get('primeira') === 'on',
    p_modo: modo,
    p_origem: 'gestao',
    p_nota: texto(formData, 'nota') || null,
    p_criado_por: user.user?.id ?? null,
  })
  if (error) voltar(slug, { erro: error.code === 'P0001' ? error.message : 'Não foi possível marcar a consulta.' })
  voltar(slug, { ok: 'Consulta marcada.' })
}

// A nutricionista viu a marcação feita na app e fica com ela.
export async function aprovarConsulta(formData: FormData) {
  const slug = texto(formData, 'estudio_slug')
  const supabase = await createClient()
  const { data: user } = await supabase.auth.getUser()
  const { error } = await supabase
    .from('nutricao_consultas')
    .update({ revista_em: new Date().toISOString(), revista_por: user.user?.id ?? null })
    .eq('id', texto(formData, 'id'))
  if (error) voltar(slug, { erro: error.message })
  voltar(slug, { ok: 'Marcação aprovada.' })
}

// Mudar o dia, a hora ou a duração. Conta como revista; na app o cliente
// vê o novo horário, com a indicação de que foi ajustado.
export async function ajustarConsulta(formData: FormData) {
  const slug = texto(formData, 'estudio_slug')
  const id = texto(formData, 'id')
  const data = texto(formData, 'data')
  const hora = texto(formData, 'hora')
  const duracao = Number(formData.get('duracao'))
  if (!DATA.test(data) || !HORA.test(hora) || !(duracao >= 15 && duracao <= 180)) voltar(slug, { erro: 'Indica o dia, a hora e a duração.' })
  const supabase = await createClient()
  const { data: user } = await supabase.auth.getUser()
  const { data: atual } = await supabase.from('nutricao_consultas').select('data, hora_inicio, duracao_min').eq('id', id).maybeSingle()
  if (!atual) voltar(slug, { erro: 'Consulta não encontrada.' })
  const ini = minutos(hora)
  const { data: doDia } = await supabase
    .from('nutricao_consultas')
    .select('id, hora_inicio, duracao_min')
    .eq('data', data)
    .eq('estado', 'Marcada')
    .neq('id', id)
  const choca = (doDia ?? []).some((c) => {
    const ci = minutos(String(c.hora_inicio))
    return ci < ini + duracao && ini < ci + Number(c.duracao_min)
  })
  if (choca) voltar(slug, { erro: 'Esse horário choca com outra consulta.' })
  const mudouHorario = atual.data !== data || String(atual.hora_inicio).slice(0, 5) !== hora
  const agora = new Date().toISOString()
  const { error } = await supabase
    .from('nutricao_consultas')
    .update({
      data,
      hora_inicio: hora,
      duracao_min: duracao,
      revista_em: agora,
      revista_por: user.user?.id ?? null,
      ...(mudouHorario ? { ajustada_em: agora, confirmacao: null, confirmacao_em: null } : {}),
    })
    .eq('id', id)
  if (error) voltar(slug, { erro: error.message })
  voltar(slug, { ok: mudouHorario ? 'Horário ajustado. O cliente vê o novo horário na app.' : 'Consulta atualizada.' })
}

export async function cancelarConsulta(formData: FormData) {
  const slug = texto(formData, 'estudio_slug')
  const supabase = await createClient()
  const { data: user } = await supabase.auth.getUser()
  const { error } = await supabase
    .from('nutricao_consultas')
    .update({
      estado: 'Cancelada',
      cancelada_em: new Date().toISOString(),
      motivo_cancelamento: texto(formData, 'motivo') || 'Cancelada pelo estúdio',
      revista_em: new Date().toISOString(),
      revista_por: user.user?.id ?? null,
    })
    .eq('id', texto(formData, 'id'))
    .eq('estado', 'Marcada')
  if (error) voltar(slug, { erro: error.message })
  voltar(slug, { ok: 'Consulta cancelada.' })
}
