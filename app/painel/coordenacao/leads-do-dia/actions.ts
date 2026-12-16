'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getSessaoAtual } from '@/lib/data/sessao'
import { podeAcederCoordenacao } from '@/lib/data/acessos'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { ORIGEM_TAREFA_LEADS } from '@/lib/data/leadsDoDia'

// Ações do ecrã "Leads do dia" (Coordenação).

type Resultado = { ok: true } | { error: string }

async function exigirCoordenacao() {
  const sessao = await getSessaoAtual()
  if (!podeAcederCoordenacao(sessao.email)) throw new Error('Sem acesso à Coordenação.')
  return sessao
}

function revalidar(estudioSlug: string) {
  revalidatePath('/painel/coordenacao/leads-do-dia')
  revalidatePath(`/painel/${estudioSlug}/leads`)
}

// Passa a ação a um instrutor: fica como tarefa dele, para hoje, com o
// porquê, a mensagem pronta e a ligação para a ficha da lead.
export async function passarAInstrutor(input: {
  leadId: string
  estudioId: number
  estudioSlug: string
  nome: string
  acao: string
  motivo: string
  mensagem: string | null
  responsavelId: string
}): Promise<Resultado> {
  const sessao = await exigirCoordenacao()
  const hoje = hojeEmLisboa()
  const supabase = await createClient()
  const origemId = `${input.leadId}:${hoje}`
  const { data: ja } = await supabase.from('tarefas').select('id').eq('origem', ORIGEM_TAREFA_LEADS).eq('origem_id', origemId).maybeSingle()
  if (ja) return { error: 'Esta lead já foi passada hoje.' }
  const descricao = [
    input.motivo,
    input.mensagem ? `Mensagem pronta:\n${input.mensagem}` : null,
    `Ficha da lead: /painel/${input.estudioSlug}/leads/${input.leadId}`,
    'Depois de falar com a pessoa, registe o contacto na ficha da lead.',
  ]
    .filter(Boolean)
    .join('\n\n')
  const { error } = await supabase.from('tarefas').insert({
    titulo: `${input.acao}: ${input.nome}`,
    descricao,
    lista: 'Tarefas diárias',
    estudio_id: input.estudioId,
    responsavel_id: input.responsavelId,
    prazo: hoje,
    origem: ORIGEM_TAREFA_LEADS,
    origem_id: origemId,
    criado_por: sessao.userId,
  })
  if (error) return { error: error.message }
  revalidar(input.estudioSlug)
  revalidatePath('/painel', 'layout')
  return { ok: true }
}

const COMO_FOI = {
  mensagem: { tipo: 'WhatsApp', resultado: 'Mensagem enviada', sucesso: false },
  atendeu: { tipo: 'Telefone', resultado: 'Ligou e falou com a pessoa', sucesso: true },
  nao_atendeu: { tipo: 'Telefone', resultado: 'Ligou e não atendeu', sucesso: false },
} as const
export type ComoFoi = keyof typeof COMO_FOI

// "Feito": regista o contacto na lead (conta como tentativa, como na
// ficha) e limpa o "próximo contacto" que era para hoje ou já passou.
export async function registarContactoDoDia(input: { leadId: string; estudioSlug: string; como: ComoFoi }): Promise<Resultado> {
  const sessao = await exigirCoordenacao()
  const c = COMO_FOI[input.como]
  if (!c) return { error: 'Escolha como foi o contacto.' }
  const hoje = hojeEmLisboa()
  const supabase = await createClient()
  const { error } = await supabase.from('lead_contactos').insert({
    lead_id: input.leadId,
    data: hoje,
    tipo: c.tipo,
    resultado: c.resultado,
    sucesso: c.sucesso,
    nota: 'Registado em Leads do dia',
    feito_por: sessao.userId,
  })
  if (error) return { error: error.message }
  await supabase
    .from('leads')
    .update({ proximo_contacto: null, proximo_contacto_hora: null })
    .eq('id', input.leadId)
    .lte('proximo_contacto', hoje)
  revalidar(input.estudioSlug)
  return { ok: true }
}

export async function darLeadComoPerdida(input: { leadId: string; estudioSlug: string }): Promise<Resultado> {
  await exigirCoordenacao()
  const supabase = await createClient()
  const { error } = await supabase
    .from('leads')
    .update({ estado: 'Perdida', fecho_em: hojeEmLisboa() })
    .eq('id', input.leadId)
    .not('estado', 'in', '("Ganha","Perdida")')
  if (error) return { error: error.message }
  revalidar(input.estudioSlug)
  return { ok: true }
}

// "Veio" / "Faltou" à experimental que já passou. Faltou faz o mesmo que
// o botão da ficha: a lead passa a "Falhou a experimental" e as sessões
// experimentais dela que ficaram marcadas até hoje são desmarcadas.
export async function registarExperimental(input: { leadId: string; estudioSlug: string; veio: boolean }): Promise<Resultado> {
  await exigirCoordenacao()
  const hoje = hojeEmLisboa()
  const supabase = await createClient()
  const { data: lead } = await supabase.from('leads').select('estado, cliente_id, visita_data').eq('id', input.leadId).maybeSingle()
  if (!lead) return { error: 'Lead não encontrada.' }
  if (lead.cliente_id || lead.estado === 'Ganha') return { error: 'Esta lead já é cliente.' }
  if (input.veio) {
    const { error } = await supabase.from('leads').update({ estado: 'Experimental realizada' }).eq('id', input.leadId)
    if (error) return { error: error.message }
  } else {
    const { error } = await supabase
      .from('leads')
      .update({
        estado: 'Falhou a experimental',
        ...(lead.visita_data && lead.visita_data <= hoje ? { visita_data: null, visita_hora: null, visita_marcada_em: null } : {}),
      })
      .eq('id', input.leadId)
    if (error) return { error: error.message }
    await supabase
      .from('agenda_eventos')
      .update({ estado: 'Cancelado', motivo_cancelamento: 'Não compareceu à sessão experimental' })
      .eq('lead_id', input.leadId)
      .eq('tipo', 'Sessão experimental')
      .eq('estado', 'Agendado')
      .lte('data', hoje)
    revalidatePath(`/painel/${input.estudioSlug}/agenda`)
  }
  revalidar(input.estudioSlug)
  return { ok: true }
}
