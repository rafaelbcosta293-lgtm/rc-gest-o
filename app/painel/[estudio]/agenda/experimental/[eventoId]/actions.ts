'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getSessaoAtual } from '@/lib/data/sessao'
import { BLOCOS, type BlocoTipo } from '@/lib/data/constantes'

// Plano de treino de uma Sessão experimental. Fica guardado só no evento
// da Agenda (tabela planos_experimentais) e não aparece em mais lado
// nenhum: não conta como treino, não vai para a app do cliente nem para
// as fichas. Apagar o evento apaga o plano.

export type LinhaExperimental = {
  bloco: BlocoTipo
  exercicio_id: string | null
  exercicio_nome: string
  series: string
  reps: string
  carga: string
  nota: string
}

const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

function limpar(linhas: unknown): LinhaExperimental[] {
  if (!Array.isArray(linhas)) return []
  return linhas
    .slice(0, 60)
    .map((l) => {
      const o = (l ?? {}) as Record<string, unknown>
      return {
        bloco: (BLOCOS as readonly string[]).includes(o.bloco as string) ? (o.bloco as BlocoTipo) : 'Principal',
        exercicio_id: typeof o.exercicio_id === 'string' && o.exercicio_id ? o.exercicio_id : null,
        exercicio_nome: texto(o.exercicio_nome, 120),
        series: texto(o.series, 20),
        reps: texto(o.reps, 20),
        carga: texto(o.carga, 30),
        nota: texto(o.nota, 200),
      }
    })
    .filter((l) => l.exercicio_nome)
}

async function eventoExperimental(eventoId: string, estudioSlug: string) {
  const sessao = await getSessaoAtual()
  if (!sessao.userId) return { ok: false as const, erro: 'A sessão terminou. Entre de novo.' }
  const supabase = await createClient()
  // As regras da base só deixam ler eventos dos estúdios a que a pessoa
  // tem acesso: um evento de outro estúdio vem vazio.
  const { data: evento } = await supabase
    .from('agenda_eventos')
    .select('id, estudio_id, tipo, estudios!inner(slug)')
    .eq('id', eventoId)
    .eq('estudios.slug', estudioSlug)
    .maybeSingle()
  if (!evento || evento.tipo !== 'Sessão experimental') return { ok: false as const, erro: 'Sessão experimental não encontrada.' }
  return { ok: true as const, supabase, evento }
}

export async function guardarPlanoExperimental(input: {
  estudioSlug: string
  eventoId: string
  ptId: string | null
  nota: string
  linhas: unknown
}): Promise<{ ok: true } | { erro: string }> {
  const r = await eventoExperimental(input.eventoId, input.estudioSlug)
  if (!r.ok) return { erro: r.erro }
  const { supabase, evento } = r
  const { error } = await supabase.from('planos_experimentais').upsert({
    agenda_evento_id: evento.id,
    estudio_id: evento.estudio_id,
    pt_id: input.ptId || null,
    nota: texto(input.nota, 1000),
    exercicios: limpar(input.linhas),
    atualizado_em: new Date().toISOString(),
  })
  if (error) return { erro: 'Não foi possível guardar o plano. Tente de novo.' }
  revalidatePath(`/painel/${input.estudioSlug}/agenda/experimental/${evento.id}`)
  return { ok: true }
}

export async function apagarPlanoExperimental(input: {
  estudioSlug: string
  eventoId: string
}): Promise<{ ok: true } | { erro: string }> {
  const r = await eventoExperimental(input.eventoId, input.estudioSlug)
  if (!r.ok) return { erro: r.erro }
  const { error } = await r.supabase.from('planos_experimentais').delete().eq('agenda_evento_id', r.evento.id)
  if (error) return { erro: 'Não foi possível apagar o plano. Tente de novo.' }
  revalidatePath(`/painel/${input.estudioSlug}/agenda/experimental/${r.evento.id}`)
  return { ok: true }
}
