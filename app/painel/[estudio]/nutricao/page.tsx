import { notFound } from 'next/navigation'
import { CalendarClock, Check, MonitorSmartphone, Trash2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug } from '@/lib/data/estudios'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { todasAsLinhas } from '@/lib/supabase/todasAsLinhas'
import {
  DURACAO_PRIMEIRA,
  DURACAO_SEGUINTE,
  fimDoMesSeguinte,
  horariosLivres,
  hora,
  minutos,
  type ConsultaNutricao,
  type Disponibilidade,
} from '@/lib/data/nutricao'
import SubmitButton from '@/components/SubmitButton'
import ConfirmarAcao from '@/components/ConfirmarAcao'
import ClienteCombobox from '@/components/ClienteCombobox'
import Ajuda from '@/components/Ajuda'
import { adicionarDisponibilidade, ajustarConsulta, apagarDisponibilidade, aprovarConsulta, cancelarConsulta, marcarConsulta } from './actions'

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
function diaPorExtenso(data: string, hoje: string) {
  const [a, m, d] = data.split('-').map(Number)
  const semana = DIAS[new Date(Date.UTC(a, m - 1, d)).getUTCDay()]
  const rotulo = data === hoje ? 'Hoje' : semana
  return `${rotulo}, ${d} ${MESES[m - 1]}`
}
const hhmm = (h: string) => h.slice(0, 5)
const fimDe = (c: Pick<ConsultaNutricao, 'hora_inicio' | 'duracao_min'>) => hora(minutos(c.hora_inicio) + c.duracao_min)

const inputCls = 'rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5 text-sm outline-none focus:border-brand'
const botaoSec = 'rounded-full border border-border-strong bg-surface px-3 py-1.5 text-xs font-bold hover:bg-foreground/[.08]'
const botaoPri = 'rounded-full bg-brand px-4 py-1.5 text-xs font-bold text-black shadow-pop hover:bg-brand-strong'

function Escondidos({ slug, estudioId, id }: { slug: string; estudioId?: number; id?: string }) {
  return (
    <>
      <input type="hidden" name="estudio_slug" value={slug} />
      {estudioId != null && <input type="hidden" name="estudio_id" value={estudioId} />}
      {id && <input type="hidden" name="id" value={id} />}
    </>
  )
}

function Etiqueta({ children, tom = 'neutro' }: { children: React.ReactNode; tom?: 'neutro' | 'verde' | 'ambar' | 'vermelho' }) {
  const cores = {
    neutro: 'bg-foreground/[.06] text-muted',
    verde: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
    ambar: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
    vermelho: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
  }
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[12px] font-semibold ${cores[tom]}`}>{children}</span>
}

// Ajustar (dia, hora, duração) e cancelar uma consulta.
function AcoesConsulta({ c, slug }: { c: ConsultaNutricao; slug: string }) {
  return (
    <div className="mt-2 flex flex-wrap items-start gap-2">
      <details className="group">
        <summary className={`${botaoSec} inline-flex cursor-pointer list-none items-center gap-1 [&::-webkit-details-marker]:hidden`}>
          <CalendarClock className="h-3.5 w-3.5" /> Ajustar horário
        </summary>
        <form action={ajustarConsulta} className="mt-2 flex flex-wrap items-end gap-2">
          <Escondidos slug={slug} id={c.id} />
          <label className="flex flex-col gap-1 text-xs text-muted">
            Dia
            <input type="date" name="data" required defaultValue={c.data} className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            Hora
            <input type="time" name="hora" required step={300} defaultValue={hhmm(c.hora_inicio)} className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            Duração
            <select name="duracao" defaultValue={c.duracao_min} className={inputCls}>
              {[30, 45, 60, 75, 90].map((m) => (
                <option key={m} value={m}>
                  {m} min
                </option>
              ))}
            </select>
          </label>
          <SubmitButton pendingText="…" className={botaoPri}>
            Guardar
          </SubmitButton>
        </form>
      </details>
      <ConfirmarAcao
        action={cancelarConsulta}
        confirmacao={`Cancelar a consulta de ${c.cliente_nome} (${hhmm(c.hora_inicio)})? O horário fica livre na app.`}
      >
        <Escondidos slug={slug} id={c.id} />
        <SubmitButton pendingText="…" className={`${botaoSec} text-red-700`}>
          Cancelar
        </SubmitButton>
      </ConfirmarAcao>
    </div>
  )
}

function LinhaConsulta({ c, slug, comAprovar, dia }: { c: ConsultaNutricao; slug: string; comAprovar?: boolean; dia?: string }) {
  return (
    <li className="px-4 py-3">
      {dia && <p className="mb-0.5 text-xs font-semibold text-muted first-letter:uppercase">{dia}</p>}
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-sm font-semibold text-foreground">
          <span className="tabular-nums">
            {hhmm(c.hora_inicio)}–{fimDe(c)}
          </span>{' '}
          · {c.cliente_nome}
        </p>
        <span className="flex flex-wrap gap-1">
          {c.primeira && <Etiqueta>1.ª consulta</Etiqueta>}
          {c.modo === 'online' && (
            <Etiqueta>
              <MonitorSmartphone className="mr-1 h-3 w-3" /> Online
            </Etiqueta>
          )}
          {c.confirmacao === 'vem' && <Etiqueta tom="verde">Confirmou</Etiqueta>}
          {c.origem === 'app' && !c.revista_em && <Etiqueta tom="ambar">Marcada na app</Etiqueta>}
        </span>
      </div>
      {c.nota && <p className="mt-0.5 text-xs text-muted">{c.nota}</p>}
      <div className="flex flex-wrap items-start gap-2">
        {comAprovar && (
          <form action={aprovarConsulta} className="mt-2">
            <Escondidos slug={slug} id={c.id} />
            <SubmitButton pendingText="…" className={`${botaoPri} inline-flex items-center gap-1`}>
              <Check className="h-3.5 w-3.5" /> Aprovar
            </SubmitButton>
          </form>
        )}
        <AcoesConsulta c={c} slug={slug} />
      </div>
    </li>
  )
}

export default async function NutricaoPage({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string }>
  searchParams: Promise<{ ok?: string; erro?: string }>
}) {
  const { estudio: slug } = await params
  const { ok, erro } = await searchParams
  const supabase = await createClient()
  const estudio = await getEstudioPorSlug(supabase, slug)
  if (!estudio) notFound()
  const hoje = hojeEmLisboa()
  const ate = fimDoMesSeguinte(hoje)

  const [{ data: dispData, error: erroDisp }, { data: consData, error: erroCons }, clientes] = await Promise.all([
    supabase
      .from('nutricao_disponibilidade')
      .select('id, estudio_id, data, hora_inicio, hora_fim')
      .eq('estudio_id', estudio.id)
      .gte('data', hoje)
      .order('data')
      .order('hora_inicio'),
    // Todas as consultas destes dias (de qualquer estúdio que a conta
    // veja), para os horários livres: a nutricionista é uma só.
    supabase
      .from('nutricao_consultas')
      .select('id, estudio_id, cliente_id, cliente_nome, data, hora_inicio, duracao_min, primeira, modo, estado, origem, revista_em, confirmacao, nota, motivo_cancelamento')
      .gte('data', hoje)
      .order('data')
      .order('hora_inicio'),
    todasAsLinhas<{ id: string; nome: string }>((de, a) =>
      supabase.from('clientes').select('id, nome').eq('estudio_id', estudio.id).eq('teste', false).order('nome').range(de, a)
    ),
  ])
  if (erroDisp || erroCons) throw new Error((erroDisp ?? erroCons)!.message)
  const disponibilidade = ((dispData ?? []) as Disponibilidade[]).map((d) => ({ ...d, hora_inicio: hhmm(d.hora_inicio), hora_fim: hhmm(d.hora_fim) }))
  const todas = ((consData ?? []) as ConsultaNutricao[]).map((c) => ({ ...c, hora_inicio: hhmm(c.hora_inicio) }))
  const daqui = todas.filter((c) => c.estudio_id === estudio.id)
  const marcadas = daqui.filter((c) => c.estado === 'Marcada')
  const porRever = marcadas.filter((c) => c.origem === 'app' && !c.revista_em)
  const proximas = marcadas.filter((c) => !(c.origem === 'app' && !c.revista_em))
  // Canceladas pelo cliente na app, ainda não vistas.
  const canceladasNaApp = daqui.filter((c) => c.estado === 'Cancelada' && !c.revista_em)

  const porDia = new Map<string, ConsultaNutricao[]>()
  for (const c of proximas) porDia.set(c.data, [...(porDia.get(c.data) ?? []), c])
  const dispPorDia = new Map<string, Disponibilidade[]>()
  for (const d of disponibilidade) dispPorDia.set(d.data, [...(dispPorDia.get(d.data) ?? []), d])

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight text-foreground">Nutrição</h1>
      <p className="mt-1 text-sm text-muted">
        {estudio.nome} · {marcadas.length} {marcadas.length === 1 ? 'consulta marcada' : 'consultas marcadas'}
      </p>
      <Ajuda className="mt-2">
        Os clientes marcam pela app nas horas disponíveis: 1 hora na primeira consulta, 45 minutos nas seguintes, presencial ou online. A
        marcação fica logo confirmada e aparece em &quot;Por rever&quot;: aprova-a ou ajusta o horário. Na véspera, o cliente confirma na app
        se vem.
      </Ajuda>

      {erro && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{erro}</p>}
      {ok && <p className="mt-4 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">{ok}</p>}

      {(porRever.length > 0 || canceladasNaApp.length > 0) && (
        <section className="mt-6">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
            Por rever ({porRever.length + canceladasNaApp.length})
          </h2>
          <ul className="mt-2 divide-y divide-border-subtle overflow-hidden rounded-xl border border-amber-300 bg-surface dark:border-amber-800">
            {porRever.map((c) => (
              <LinhaConsulta key={c.id} c={c} slug={slug} comAprovar dia={diaPorExtenso(c.data, hoje)} />
            ))}
            {canceladasNaApp.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <p className="text-sm text-foreground">
                  <span className="font-semibold">{c.cliente_nome}</span> desmarcou {diaPorExtenso(c.data, hoje).toLowerCase()} às{' '}
                  {hhmm(c.hora_inicio)}
                  {c.motivo_cancelamento ? <span className="text-muted"> · {c.motivo_cancelamento}</span> : null}
                </p>
                <form action={aprovarConsulta}>
                  <Escondidos slug={slug} id={c.id} />
                  <SubmitButton pendingText="…" className={botaoSec}>
                    Visto
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Próximas consultas</h2>
        {porDia.size === 0 ? (
          <p className="mt-2 text-sm text-muted">Sem consultas marcadas.</p>
        ) : (
          [...porDia.entries()].map(([data, lista]) => (
            <div key={data} className="mt-3 overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-card">
              <p className="border-b border-border-subtle bg-border-subtle/40 px-4 py-2 text-sm font-semibold text-foreground first-letter:uppercase">
                {diaPorExtenso(data, hoje)}
              </p>
              <ul className="divide-y divide-border-subtle">
                {lista.map((c) => (
                  <LinhaConsulta key={c.id} c={c} slug={slug} />
                ))}
              </ul>
            </div>
          ))
        )}

        <details className="mt-4 rounded-2xl border border-border-subtle bg-surface shadow-card px-4 py-3">
          <summary className="cursor-pointer text-sm font-semibold text-foreground">Marcar uma consulta</summary>
          <form action={marcarConsulta} className="mt-3 grid gap-3 sm:grid-cols-2">
            <Escondidos slug={slug} estudioId={estudio.id} />
            <div className="flex flex-col gap-1 text-xs text-muted sm:col-span-2">
              Cliente
              <ClienteCombobox clientes={clientes.data} />
            </div>
            <label className="flex flex-col gap-1 text-xs text-muted">
              Dia
              <input type="date" name="data" required min={hoje} className={inputCls} />
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted">
              Hora
              <input type="time" name="hora" required step={300} className={inputCls} />
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted">
              Duração
              <select name="duracao" defaultValue={DURACAO_SEGUINTE} className={inputCls}>
                {[30, 45, 60, 75, 90].map((m) => (
                  <option key={m} value={m}>
                    {m} min
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted">
              Como
              <select name="modo" className={inputCls}>
                <option value="presencial">Presencial em {estudio.nome}</option>
                <option value="online">Online</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" name="primeira" /> Primeira consulta
            </label>
            <input name="nota" placeholder="Nota (opcional)" className={`${inputCls} sm:col-span-2`} />
            <div className="sm:col-span-2">
              <SubmitButton pendingText="A marcar…" className={botaoPri}>
                Marcar consulta
              </SubmitButton>
            </div>
          </form>
        </details>
      </section>

      <section className="mt-8">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Horas disponíveis em {estudio.nome}</h2>
        <form action={adicionarDisponibilidade} className="mt-2 flex flex-wrap items-end gap-2 rounded-2xl border border-border-subtle bg-surface shadow-card px-4 py-3">
          <Escondidos slug={slug} estudioId={estudio.id} />
          <label className="flex flex-col gap-1 text-xs text-muted">
            Dia
            <input type="date" name="data" required min={hoje} max={ate} className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            Das
            <input type="time" name="hora_inicio" required step={900} defaultValue="09:00" className={inputCls} />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            Às
            <input type="time" name="hora_fim" required step={900} defaultValue="13:00" className={inputCls} />
          </label>
          <label className="flex items-center gap-2 pb-1.5 text-sm text-foreground">
            <input type="checkbox" name="repetir" /> Todas as semanas
          </label>
          <SubmitButton pendingText="A guardar…" className={botaoPri}>
            Adicionar
          </SubmitButton>
        </form>

        {dispPorDia.size === 0 ? (
          <p className="mt-2 text-sm text-muted">Sem horas disponíveis. Sem elas, a app não mostra horários para marcar.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-card">
            {[...dispPorDia.entries()].map(([data, periodos]) => {
              const doDia = todas.filter((c) => c.data === data)
              const livres60 = horariosLivres(periodos, doDia, DURACAO_PRIMEIRA)
              const livres45 = horariosLivres(periodos, doDia, DURACAO_SEGUINTE)
              return (
                <li key={data} className="px-4 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground first-letter:uppercase">{diaPorExtenso(data, hoje)}</p>
                    <span className="text-xs text-muted">
                      {livres45.length === 0 ? 'Sem horários livres' : `${livres60.length} de 1 h · ${livres45.length} de 45 min livres`}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {periodos.map((p) => (
                      <ConfirmarAcao
                        key={p.id}
                        action={apagarDisponibilidade}
                        confirmacao={`Apagar as horas de ${diaPorExtenso(data, hoje).toLowerCase()}, ${p.hora_inicio}–${p.hora_fim}? As consultas já marcadas ficam.`}
                        className="inline-flex"
                      >
                        <Escondidos slug={slug} id={p.id} />
                        <span className="inline-flex items-center gap-1 rounded-full bg-foreground/[.06] py-0.5 pl-3 pr-1 text-sm tabular-nums text-foreground">
                          {p.hora_inicio}–{p.hora_fim}
                          <SubmitButton pendingText="…" aria-label="Apagar" className="rounded-full p-1 text-muted hover:text-red-600">
                            <Trash2 className="h-3.5 w-3.5" />
                          </SubmitButton>
                        </span>
                      </ConfirmarAcao>
                    ))}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
