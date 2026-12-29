import Link from '@/components/LinkRapido'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug } from '@/lib/data/estudios'
import { getSessaoAtual, papeisDaSessao } from '@/lib/data/sessao'
import { PALETA } from '@/lib/data/constantes'
import { Barra } from '@/components/Barra'
import { marcarVisto, resolverAlerta, adiarAlerta } from './actions'
import BotaoQuemFez from '@/components/BotaoQuemFez'
import { dadosQuemFez } from '@/lib/data/quemFez'
import SubmitButton from '@/components/SubmitButton'
import type { AlertaRegistado, SeveridadeAlerta } from '@/lib/supabase/database.types'
import { hojeEmLisboa } from '@/lib/data/hoje'

const ORDEM_SEVERIDADE: SeveridadeAlerta[] = ['Crítico', 'Atenção', 'Info']
const COR_SEVERIDADE: Record<SeveridadeAlerta, { bg: string; tx: string }> = {
  Crítico: PALETA.vermelho,
  Atenção: PALETA.vermelho,
  Info: PALETA.azul,
}

function hrefDaEntidade(slug: string, alerta: AlertaRegistado) {
  if (alerta.lead_id) return `/painel/${slug}/leads/${alerta.lead_id}`
  if (alerta.cliente_id) return `/painel/${slug}/clientes/${alerta.cliente_id}`
  return null
}

export default async function AlertasPage({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string }>
  searchParams: Promise<{ error?: string; tipo?: string }>
}) {
  const { estudio: slug } = await params
  const { error, tipo: tipoPedido } = await searchParams

  const supabase = await createClient()
  const [estudio, sessao, { pessoas, euId }] = await Promise.all([getEstudioPorSlug(supabase, slug), getSessaoAtual(), dadosQuemFez()])
  if (!estudio) {
    notFound()
  }

  const [{ data, error: erroAlertas }, { data: regrasData }] = await Promise.all([
    supabase.from('alerts').select('*').eq('estudio_id', estudio.id).neq('estado', 'Resolvido').order('criado_em', { ascending: false }),
    // Os nomes dos tipos de alerta, para os filtros no topo.
    supabase.from('alert_rules').select('chave, nome'),
  ])

  if (erroAlertas) {
    throw new Error(erroAlertas.message)
  }
  const nomeDaRegra = new Map((regrasData ?? []).map((r) => [r.chave as string, r.nome as string]))

  const { ehGestao } = papeisDaSessao(sessao)
  // Adiar abre já com "daqui a uma semana" (pode mudar-se).
  const daquiAUmaSemana = new Date(Date.parse(`${hojeEmLisboa()}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10)
  const todosAlertas = (data ?? []) as AlertaRegistado[]
  // Quem não gere o estúdio só vê os alertas destinados ao seu papel
  // (ex.: PT só vê "mensalidade em atraso") — os restantes, sem papel
  // definido, ficam só visíveis à gestão.
  const alertasVisiveis = ehGestao
    ? todosAlertas
    : todosAlertas.filter((a) => a.papel_destinatario && a.papel_destinatario === sessao.perfil?.papel)

  // Filtro por tipo de alerta (?tipo=…): com dezenas de alertas abertos,
  // um tipo com poucos — "cliente sem treinos na semana", por exemplo —
  // perdia-se no meio dos outros. Os mais graves vêm primeiro.
  const chaveDe = (a: AlertaRegistado) => a.regra_chave ?? 'outro'
  const tipos = [...new Set(alertasVisiveis.map(chaveDe))]
    .map((chave) => {
      const doTipo = alertasVisiveis.filter((a) => chaveDe(a) === chave)
      return {
        chave,
        nome: nomeDaRegra.get(chave) ?? 'Outros',
        total: doTipo.length,
        gravidade: Math.min(...doTipo.map((a) => ORDEM_SEVERIDADE.indexOf(a.severidade))),
      }
    })
    .sort((a, b) => a.gravidade - b.gravidade || a.total - b.total || a.nome.localeCompare(b.nome, 'pt'))
  const tipo = tipos.some((t) => t.chave === tipoPedido) ? tipoPedido : undefined
  const alertas = tipo ? alertasVisiveis.filter((a) => chaveDe(a) === tipo) : alertasVisiveis

  // Treinos já marcados de cada cliente com alerta (de hoje em diante), para
  // se ver logo, sem sair daqui, se o assunto já ficou resolvido na Agenda.
  const hoje = hojeEmLisboa()
  const idsClientes = [...new Set(alertas.map((a) => a.cliente_id).filter((id): id is string => !!id))]
  const proximos = new Map<string, { data: string; hora: string | null }[]>()
  if (idsClientes.length) {
    const { data: marcados } = await supabase
      .from('agenda_eventos')
      .select('cliente_id, data, hora_inicio')
      .in('cliente_id', idsClientes)
      .eq('tipo', 'Treino')
      .eq('estado', 'Agendado')
      .gte('data', hoje)
      .order('data')
      .order('hora_inicio')
      .limit(1000)
    for (const t of marcados ?? []) {
      const lista = proximos.get(t.cliente_id as string) ?? []
      if (lista.length < 3) lista.push({ data: t.data as string, hora: t.hora_inicio ? String(t.hora_inicio).slice(0, 5) : null })
      proximos.set(t.cliente_id as string, lista)
    }
  }
  const diaCurto = (iso: string) =>
    new Intl.DateTimeFormat('pt-PT', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
      .format(new Date(`${iso}T00:00:00Z`))
      .replace(/\./g, '')

  const porSeveridade = new Map<SeveridadeAlerta, AlertaRegistado[]>()
  for (const a of alertas) {
    const lista = porSeveridade.get(a.severidade) ?? []
    lista.push(a)
    porSeveridade.set(a.severidade, lista)
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.022em] sm:text-[28px] text-foreground">Alertas</h1>
          <p className="mt-1 text-sm text-muted">
            {estudio.nome} · {alertasVisiveis.length} {alertasVisiveis.length === 1 ? 'alerta aberto' : 'alertas abertos'}
          </p>
        </div>
      </div>

      {tipos.length > 1 && (
        <Barra rotulo="Tipo de alerta" className="mt-4 em-linhas">
          <div className="barra-linha desliza">
            <Link href={`/painel/${slug}/alertas`} className={`barra-item ${tipo ? '' : 'ativo'}`} aria-current={tipo ? undefined : 'page'}>
              Todos <span className="text-muted">{alertasVisiveis.length}</span>
            </Link>
            {tipos.map((t) => (
              <Link
                key={t.chave}
                href={`/painel/${slug}/alertas?tipo=${t.chave}`}
                className={`barra-item ${tipo === t.chave ? 'ativo' : ''}`}
                aria-current={tipo === t.chave ? 'page' : undefined}
              >
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: COR_SEVERIDADE[ORDEM_SEVERIDADE[t.gravidade]].tx }} />
                {t.nome} <span className="text-muted">{t.total}</span>
              </Link>
            ))}
          </div>
        </Barra>
      )}

      {error && (
        <p role="alert" className="mt-4 aviso aviso-erro">
          {error}
        </p>
      )}

      {alertas.length === 0 && (
        <div className="mt-6 rounded-2xl border border-border-subtle bg-surface p-8 text-center text-sm text-muted shadow-card">
          Sem alertas em aberto.
        </div>
      )}

      <div className="mt-6 flex flex-col gap-6">
        {ORDEM_SEVERIDADE.map((severidade) => {
          const lista = porSeveridade.get(severidade)
          if (!lista || lista.length === 0) return null
          const cor = COR_SEVERIDADE[severidade]
          return (
            <div key={severidade}>
              <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
                <span className="rounded-full px-2 py-0.5" style={{ background: cor.bg, color: cor.tx }}>
                  {severidade}
                </span>
                <span>({lista.length})</span>
              </h2>
              {/* Uma linha por alerta, ações à direita (antes era um cartão
                  alto por alerta: 50 alertas ocupavam vários ecrãs). */}
              <ul className="mt-2 divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-card">
                {lista.map((a) => {
                  const href = hrefDaEntidade(slug, a)
                  return (
                    <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: cor.tx }} aria-hidden />
                      <div className="min-w-0 flex-1">
                        {href ? (
                          <Link href={href} className="text-sm font-medium text-foreground hover:underline">
                            {a.titulo}
                          </Link>
                        ) : (
                          <p className="text-sm font-medium text-foreground">{a.titulo}</p>
                        )}
                        {a.cliente_id && (
                          <p className="text-xs text-muted">
                            {proximos.get(a.cliente_id)?.length
                              ? `Treinos marcados: ${proximos
                                  .get(a.cliente_id)!
                                  .map((t) => `${diaCurto(t.data)}${t.hora ? ` ${t.hora}` : ''}`)
                                  .join(' · ')}`
                              : 'Sem treinos marcados na Agenda'}
                          </p>
                        )}
                        {a.estado === 'Adiado' && a.adiado_ate && <p className="text-xs text-muted">adiado até {a.adiado_ate}</p>}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 max-sm:w-full max-sm:pl-5">
                        {a.estado === 'Novo' && (
                          <form action={marcarVisto}>
                            <input type="hidden" name="estudio_slug" value={slug} />
                            <input type="hidden" name="id" value={a.id} />
                            <SubmitButton pendingText="…" aria-label={`Marcar visto: ${a.titulo}`} className="rounded-full bg-foreground/[.07] px-3 py-1 text-xs font-semibold text-foreground hover:bg-foreground/[.12]">
                              Visto
                            </SubmitButton>
                          </form>
                        )}
                        <BotaoQuemFez
                          action={resolverAlerta}
                          ocultos={{ estudio_slug: slug, id: a.id }}
                          pessoas={pessoas}
                          euId={euId}
                          pergunta="Quem resolveu?"
                          title="Resolver — indica quem resolveu"
                          className="rounded-full bg-foreground/[.07] px-3 py-1 text-xs font-semibold text-foreground hover:bg-foreground/[.12]"
                        >
                          Resolver
                        </BotaoQuemFez>
                        <details className="abre-suave group [&[open]]:w-full">
                          <summary className="inline-flex cursor-pointer list-none items-center rounded-full bg-foreground/[.07] px-3 py-1 text-xs font-semibold text-foreground hover:bg-foreground/[.12] [&::-webkit-details-marker]:hidden">
                            Adiar…
                          </summary>
                          <form action={adiarAlerta} className="mt-2 flex flex-wrap items-center gap-2">
                            <input type="hidden" name="estudio_slug" value={slug} />
                            <input type="hidden" name="id" value={a.id} />
                            <input
                              type="date"
                              name="adiado_ate"
                              required
                              min={hojeEmLisboa()}
                              defaultValue={daquiAUmaSemana}
                              aria-label="Adiar até"
                              className="campo campo-denso w-auto"
                            />
                            <SubmitButton pendingText="A adiar…" className="rounded-full bg-foreground/[.07] px-3 py-1 text-xs font-semibold text-foreground hover:bg-foreground/[.12]">
                              Confirmar
                            </SubmitButton>
                          </form>
                        </details>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </div>
    </div>
  )
}
