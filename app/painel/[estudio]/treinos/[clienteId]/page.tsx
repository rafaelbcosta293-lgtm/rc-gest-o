import AtalhosDoCliente from '@/components/AtalhosDoCliente'
import Link from '@/components/LinkRapido'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug } from '@/lib/data/estudios'
import { getSessaoAtual, papeisDaSessao } from '@/lib/data/sessao'
import { ALERTAS, CORREU, PALETA, estiloDaNota, tipoDaNota } from '@/lib/data/constantes'
import { iniciarTreino, apagarSessao } from './treino/actions'
import SubmitButton from '@/components/SubmitButton'
import { INICIO_CONTROLO } from '@/lib/data/controloInstrutores'
import ApagarSessaoForm from './ApagarSessaoForm'
import { ArrowLeft, Smartphone } from 'lucide-react'

function fmt(iso: string | null) {
  if (!iso) return '—'
  const [a, m, d] = iso.split('-')
  return `${d}/${m}/${a}`
}

type SessaoComExtras = {
  id: string
  data: string
  foco: string | null
  correu: string | null
  nota_proxima: string
  tipo_nota: string | null
  pt: { nome: string } | null
  agenda_evento_id: string | null
  tipo_treino: string | null
  na_app: boolean
  sessao_exercicios: { count: number }[]
}

export default async function FichaClientePage({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string; clienteId: string }>
  searchParams: Promise<{ error?: string }>
}) {
  const { estudio: slug, clienteId } = await params
  const { error } = await searchParams

  const supabase = await createClient()

  // As três consultas não dependem umas das outras (a de sessões só
  // precisa do clienteId do URL), por isso correm em paralelo em vez
  // de à vez — a página fica pronta no tempo da mais lenta, não na
  // soma de todas.
  const [estudio, { data: cliente }, { data: sessoesData }, sessaoAtual] = await Promise.all([
    getEstudioPorSlug(supabase, slug),
    supabase.from('clientes').select('*').eq('id', clienteId).maybeSingle(),
    supabase
      .from('sessoes')
      .select('id, data, foco, tipo_treino, correu, nota_proxima, tipo_nota, agenda_evento_id, na_app, pt:perfis!pt_id(nome), sessao_exercicios(count)')
      .eq('cliente_id', clienteId)
      .order('data', { ascending: false }),
    getSessaoAtual(),
  ])
  const { ehGestao } = papeisDaSessao(sessaoAtual)

  if (!estudio || !cliente || cliente.estudio_id !== estudio.id) {
    notFound()
  }

  const lista = (sessoesData ?? []) as unknown as SessaoComExtras[]
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(new Date())
  // A nota para o próximo PT vem do último treino FEITO (registado) —
  // um treino só planeado ainda não deixou nota nenhuma.
  const ultima = lista.find((s) => s.correu)
  // Um plano que o cliente segue na app, sem treino da Agenda, não é um
  // treino "por registar": é o plano individual dele.
  const soDaApp = (s: SessaoComExtras) => s.na_app && !s.agenda_evento_id
  const porRegistar = lista.filter((s) => !s.correu && s.data <= hoje && !soDaApp(s)).length
  const a = ALERTAS[cliente.alerta as keyof typeof ALERTAS] ?? ALERTAS.Nenhum
  const temAlertaNaFicha = !!cliente.alerta && cliente.alerta !== 'Nenhum'

  return (
    <>
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8">
      <Link
        href={`/painel/${slug}/treinos`}
        className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Treinos
      </Link>
      <AtalhosDoCliente slug={slug} clienteId={clienteId} atual="treinos" />
      {error && (
        <p role="alert" className="mt-3 aviso aviso-erro">{decodeURIComponent(error)}</p>
      )}

      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.022em] sm:text-[28px] text-foreground">
            {cliente.nome}
          </h1>
          {cliente.objetivo && (
            <p className="mt-1 text-sm text-muted">
              {cliente.objetivo}
            </p>
          )}
        </div>
        <div className="flex gap-2">
          {/* Um toque abre logo o plano: fica ligado ao próximo treino
              marcado do cliente (troca-se dentro do plano, se for outro). */}
          <form action={iniciarTreino}>
            <input type="hidden" name="estudio_slug" value={slug} />
            <input type="hidden" name="estudio_id" value={estudio.id} />
            <input type="hidden" name="cliente_id" value={clienteId} />
            <SubmitButton
              pendingText="A abrir…"
              className="botao botao-principal"
            >
              Planear treino
            </SubmitButton>
          </form>
        </div>
      </div>

      <section className="mt-6 overflow-hidden rounded-xl border-2 border-border-subtle">
        {/* O alerta da ficha do cliente (lesão, limitação…) só aparece
            quando existe. Sem alerta na ficha, o título passa a ser o
            tipo da nota do último treino, com a cor da sua gravidade —
            antes dizia sempre "Sem alertas", a verde, mesmo com uma nota
            de lesão escrita por baixo. */}
        {temAlertaNaFicha && (
          <div className="px-4 py-2.5 text-sm" style={{ background: a.bg, color: a.tx }}>
            <strong>{a.label}</strong>
            {cliente.alerta_detalhe && <span> — {cliente.alerta_detalhe}</span>}
          </div>
        )}
        {ultima?.nota_proxima ? (
          <div className={`px-4 py-2.5 text-sm ${estiloDaNota(ultima.tipo_nota).caixa}`}>
            <strong>Nota do último treino: {tipoDaNota(ultima.tipo_nota)}</strong>
          </div>
        ) : (
          !temAlertaNaFicha && (
            <div className={`px-4 py-2.5 text-sm ${estiloDaNota(null).caixa}`}>
              <strong>Sem alertas</strong>
            </div>
          )
        )}
        {cliente.evento && (
          <div className="bg-nogueira-fundo px-4 py-2 text-xs text-nogueira">
            🏁 {cliente.evento}
            {cliente.evento_data && <> — {fmt(cliente.evento_data)}</>}
          </div>
        )}
        <div className="bg-surface p-4">
          {ultima?.nota_proxima ? (
            <>
              <div className="text-[11px] uppercase tracking-wide text-muted">
                {fmt(ultima.data)} · {ultima.pt?.nome ?? '—'}
              </div>
              <p className="mt-2 text-base font-medium text-foreground">
                {ultima.nota_proxima}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted">Ainda sem nota para o próximo PT.</p>
          )}
        </div>
      </section>

      <h2 className="mt-8 text-xs font-semibold uppercase tracking-wider text-muted">
        Histórico de treinos
        {porRegistar > 0 && (
          <span className="etiqueta etiqueta-atencao ml-2 normal-case tracking-normal">
            {porRegistar === 1 ? '1 treino por registar' : `${porRegistar} treinos por registar`}
          </span>
        )}
      </h2>

      {lista.length === 0 && (
        <div className="vazio mt-3">
          Ainda não há treinos registados para {cliente.nome}.
        </div>
      )}

      <div className="mt-3 flex flex-col gap-2">
        {lista.map((s) => {
          const cc = s.correu
            ? (CORREU[s.correu as keyof typeof CORREU] ?? PALETA.neutro)
            : PALETA.neutro
          const numExercicios = s.sessao_exercicios?.[0]?.count ?? 0
          return (
            <div
              key={s.id}
              className="flex items-stretch gap-2 rounded-2xl border border-border-subtle bg-surface shadow-card transition-colors hover:border-black/30"
            >
              <Link
                href={`/painel/${slug}/treinos/${clienteId}/treino/${s.id}`}
                className="flex flex-1 gap-4 p-4"
              >
                <div className="min-w-[70px] pt-0.5 text-xs text-muted">
                  {fmt(s.data)}
                </div>
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-sm text-foreground">
                      {[s.tipo_treino, s.foco].filter(Boolean).join(' · ') || 'Treino'}
                    </strong>
                    {s.correu ? (
                      <span
                        className="rounded-full px-2 py-0.5 text-xs font-medium"
                        style={{ background: cc.bg, color: cc.tx }}
                      >
                        {s.correu}
                      </span>
                    ) : soDaApp(s) ? null : s.data > hoje ? (
                      <span className="etiqueta etiqueta-info border-dashed border-info-borda bg-transparent">
                        Planeado
                      </span>
                    ) : (
                      <span className="etiqueta etiqueta-atencao">
                        Por registar — como correu?
                      </span>
                    )}
                    {s.na_app && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-foreground px-2 py-0.5 text-xs font-semibold text-background">
                        <Smartphone className="h-3 w-3" /> Na app do cliente
                      </span>
                    )}
                    <span className="text-xs text-muted">{s.pt?.nome ?? '—'}</span>
                    {!s.agenda_evento_id && !s.na_app && s.data >= INICIO_CONTROLO && (
                      <span className="etiqueta etiqueta-atencao border-atencao-borda bg-transparent">
                        Sem treino da Agenda associado
                      </span>
                    )}
                  </div>
                  {s.nota_proxima && (
                    <p className={`mt-1.5 rounded-md px-2.5 py-1.5 text-sm ${estiloDaNota(s.tipo_nota).caixa}`}>
                      <strong>{tipoDaNota(s.tipo_nota)}:</strong> {s.nota_proxima}
                    </p>
                  )}
                  {numExercicios > 0 && (
                    <p className="mt-1 text-xs text-muted">
                      {numExercicios} exercícios
                    </p>
                  )}
                </div>
              </Link>
              {ehGestao && (
                <div className="flex items-center pr-3">
                  <ApagarSessaoForm
                    action={apagarSessao}
                    sessaoId={s.id}
                    estudioSlug={slug}
                    clienteId={clienteId}
                  />
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
    </>
  )
}
