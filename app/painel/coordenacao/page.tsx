import Link from '@/components/LinkRapido'
import { ArrowLeft, CalendarCheck2, KeyRound } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getEstudios } from '@/lib/data/estudios'
import { desbloquearCoordenacao } from './actions'
import { areaBloqueada } from '@/lib/data/gate'
import CabecalhoDoDia from '@/components/CabecalhoDoDia'
import { getSessaoAtual } from '@/lib/data/sessao'
import { ehContaPartilhada } from '@/lib/data/acessos'
import PortaSenha from '@/components/PortaSenha'
import StatCard from '@/components/StatCard'
import { hojeEmLisboa } from '@/lib/data/hoje'

export default async function CoordenacaoPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; erroSenha?: string }>
}) {
  const sp = await searchParams
  const { error, erroSenha } = sp

  const supabase = await createClient()

  if (await areaBloqueada(supabase, 'coordenacao')) {
    return (
      <PortaSenha
        titulo="Coordenação"
        destino="/painel/coordenacao"
        action={desbloquearCoordenacao}
        erro={erroSenha}
      />
    )
  }

  const estudios = await getEstudios(supabase)
  const idsEstudios = estudios.map((e) => e.id)
  const hoje = hojeEmLisboa()

  const [{ data: checklistData, error: erroChecklist }, { data: leadsHojeData, error: erroLeadsHoje }] =
    await Promise.all([
      supabase.from('checklist_registos').select('concluidos, total').in('estudio_id', idsEstudios).eq('data', hoje),
      supabase.from('leads').select('id').in('estudio_id', idsEstudios).eq('visita_data', hoje),
    ])
  for (const erro of [erroChecklist, erroLeadsHoje]) {
    if (erro) throw new Error(erro.message)
  }

  const concluidos = (checklistData ?? []).reduce((soma, c) => soma + c.concluidos, 0)
  const total = (checklistData ?? []).reduce((soma, c) => soma + c.total, 0)
  const sessoesHoje = (leadsHojeData ?? []).length
  const sessao = await getSessaoAtual()
  const primeiroNome = ehContaPartilhada(sessao.email) ? null : sessao.perfil?.nome?.trim().split(/\s+/)[0]

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <Link
        href="/painel"
        className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Trocar de conta
      </Link>

      <div className="mt-3">
        <CabecalhoDoDia
          hoje={hoje}
          nome={primeiroNome}
          contexto={
            <span className="inline-flex items-center gap-1.5">
              <span className="live-dot" aria-hidden />
              Coordenação · {estudios.map((e) => e.nome).join(' e ')}
            </span>
          }
        />
      </div>

      {error && (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}

      <div className="rc-cascata mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
        <StatCard
          icone={KeyRound}
          destaque
          label="Checklist hoje"
          valor={total > 0 ? `${concluidos}/${total}` : '—'}
          href="/painel/coordenacao/checklist"
        />
        <StatCard
          icone={CalendarCheck2}
          label="Sessões experimentais hoje"
          valor={sessoesHoje}
          href="/painel/coordenacao/sessoes-experimentais"
        />
      </div>
    </div>
  )
}
