'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getSessaoAtual } from '@/lib/data/sessao'
import { intervaloCurto } from '@/lib/data/presencas'
import { somarDias } from '@/lib/data/horarios'

// Horário novo lançado pela coordenação (pedido do Rafael, 24 dez 2026):
// o instrutor abre o horário dessa semana e confirma que o viu, ou diz o
// que está errado. A faixa no topo só desaparece depois disso.

function ler(formData: FormData) {
  const estudioId = Number(formData.get('estudio_id'))
  const semana = String(formData.get('semana') ?? '')
  const slug = String(formData.get('slug') ?? '')
  const valido = Number.isInteger(estudioId) && estudioId > 0 && /^\d{4}-\d{2}-\d{2}$/.test(semana) && /^[a-z0-9-]+$/.test(slug)
  return { estudioId, semana, slug, valido }
}

function paraOHorario(slug: string, semana: string, qs = ''): never {
  redirect(`/painel/${slug}/horarios?semana=${semana}${qs}#confirmar-horario`)
}

// "Ver e confirmar": marca que abriu e leva ao horário dessa semana.
export async function abrirAvisoHorario(formData: FormData) {
  const { estudioId, semana, slug, valido } = ler(formData)
  const sessao = await getSessaoAtual()
  if (!valido || !sessao.userId) redirect('/painel')
  const supabase = await createClient()
  await supabase
    .from('avisos_horario')
    .update({ visto_em: new Date().toISOString() })
    .eq('perfil_id', sessao.userId)
    .eq('estudio_id', estudioId)
    .eq('semana', semana)
    .is('visto_em', null)
  paraOHorario(slug, semana)
}

export async function confirmarHorario(formData: FormData) {
  const { estudioId, semana, slug, valido } = ler(formData)
  const sessao = await getSessaoAtual()
  if (!valido || !sessao.userId) redirect('/painel')
  const supabase = await createClient()
  const agora = new Date().toISOString()
  const { error } = await supabase
    .from('avisos_horario')
    .update({ confirmado_em: agora, visto_em: agora, problema: null, problema_em: null })
    .eq('perfil_id', sessao.userId)
    .eq('estudio_id', estudioId)
    .eq('semana', semana)
  revalidatePath('/painel', 'layout')
  paraOHorario(slug, semana, error ? `&error=${encodeURIComponent('Não foi possível confirmar. Tente outra vez.')}` : '')
}

export async function indicarErroHorario(formData: FormData) {
  const { estudioId, semana, slug, valido } = ler(formData)
  const problema = String(formData.get('problema') ?? '').trim().slice(0, 500)
  const sessao = await getSessaoAtual()
  if (!valido || !sessao.userId) redirect('/painel')
  if (!problema) paraOHorario(slug, semana, `&erro_horario=1&error=${encodeURIComponent('Escreva o que está errado no horário.')}`)
  const supabase = await createClient()
  const agora = new Date().toISOString()
  const { data: linha, error } = await supabase
    .from('avisos_horario')
    .update({ problema, problema_em: agora, visto_em: agora, confirmado_em: null })
    .eq('perfil_id', sessao.userId)
    .eq('estudio_id', estudioId)
    .eq('semana', semana)
    .select('perfil:perfis!perfil_id(nome), estudio:estudios!estudio_id(nome)')
    .maybeSingle()
  if (error || !linha) paraOHorario(slug, semana, `&error=${encodeURIComponent('Não foi possível enviar. Tente outra vez.')}`)
  const nome = (linha.perfil as unknown as { nome: string } | null)?.nome?.trim() ?? 'Um instrutor'
  const estudio = (linha.estudio as unknown as { nome: string } | null)?.nome ?? ''
  // Aviso para a gestão (Alertas). Se falhar, o erro fica na mesma visível
  // na Coordenação, ao lado do nome.
  await supabase.from('alerts').insert({
    estudio_id: estudioId,
    regra_chave: 'horario_com_erro',
    severidade: 'Atenção' as const,
    titulo: `${nome} indicou um erro no horário de ${estudio} (${intervaloCurto(semana, somarDias(semana, 6))})`,
    descricao: problema,
  })
  revalidatePath('/painel', 'layout')
  paraOHorario(slug, semana)
}
