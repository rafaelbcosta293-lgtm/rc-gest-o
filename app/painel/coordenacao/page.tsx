import { Suspense, cache } from 'react'
import Link from '@/components/LinkRapido'
import { AlertCircle, ArrowLeft, CalendarCheck2, ChevronRight, KeyRound, ListTodo, PhoneCall } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getEstudios } from '@/lib/data/estudios'
import { desbloquearCoordenacao } from './actions'
import { areaBloqueada } from '@/lib/data/gate'
import CabecalhoDoDia from '@/components/CabecalhoDoDia'
import { getSessaoAtual } from '@/lib/data/sessao'
import { ehContaPartilhada } from '@/lib/data/acessos'
import PortaSenha from '@/components/PortaSenha'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { contarTarefasUrgentes } from '@/lib/data/tarefas'
import { contarProdutosATerminar } from '@/lib/data/inventario'
import { carregarLeadsDoDia } from '@/lib/data/leadsDoDia'
import { corEstudio, ESTADOS_LEAD } from '@/lib/data/constantes'

// As leads a contactar hoje pedem várias consultas: ficam num Suspense
// (o resto do Resumo sai logo) e em cache() para o número de cima e a
// linha do "Para hoje" usarem a mesma conta, sem repetir as consultas.
const leadsPorContactar = cache(async (hoje: string) => {
  const supabase = await createClient()
  const estudios = await getEstudios(supabase)
  const { porFazer } = await carregarLeadsDoDia(supabase, estudios, hoje)
  return porFazer.length
})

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

  const [{ data: checklistData, error: erroChecklist }, { data: sessoesData, error: erroSessoes }, tarefasUrgentes, produtosATerminar, sessao] =
    await Promise.all([
      supabase.from('checklist_registos').select('estudio_id, concluidos, total').in('estudio_id', idsEstudios).eq('data', hoje),
      supabase
        .from('leads')
        .select('id, nome, visita_hora, estado, estudio_id')
        .in('estudio_id', idsEstudios)
        .eq('visita_data', hoje)
        .order('visita_hora', { ascending: true, nullsFirst: false }),
      contarTarefasUrgentes(supabase, hoje),
      contarProdutosATerminar(supabase),
      getSessaoAtual(),
    ])
  for (const erro of [erroChecklist, erroSessoes]) {
    if (erro) throw new Error(erro.message)
  }

  const checklist = checklistData ?? []
  const concluidos = checklist.reduce((soma, c) => soma + c.concluidos, 0)
  const total = checklist.reduce((soma, c) => soma + c.total, 0)
  const sessoes = sessoesData ?? []
  const estudioDe = new Map(estudios.map((e) => [e.id, e]))
  const primeiroNome = ehContaPartilhada(sessao.email) ? null : sessao.perfil?.nome?.trim().split(/\s+/)[0]

  // Checklist de cada estúdio que ainda não está completa hoje.
  const checklistPorFazer = estudios
    .map((e) => {
      const regs = checklist.filter((c) => c.estudio_id === e.id)
      const feitos = regs.reduce((s, c) => s + c.concluidos, 0)
      const de = regs.reduce((s, c) => s + c.total, 0)
      return { estudio: e, feitos, de }
    })
    .filter((c) => c.de === 0 || c.feitos < c.de)

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <Link href="/painel" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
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
        <p role="alert" className="aviso aviso-erro mt-4">
          <AlertCircle aria-hidden />
          {error}
        </p>
      )}

      {/* Os números do dia, numa linha (como nas maquetes). */}
      <div className="rc-cascata mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Link href="/painel/coordenacao/checklist" className="cartao-numero tom-ouro">
          <span className="cartao-numero-icone">
            <KeyRound aria-hidden />
          </span>
          <span className="cartao-numero-texto">
            <span className="cartao-numero-rotulo">Checklist hoje</span>
            <span className="cartao-numero-valor">{total > 0 ? `${concluidos}/${total}` : '—'}</span>
          </span>
        </Link>
        <Link href="/painel/coordenacao/sessoes-experimentais" className="cartao-numero tom-info">
          <span className="cartao-numero-icone">
            <CalendarCheck2 aria-hidden />
          </span>
          <span className="cartao-numero-texto">
            <span className="cartao-numero-rotulo">Sessões experimentais</span>
            <span className="cartao-numero-valor">{sessoes.length}</span>
          </span>
        </Link>
        <Suspense fallback={<div className="esqueleto h-16 rounded-2xl" />}>
          <NumeroLeads hoje={hoje} />
        </Suspense>
        <Link href="/painel/coordenacao/tarefas" className={`cartao-numero ${tarefasUrgentes > 0 ? 'tom-erro' : 'tom-sucesso'}`}>
          <span className="cartao-numero-icone">
            <ListTodo aria-hidden />
          </span>
          <span className="cartao-numero-texto">
            <span className="cartao-numero-rotulo">Tarefas urgentes</span>
            <span className="cartao-numero-valor">{tarefasUrgentes}</span>
          </span>
        </Link>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* O que pede ação hoje: só as linhas com alguma coisa. */}
        <section className="cartao lg:col-span-5">
          <h2 className="rotulo-seccao">Para hoje</h2>
          <ul className="rc-cascata mt-2 divide-y divide-border-subtle">
            {tarefasUrgentes > 0 && (
              <ItemParaHoje href="/painel/coordenacao/tarefas" total={tarefasUrgentes} urgente rotulo="Tarefas em atraso ou para hoje" />
            )}
            <Suspense fallback={null}>
              <ItemLeads hoje={hoje} />
            </Suspense>
            {checklistPorFazer.map((c) => (
              <ItemParaHoje
                key={c.estudio.id}
                href="/painel/coordenacao/checklist"
                total={c.de === 0 ? '—' : c.de - c.feitos}
                rotulo={`Checklist por completar · ${c.estudio.nome}`}
              />
            ))}
            {produtosATerminar > 0 && (
              <ItemParaHoje href="/painel/coordenacao/inventario" total={produtosATerminar} rotulo="Produtos a terminar" />
            )}
          </ul>
          {tarefasUrgentes === 0 && checklistPorFazer.length === 0 && produtosATerminar === 0 && (
            <Suspense fallback={null}>
              <NadaPendente hoje={hoje} />
            </Suspense>
          )}
        </section>

        {/* As sessões experimentais de hoje, por hora. */}
        <section className="cartao lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="rotulo-seccao">Sessões experimentais · hoje</h2>
            <Link href="/painel/coordenacao/sessoes-experimentais" className="inline-flex items-center gap-0.5 text-xs font-semibold text-accent">
              Ver dias <ChevronRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>
          {sessoes.length === 0 ? (
            <p className="vazio">
              <CalendarCheck2 aria-hidden />
              Sem sessões hoje.
            </p>
          ) : (
            <ul className="rc-cascata mt-2 divide-y divide-border-subtle">
              {sessoes.map((l) => {
                const estudio = estudioDe.get(l.estudio_id)
                const cor = ESTADOS_LEAD[l.estado as keyof typeof ESTADOS_LEAD]
                return (
                  <li key={l.id}>
                    <Link
                      href={estudio ? `/painel/${estudio.slug}/leads/${l.id}` : '/painel/coordenacao/sessoes-experimentais'}
                      className="linha-lista -mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5"
                    >
                      <span className="w-11 shrink-0 text-sm font-semibold tabular-nums text-foreground">{l.visita_hora ? l.visita_hora.slice(0, 5) : '—'}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-foreground">{l.nome}</span>
                        {estudio && (
                          <span className="flex items-center gap-1 text-xs text-muted">
                            <span className="h-1.5 w-1.5 rounded-full" style={{ background: corEstudio(estudio.slug).cor }} aria-hidden />
                            {estudio.nome}
                          </span>
                        )}
                      </span>
                      {cor && (
                        <span className="pilula" style={{ background: cor.bg, color: cor.tx }}>
                          {l.estado}
                        </span>
                      )}
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

async function NumeroLeads({ hoje }: { hoje: string }) {
  const n = await leadsPorContactar(hoje)
  return (
    <Link href="/painel/coordenacao/leads-do-dia" className={`cartao-numero ${n > 0 ? 'tom-atencao' : 'tom-sucesso'}`}>
      <span className="cartao-numero-icone">
        <PhoneCall aria-hidden />
      </span>
      <span className="cartao-numero-texto">
        <span className="cartao-numero-rotulo">Leads a contactar</span>
        <span className="cartao-numero-valor">{n}</span>
      </span>
    </Link>
  )
}

async function ItemLeads({ hoje }: { hoje: string }) {
  const n = await leadsPorContactar(hoje)
  if (n === 0) return null
  return <ItemParaHoje href="/painel/coordenacao/leads-do-dia" total={n} rotulo="Leads a contactar" />
}

async function NadaPendente({ hoje }: { hoje: string }) {
  const n = await leadsPorContactar(hoje)
  if (n > 0) return null
  return <p className="vazio">Nada pendente.</p>
}

function ItemParaHoje({ href, total, rotulo, urgente = false }: { href: string; total: number | string; rotulo: string; urgente?: boolean }) {
  return (
    <li>
      <Link href={href} className="linha-lista -mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5">
        <span
          className={`grid h-7 min-w-7 shrink-0 place-items-center rounded-full px-1.5 text-xs font-bold tabular-nums ${
            urgente ? 'bg-red-600 text-white' : 'border border-border-strong text-foreground'
          }`}
        >
          {total}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm text-foreground">{rotulo}</span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
      </Link>
    </li>
  )
}
