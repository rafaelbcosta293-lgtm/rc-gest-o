'use server'

import { lerQuemFez } from '@/lib/data/quemFez'
import { semSair, type ResultadoSemSair } from '@/lib/acoes/semSair'
import type { Lead, Perfil } from '@/lib/supabase/database.types'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getSessaoAtual } from '@/lib/data/sessao'
import { normalizarTelefoneSms } from '@/lib/sms/gateway'
import type { EstadoLead } from '@/lib/supabase/database.types'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { registarContactoExperimental } from '@/lib/data/contactoExperimental'
import { getEquipaDoEstudio, getEstudioPorSlug, getEstudios } from '@/lib/data/estudios'
import { CANAL_WALK_IN, TIPOS_WALK_IN, canalDaOrigem, tipoDeVisita } from '@/lib/data/relatorioComercial'

function campoOuNull(formData: FormData, nome: string) {
  const v = formData.get(nome)
  if (typeof v !== 'string' || v.trim() === '') return null
  return v.trim()
}

function numeroOuNull(formData: FormData, nome: string) {
  const v = campoOuNull(formData, nome)
  if (v === null) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

// O tipo de walk-in só fica guardado se for um dos três do relatório.
function tipoDeWalkIn(valor: string | null | undefined): string | null {
  return valor && (TIPOS_WALK_IN as readonly string[]).includes(valor) ? valor : null
}

function camposComuns(formData: FormData) {
  const origem = campoOuNull(formData, 'origem')
  // Uma lead é walk-in quando a origem é "Walk-in" (ou quando já vinha
  // marcada assim, das fichas antigas).
  const walkIn = formData.get('walk_in') === 'on' || canalDaOrigem(origem) === CANAL_WALK_IN
  return {
    nome: formData.get('nome') as string,
    telefone: campoOuNull(formData, 'telefone'),
    email: campoOuNull(formData, 'email'),
    origem,
    campanha: campoOuNull(formData, 'campanha'),
    modalidade_interesse: campoOuNull(formData, 'modalidade_interesse'),
    temperatura: campoOuNull(formData, 'temperatura') ?? 'Morna',
    walk_in: walkIn,
    walk_in_tipo: walkIn ? tipoDeWalkIn(campoOuNull(formData, 'walk_in_tipo')) : null,
    objetivo: campoOuNull(formData, 'objetivo'),
    interesse: campoOuNull(formData, 'interesse'),
    disponibilidade: campoOuNull(formData, 'disponibilidade'),
    responsavel_id: campoOuNull(formData, 'responsavel_id'),
    proximo_contacto: campoOuNull(formData, 'proximo_contacto'),
    proximo_contacto_hora: campoOuNull(formData, 'proximo_contacto_hora'),
    valor_potencial: numeroOuNull(formData, 'valor_potencial'),
    nota: campoOuNull(formData, 'nota'),
  }
}

export async function criarLead(formData: FormData) {
  const estudioSlug = formData.get('estudio_slug') as string
  const estudioId = Number(formData.get('estudio_id'))
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('leads')
    .insert({ ...camposComuns(formData), estudio_id: estudioId })
    .select('id')
    .single()

  if (error || !data) {
    redirect(
      `/painel/${estudioSlug}/leads/novo?error=${encodeURIComponent(error?.message ?? 'Não foi possível criar o lead.')}`
    )
  }

  revalidatePath(`/painel/${estudioSlug}/leads`)
  redirect(`/painel/${estudioSlug}/leads/${data.id}`)
}

// Variante rápida de criarLead — chamada diretamente (sem FormData, sem
// redirect) a partir do agendamento de uma Sessão experimental, quando
// a pessoa ainda não está nas leads: cria a lead sem sair do
// agendamento, para o nome já aparecer logo a seguir nas sugestões
// (ver CamposSessaoExperimental). Nome, telefone, origem, estado e
// objetivo (1 a 3) são todos obrigatórios aqui — é a única informação
// que fica desta pessoa até ao primeiro contacto.
export async function criarLeadRapida(input: {
  estudioSlug: string
  estudioId: number
  nome: string
  telefone: string
  origem: string
  // Só quando a origem é "Walk-in".
  walkInTipo?: string | null
  estado: EstadoLead
  objetivo: string
}): Promise<{ ok: true; lead: { id: string; nome: string; telefone: string | null } } | { error: string }> {
  const nome = input.nome.trim()
  if (!nome) return { error: 'O nome é obrigatório.' }

  // Um nº português pode entrar só com os 9 dígitos (fica com +351 à
  // frente); qualquer outro país tem de vir já com o indicativo (+34,
  // +44, ...), para nunca ficar ambíguo a quem vai enviar o SMS.
  const telefone = normalizarTelefoneSms(input.telefone)
  if (!telefone) {
    return {
      error:
        'Número de telemóvel inválido. Usa 9XXXXXXXX para um nº português, ou +indicativo e o número completo para outro país (ex.: +34...).',
    }
  }

  const origem = input.origem.trim()
  if (!origem) return { error: 'A origem é obrigatória.' }

  if (!input.estado) return { error: 'O estado é obrigatório.' }

  const objetivo = input.objetivo.trim()
  if (!objetivo) return { error: 'O objetivo é obrigatório.' }

  const supabase = await createClient()

  const { data, error } = await supabase
    .from('leads')
    .insert({
      estudio_id: input.estudioId,
      nome,
      telefone,
      origem,
      walk_in: canalDaOrigem(origem) === CANAL_WALK_IN,
      walk_in_tipo: canalDaOrigem(origem) === CANAL_WALK_IN ? tipoDeWalkIn(input.walkInTipo) : null,
      estado: input.estado,
      objetivo,
    })
    .select('id, nome, telefone')
    .single()

  if (error || !data) {
    return { error: error?.message ?? 'Não foi possível criar a lead.' }
  }

  revalidatePath(`/painel/${input.estudioSlug}/leads`)
  return { ok: true, lead: data }
}

export async function atualizarLead(formData: FormData) {
  const id = formData.get('id') as string
  const estudioSlug = formData.get('estudio_slug') as string
  const estado = formData.get('estado') as string
  const visitaData = campoOuNull(formData, 'visita_data')
  const visitaMarcadaAtual = campoOuNull(formData, 'visita_marcada_em_atual')
  const moverParaSlug = campoOuNull(formData, 'mover_para_estudio_slug')
  const hoje = hojeEmLisboa()
  const supabase = await createClient()

  // Permite enviar a lead para o outro estúdio no mesmo "Guardar" (ver
  // LeadForm) — ex.: contacto que chegou a Fátima mas é para Leiria.
  // Mesma lógica de moverLeadEstudio (só muda estudio_id, mantém estado
  // e histórico), só que integrada aqui para não precisar de uma ação
  // à parte.
  let slugDestino: string | null = null
  let estudioIdDestino: number | null = null
  if (moverParaSlug) {
    const { data: destino, error: erroDestino } = await supabase
      .from('estudios')
      .select('id, slug')
      .eq('slug', moverParaSlug)
      .eq('ativo', true)
      .maybeSingle()
    if (erroDestino || !destino) {
      redirect(`/painel/${estudioSlug}/leads/${id}?error=${encodeURIComponent('Estúdio de destino não encontrado.')}`)
    }
    slugDestino = destino.slug
    estudioIdDestino = destino.id
  }

  const { error } = await supabase
    .from('leads')
    .update({
      ...camposComuns(formData),
      estado,
      visita_data: visitaData,
      visita_hora: campoOuNull(formData, 'visita_hora'),
      // A data em que a visita foi marcada só se define uma vez — se já
      // existia, mantém-se; só muda quando a visita é marcada agora.
      visita_marcada_em: visitaData ? (visitaMarcadaAtual ?? hoje) : null,
      motivo_perda: estado === 'Perdida' ? campoOuNull(formData, 'motivo_perda') : null,
      fecho_em: estado === 'Perdida' ? hoje : null,
    })
    .eq('id', id)

  if (error) {
    redirect(`/painel/${estudioSlug}/leads/${id}?error=${encodeURIComponent(error.message)}`)
  }

  // A política da tabela (RLS) só deixa quem tem acesso ao estúdio de
  // DESTINO escrever lá — exatamente o que uma conta de um só estúdio
  // (ex.: a conta fixa de Fátima) nunca tem para o outro. Por isso só
  // esta mudança de estúdio usa o cliente admin (ignora RLS); tudo o
  // resto do formulário continua a passar pela sessão normal.
  if (estudioIdDestino) {
    // Só move uma lead que esta sessão consegue ver (a RLS decide).
    if (!(await podeVerLead(supabase, id))) {
      redirect(`/painel/${estudioSlug}/leads/${id}?error=${encodeURIComponent('Sem acesso a esta lead.')}`)
    }
    const admin = createAdminClient()
    const { error: erroMover } = await admin
      .from('leads')
      .update({ estudio_id: estudioIdDestino })
      .eq('id', id)
    if (erroMover) {
      redirect(`/painel/${estudioSlug}/leads/${id}?error=${encodeURIComponent(erroMover.message)}`)
    }
  }

  revalidatePath(`/painel/${estudioSlug}/leads`)
  revalidatePath(`/painel/${estudioSlug}/leads/${id}`)

  if (slugDestino) {
    revalidatePath(`/painel/${slugDestino}/leads`)
    revalidatePath(`/painel/${slugDestino}/leads/${id}`)
    redirect(`/painel/${slugDestino}/leads/${id}`)
  }

  redirect(`/painel/${estudioSlug}/leads/${id}`)
}

export type ResultadoAcaoRapida = { ok: true } | { error: string }

// Chamado a partir do alerta global de "contacto agendado pela lead"
// (ver components/AlertaContactosAgendados.tsx) quando o contacto é
// feito — limpa a hora pedida (e a data de "próximo contacto" que ia
// com ela) para o alerta desaparecer sozinho, sem ter de abrir a ficha.
export async function marcarContactoFeito(input: { estudioSlug: string; id: string }): Promise<ResultadoAcaoRapida> {
  const supabase = await createClient()

  const { error } = await supabase
    .from('leads')
    .update({ proximo_contacto: null, proximo_contacto_hora: null })
    .eq('id', input.id)

  if (error) return { error: error.message }

  revalidatePath(`/painel/${input.estudioSlug}/leads`)
  revalidatePath(`/painel/${input.estudioSlug}/leads/${input.id}`)
  return { ok: true }
}

// Usado pelo Kanban de arrastar-e-largar. Nunca aceita o estado "Ganha" —
// essa etapa exige sempre criar o cliente (converterEmCliente), por isso
// o quadro trata a coluna "Ganha" como só-leitura e esta ação rejeita-a
// na mesma por segurança caso chegue aqui por outra via.
export async function moverEstadoLeadRapido(input: {
  estudioSlug: string
  id: string
  estado: string
}): Promise<ResultadoAcaoRapida> {
  if (input.estado === 'Ganha') return { error: 'Usa "Converter em cliente" para fechar esta etapa.' }

  const hoje = hojeEmLisboa()
  const supabase = await createClient()

  const { error } = await supabase
    .from('leads')
    .update({
      estado: input.estado,
      fecho_em: input.estado === 'Perdida' ? hoje : null,
    })
    .eq('id', input.id)

  if (error) return { error: error.message }

  revalidatePath(`/painel/${input.estudioSlug}/leads`)
  return { ok: true }
}

// Botão na ficha da lead, para as exceções (ex.: não apareceu e a sessão
// ficou por desmarcar na Agenda): passa a lead para "Falhou a
// experimental" e desmarca na Agenda as sessões experimentais dela que
// ainda estavam marcadas até hoje (as futuras ficam, se houver). A
// automação de desmarcar na Agenda continua a fazer o mesmo sozinha.
export async function marcarExperimentalNaoRealizada(formData: FormData) {
  const estudioSlug = formData.get('estudio_slug') as string
  const leadId = formData.get('lead_id') as string
  const supabase = await createClient()
  const hoje = hojeEmLisboa()

  const { data: lead } = await supabase.from('leads').select('estado, cliente_id, visita_data').eq('id', leadId).maybeSingle()
  if (!lead) redirect(`/painel/${estudioSlug}/leads?error=${encodeURIComponent('Lead não encontrada.')}`)
  if (lead.cliente_id || lead.estado === 'Ganha') {
    redirect(`/painel/${estudioSlug}/leads/${leadId}?error=${encodeURIComponent('Esta lead já é cliente.')}`)
  }

  const { error } = await supabase
    .from('leads')
    .update({
      estado: 'Falhou a experimental',
      ...(lead.visita_data && lead.visita_data <= hoje ? { visita_data: null, visita_hora: null, visita_marcada_em: null } : {}),
    })
    .eq('id', leadId)
  if (error) redirect(`/painel/${estudioSlug}/leads/${leadId}?error=${encodeURIComponent(error.message)}`)

  await supabase
    .from('agenda_eventos')
    .update({ estado: 'Cancelado', motivo_cancelamento: 'Não compareceu à sessão experimental' })
    .eq('lead_id', leadId)
    .eq('tipo', 'Sessão experimental')
    .eq('estado', 'Agendado')
    .lte('data', hoje)

  revalidatePath(`/painel/${estudioSlug}/leads`)
  revalidatePath(`/painel/${estudioSlug}/agenda`)
  redirect(`/painel/${estudioSlug}/leads/${leadId}`)
}

// "Agendar experimental" junta duas coisas que até aqui existiam
// separadas: marca a visita na própria lead (como o resto do fluxo já
// fazia) e cria também o evento correspondente na Agenda interna, para
// não ter de repetir a marcação em dois sítios. Sem cliente_id — a
// lead só passa a cliente ao ser convertida.
export async function agendarExperimental(formData: FormData) {
  const estudioSlug = formData.get('estudio_slug') as string
  const estudioId = Number(formData.get('estudio_id'))
  const leadId = formData.get('lead_id') as string
  const nomeLead = formData.get('nome_lead') as string
  const telefoneLead = campoOuNull(formData, 'telefone_lead')
  const data = formData.get('data') as string
  const horaInicio = formData.get('hora_inicio') as string
  const hoje = hojeEmLisboa()

  const sessao = await getSessaoAtual()
  const supabase = await createClient()

  const { error: erroAgenda } = await supabase.from('agenda_eventos').insert({
    estudio_id: estudioId,
    tipo: 'Sessão experimental',
    visita_tipo: tipoDeVisita(campoOuNull(formData, 'visita_tipo')),
    titulo: nomeLead,
    lead_id: leadId,
    telefone: telefoneLead,
    data,
    hora_inicio: horaInicio,
    duracao_min: 40,
    criado_por: sessao.userId,
  })

  if (erroAgenda) {
    redirect(`/painel/${estudioSlug}/leads/${leadId}?error=${encodeURIComponent(erroAgenda.message)}`)
  }

  const { error: erroLead } = await supabase
    .from('leads')
    .update({
      visita_data: data,
      visita_hora: horaInicio,
      visita_marcada_em: hoje,
      estado: 'Experimental agendada',
    })
    .eq('id', leadId)

  if (erroLead) {
    redirect(`/painel/${estudioSlug}/leads/${leadId}?error=${encodeURIComponent(erroLead.message)}`)
  }

  // Sessão marcada = contacto com sucesso (fica no histórico da lead).
  const erroContacto = await registarContactoExperimental(supabase, leadId, sessao.userId)
  if (erroContacto) console.error('[leads] contacto da experimental não registado:', erroContacto)

  revalidatePath(`/painel/${estudioSlug}/leads`)
  revalidatePath(`/painel/${estudioSlug}/leads/${leadId}`)
  revalidatePath(`/painel/${estudioSlug}/agenda`)
  redirect(`/painel/${estudioSlug}/leads/${leadId}`)
}

const TEMPERATURAS_VALIDAS = new Set(['Fria', 'Morna', 'Quente'])

export type LinhaImportacaoCsv = {
  nome: string
  telefone: string | null
  email: string | null
  origem: string | null
  campanha: string | null
  modalidade_interesse: string | null
  objetivo: string | null
  interesse: string | null
  valor_potencial: number | null
  temperatura: string | null
}

export async function importarLeadsCsv(input: {
  estudioSlug: string
  estudioId: number
  leads: LinhaImportacaoCsv[]
}): Promise<{ ok: true; count: number } | { error: string }> {
  if (input.leads.length === 0) return { error: 'Não há leads para importar.' }

  const supabase = await createClient()
  const linhas = input.leads.map((l) => ({
    estudio_id: input.estudioId,
    nome: l.nome,
    telefone: l.telefone,
    email: l.email,
    origem: l.origem,
    campanha: l.campanha,
    modalidade_interesse: l.modalidade_interesse,
    objetivo: l.objetivo,
    interesse: l.interesse,
    valor_potencial: l.valor_potencial,
    // Temperatura inválida/ausente fica de fora para a base usar o
    // valor por omissão ("Morna"), em vez de falhar a linha toda.
    temperatura: l.temperatura && TEMPERATURAS_VALIDAS.has(l.temperatura) ? l.temperatura : undefined,
  }))

  const { error, count } = await supabase.from('leads').insert(linhas, { count: 'exact' })
  if (error) return { error: error.message }

  revalidatePath(`/painel/${input.estudioSlug}/leads`)
  return { ok: true, count: count ?? linhas.length }
}

export async function adicionarContacto(formData: FormData) {
  const estudioSlug = formData.get('estudio_slug') as string
  const leadId = formData.get('lead_id') as string
  const supabase = await createClient()
  const { data: userData } = await supabase.auth.getUser()

  const { error } = await supabase.from('lead_contactos').insert({
    lead_id: leadId,
    data: (formData.get('data') as string) || hojeEmLisboa(),
    tipo: formData.get('tipo') as string,
    resultado: formData.get('resultado') as string,
    sucesso: formData.get('sucesso') === 'on',
    nota: campoOuNull(formData, 'nota'),
    feito_por: userData.user?.id ?? null,
    // Quem fez o contacto (a pessoa, não a conta do estúdio).
    quem_fez: await lerQuemFez(formData),
  })

  if (error) {
    redirect(`/painel/${estudioSlug}/leads/${leadId}?error=${encodeURIComponent(error.message)}`)
  }

  revalidatePath(`/painel/${estudioSlug}/leads/${leadId}`)
  redirect(`/painel/${estudioSlug}/leads/${leadId}`)
}

// Corrige a atribuição de estúdio de uma lead (ex.: leads da Meta Ads,
// que por agora caem sempre em "fatima" por omissão — ver
// META_LEADS_ESTUDIO_PADRAO — mas podem ser de Leiria). Só muda
// estudio_id: o estado no funil, o histórico e os contactos já
// registados mantêm-se tal como estavam, só vistos a partir do outro
// estúdio a partir de agora.
// A sessão vê esta lead? (com a chave normal: a RLS só mostra as leads
// dos estúdios a que a conta tem acesso). Antes de usar a chave de
// administrador para a mudar de estúdio.
async function podeVerLead(supabase: Awaited<ReturnType<typeof createClient>>, id: string): Promise<boolean> {
  if (!id) return false
  const { data } = await supabase.from('leads').select('id').eq('id', id).maybeSingle()
  return !!data
}

export async function moverLeadEstudio(formData: FormData) {
  const estudioSlugAtual = formData.get('estudio_slug_atual') as string
  const estudioSlugDestino = formData.get('estudio_slug_destino') as string
  const leadId = formData.get('lead_id') as string
  const supabase = await createClient()

  const { data: destino, error: erroDestino } = await supabase
    .from('estudios')
    .select('id')
    .eq('slug', estudioSlugDestino)
    .eq('ativo', true)
    .maybeSingle()

  if (erroDestino || !destino) {
    redirect(
      `/painel/${estudioSlugAtual}/leads/${leadId}?error=${encodeURIComponent('Estúdio de destino não encontrado.')}`
    )
  }

  if (!(await podeVerLead(supabase, leadId))) {
    redirect(`/painel/${estudioSlugAtual}/leads/${leadId}?error=${encodeURIComponent('Sem acesso a esta lead.')}`)
  }

  // RLS só deixa escrever numa lead cujo estúdio (velho ou novo) a
  // sessão tenha — uma conta de um só estúdio nunca tem o outro, por
  // isso esta mudança em concreto usa o cliente admin (ignora RLS).
  const admin = createAdminClient()
  const { error } = await admin
    .from('leads')
    .update({ estudio_id: destino.id })
    .eq('id', leadId)

  if (error) {
    redirect(`/painel/${estudioSlugAtual}/leads/${leadId}?error=${encodeURIComponent(error.message)}`)
  }

  revalidatePath(`/painel/${estudioSlugAtual}/leads`)
  revalidatePath(`/painel/${estudioSlugDestino}/leads`)
  redirect(`/painel/${estudioSlugDestino}/leads/${leadId}`)
}

export async function apagarLead(formData: FormData) {
  const estudioSlug = formData.get('estudio_slug') as string
  const id = formData.get('id') as string
  const supabase = await createClient()

  const { error } = await supabase.from('leads').delete().eq('id', id)

  if (error) {
    redirect(`/painel/${estudioSlug}/leads/${id}?error=${encodeURIComponent(error.message)}`)
  }

  revalidatePath(`/painel/${estudioSlug}/leads`)
  redirect(`/painel/${estudioSlug}/leads`)
}

export async function converterEmCliente(formData: FormData) {
  const estudioSlug = formData.get('estudio_slug') as string
  const estudioId = Number(formData.get('estudio_id'))
  const leadId = formData.get('lead_id') as string
  const nome = formData.get('nome') as string
  const telefone = campoOuNull(formData, 'telefone')
  const email = campoOuNull(formData, 'email')
  const objetivo = campoOuNull(formData, 'objetivo')
  const hoje = hojeEmLisboa()
  const supabase = await createClient()

  const { data: cliente, error: erroCliente } = await supabase
    .from('clientes')
    .insert({ estudio_id: estudioId, nome, telefone, email, objetivo })
    .select('id')
    .single()

  if (erroCliente || !cliente) {
    redirect(
      `/painel/${estudioSlug}/leads/${leadId}?error=${encodeURIComponent(erroCliente?.message ?? 'Não foi possível criar o cliente.')}`
    )
  }

  const { error: erroLead } = await supabase
    .from('leads')
    .update({ estado: 'Ganha', cliente_id: cliente.id, fecho_em: hoje })
    .eq('id', leadId)

  if (erroLead) {
    redirect(`/painel/${estudioSlug}/leads/${leadId}?error=${encodeURIComponent(erroLead.message)}`)
  }

  revalidatePath(`/painel/${estudioSlug}/leads`)
  revalidatePath(`/painel/${estudioSlug}/leads/${leadId}`)
  redirect(`/painel/${estudioSlug}/treinos/${cliente.id}`)
}

// Associar a lead a uma ficha de cliente que JÁ EXISTE, em vez de criar
// outra (ex.: a pessoa foi inscrita primeiro como cliente e só depois se
// registou a lead — converter criava uma segunda ficha, com outro nº de
// sócio). Serve também para trocar a ficha de uma lead já ganha, quando
// ficou ligada à ficha errada. Não apaga nem junta fichas: só muda a
// ligação; a ficha que fica a mais elimina-se na página dela.
export async function associarLeadACliente(formData: FormData) {
  const estudioSlug = formData.get('estudio_slug') as string
  const leadId = formData.get('lead_id') as string
  const clienteId = campoOuNull(formData, 'cliente_id')
  const pagina = `/painel/${estudioSlug}/leads/${leadId}`
  if (!clienteId) {
    redirect(`${pagina}?error=${encodeURIComponent('Escolhe na lista a ficha de cliente a associar.')}`)
  }
  const supabase = await createClient()

  const [{ data: lead }, { data: cliente }] = await Promise.all([
    supabase.from('leads').select('id, estudio_id, cliente_id, fecho_em').eq('id', leadId).maybeSingle(),
    supabase.from('clientes').select('id, estudio_id').eq('id', clienteId).maybeSingle(),
  ])
  if (!lead || !cliente) {
    redirect(`${pagina}?error=${encodeURIComponent('Não encontrámos a lead ou a ficha de cliente.')}`)
  }
  if (cliente.estudio_id !== lead.estudio_id) {
    redirect(`${pagina}?error=${encodeURIComponent('Essa ficha é de outro estúdio.')}`)
  }
  if (lead.cliente_id === cliente.id) {
    redirect(pagina)
  }

  const { error } = await supabase
    .from('leads')
    // A data de fecho só se preenche se ainda não havia: trocar de ficha
    // não muda o dia em que a venda se fez.
    .update({ estado: 'Ganha', cliente_id: cliente.id, fecho_em: lead.fecho_em ?? hojeEmLisboa() })
    .eq('id', leadId)
  if (error) {
    redirect(`${pagina}?error=${encodeURIComponent(error.message)}`)
  }

  revalidatePath(`/painel/${estudioSlug}/leads`)
  revalidatePath(pagina)
  // Se a lead estava ligada a outra ficha, a página avisa qual era — pode
  // ser um duplicado para eliminar.
  redirect(lead.cliente_id ? `${pagina}?fichaAnterior=${lead.cliente_id}` : pagina)
}

// ── Janela de edição (sem sair da lista) ─────────────────────────────

// Guarda uma lead (nova ou existente) a partir da janela que abre por
// cima da lista — a mesma lógica de criarLead/atualizarLead, mas sem
// mudar de página (ver lib/acoes/semSair.ts).
export async function guardarLeadNaJanela(formData: FormData): Promise<ResultadoSemSair> {
  return semSair(formData.get('id') ? atualizarLead : criarLead, formData)
}

export type DadosJanelaLead = {
  estudioId: number
  pts: Pick<Perfil, 'id' | 'nome'>[]
  lead: Lead | null
  outrosEstudios: { slug: string; nome: string }[]
}

// O que o formulário de uma lead precisa (leadId null = lead nova).
export async function dadosDaJanelaLead(estudioSlug: string, leadId: string | null): Promise<DadosJanelaLead | { erro: string }> {
  const supabase = await createClient()
  const [estudio, todosEstudios, { data: lead, error }] = await Promise.all([
    getEstudioPorSlug(supabase, estudioSlug),
    getEstudios(supabase),
    leadId ? supabase.from('leads').select('*').eq('id', leadId).maybeSingle() : Promise.resolve({ data: null, error: null }),
  ])
  if (!estudio) return { erro: 'Estúdio não encontrado.' }
  if (error) return { erro: error.message }
  if (leadId && (!lead || lead.estudio_id !== estudio.id)) return { erro: 'Lead não encontrada.' }
  const pts = await getEquipaDoEstudio(supabase, estudio.id, (lead as Lead | null)?.responsavel_id ?? undefined)
  return {
    estudioId: estudio.id,
    pts,
    lead: (lead as Lead | null) ?? null,
    outrosEstudios: todosEstudios.filter((e) => e.slug !== estudioSlug).map((e) => ({ slug: e.slug, nome: e.nome })),
  }
}
