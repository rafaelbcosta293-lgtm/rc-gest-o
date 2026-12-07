'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from '@/components/LinkRapido'
import { Ban, X } from 'lucide-react'
import { MAX_MOTIVO_DESMARCACAO, MOTIVOS_DESMARCACAO, corTipoEvento, rotuloTipoEvento } from '@/lib/data/agenda'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { desmarcarEventoRapido, historicoAgendaCliente, type HistoricoAgendaCliente } from './actions'

// A janela com tudo o que um cliente tem e teve na agenda — treinos,
// avaliações, sessões —, do primeiro ao último, mês a mês. Abre a
// partir da pesquisa da Agenda. Cada linha leva ao dia desse evento, e
// os que ainda estão agendados podem ser desmarcados aqui, um a um (ex.:
// o cliente avisa que vai de férias e tiram-se os treinos dessas semanas
// sem abrir a Agenda dia a dia).

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const diaSemana = (iso: string) => DIAS[new Date(`${iso}T12:00:00Z`).getUTCDay()]

type EventoHistorico = HistoricoAgendaCliente['eventos'][number]

export default function HistoricoCliente({
  clienteId,
  basePath,
  onFechar,
  somenteLeitura = false,
}: {
  clienteId: string
  basePath: string
  onFechar: () => void
  // Contas que só veem a Agenda: sem o botão de desmarcar.
  somenteLeitura?: boolean
}) {
  const router = useRouter()
  const [dados, setDados] = useState<HistoricoAgendaCliente | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const hoje = hojeEmLisboa()
  const proximoRef = useRef<HTMLLIElement>(null)

  // Desmarcar: qual está aberto e as respostas. O motivo fica lembrado
  // de um para o outro (quem desmarca vários seguidos é quase sempre
  // pelo mesmo motivo); as duas perguntas voltam a ser feitas em cada um.
  const [aDesmarcar, setADesmarcar] = useState<string | null>(null)
  const [motivo, setMotivo] = useState('')
  const [contarComoRealizado, setContarComoRealizado] = useState<boolean | null>(null)
  const [foiRemarcado, setFoiRemarcado] = useState<boolean | null>(null)
  const [erroDesmarcar, setErroDesmarcar] = useState<string | null>(null)
  const [aPendente, iniciarTransicao] = useTransition()
  // Para a primeira rolagem não se repetir cada vez que um treino é desmarcado.
  const jaRolou = useRef(false)

  function abrirDesmarcar(e: EventoHistorico) {
    setErroDesmarcar(null)
    // Um treino que ainda não aconteceu não pode ter sido realizado.
    setContarComoRealizado(e.data > hoje ? false : null)
    setFoiRemarcado(null)
    setADesmarcar(e.id)
  }

  function confirmarDesmarcar(e: EventoHistorico) {
    if (contarComoRealizado === null || foiRemarcado === null || !motivo.trim()) return
    const estudioSlug = e.estudioSlug ?? basePath.split('/')[2]
    const motivoFinal = motivo.trim()
    iniciarTransicao(async () => {
      const r = await desmarcarEventoRapido({ estudioSlug, id: e.id, grupoId: e.grupoId, motivo: motivoFinal, contarComoRealizado, foiRemarcado })
      if ('error' in r) {
        setErroDesmarcar(r.error)
        return
      }
      setDados((d) =>
        d && {
          ...d,
          eventos: d.eventos.map((x) => (x.id === e.id ? { ...x, estado: 'Cancelado', motivoCancelamento: motivoFinal } : x)),
        }
      )
      setADesmarcar(null)
      // A Agenda por trás da janela passa a mostrar o treino desmarcado.
      router.refresh()
    })
  }

  useEffect(() => {
    let ativo = true
    historicoAgendaCliente(clienteId).then((r) => {
      if (!ativo) return
      if ('erro' in r) setErro(r.erro)
      else setDados(r)
    })
    return () => {
      ativo = false
    }
  }, [clienteId])

  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      if (e.key === 'Escape') onFechar()
    }
    document.addEventListener('keydown', tecla)
    return () => document.removeEventListener('keydown', tecla)
  }, [onFechar])

  // Abre já no próximo agendamento (o que está "agora" na lista).
  useEffect(() => {
    if (!dados || jaRolou.current) return
    jaRolou.current = true
    proximoRef.current?.scrollIntoView({ block: 'center' })
  }, [dados])

  const resumo = useMemo(() => {
    const eventos = dados?.eventos ?? []
    const contar = (f: (e: (typeof eventos)[number]) => boolean) => eventos.filter(f).length
    const porTipo = new Map<string, number>()
    for (const e of eventos) if (e.estado !== 'Cancelado') porTipo.set(rotuloTipoEvento(e.tipo, null), (porTipo.get(rotuloTipoEvento(e.tipo, null)) ?? 0) + 1)
    return {
      total: eventos.length,
      realizados: contar((e) => e.estado === 'Concluído'),
      futuros: contar((e) => e.estado === 'Agendado' && e.data >= hoje),
      desmarcados: contar((e) => e.estado === 'Cancelado'),
      porTipo: [...porTipo.entries()].sort((a, b) => b[1] - a[1]),
      primeiro: eventos[0]?.data ?? null,
      ultimo: eventos[eventos.length - 1]?.data ?? null,
    }
  }, [dados, hoje])

  const porMes = useMemo(() => {
    const grupos = new Map<string, NonNullable<typeof dados>['eventos']>()
    for (const e of dados?.eventos ?? []) {
      const m = e.data.slice(0, 7)
      grupos.set(m, [...(grupos.get(m) ?? []), e])
    }
    return [...grupos.entries()]
  }, [dados])
  const idProximo = dados?.eventos.find((e) => e.data >= hoje && e.estado !== 'Cancelado')?.id

  const dataPt = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-3 sm:items-center sm:p-4" onClick={onFechar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Agendamentos do cliente"
        className="flex w-full max-w-2xl flex-col rounded-2xl border border-border-subtle bg-surface shadow-pop sm:max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle p-4">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold text-foreground">{dados?.cliente.nome ?? 'A carregar…'}</h2>
            {dados && (
              <p className="text-xs text-muted">
                {dados.cliente.numeroSocio ? `Sócio ${dados.cliente.numeroSocio} · ` : ''}
                {dados.cliente.estado}
                {resumo.primeiro ? ` · na agenda desde ${dataPt(resumo.primeiro)}` : ''}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {dados?.cliente.estudioSlug && (
              <Link
                href={`/painel/${dados.cliente.estudioSlug}/clientes/${dados.cliente.id}`}
                className="rounded-full border border-border-subtle px-3 py-1 text-xs font-semibold text-foreground hover:bg-brand/[.08]"
              >
                Ficha
              </Link>
            )}
            <button type="button" onClick={onFechar} aria-label="Fechar" className="flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-foreground/[.08] hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {erro && <p className="m-4 rounded-md bg-red-500/15 px-3 py-2 text-sm text-red-700 dark:text-red-300">{erro}</p>}

        {dados && (
          <>
            <div className="grid grid-cols-2 gap-2 border-b border-border-subtle p-4 sm:grid-cols-4">
              {[
                ['Agendamentos', resumo.total],
                ['Realizados', resumo.realizados],
                ['Por vir', resumo.futuros],
                ['Desmarcados', resumo.desmarcados],
              ].map(([rotulo, n]) => (
                <div key={rotulo} className="rounded-xl bg-foreground/[.04] px-3 py-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">{rotulo}</p>
                  <p className="text-xl font-bold text-foreground">{n}</p>
                </div>
              ))}
              {resumo.porTipo.length > 1 && (
                <p className="col-span-2 text-xs text-muted sm:col-span-4">
                  {resumo.porTipo.map(([tipo, n]) => `${n} ${tipo.toLowerCase()}`).join(' · ')} (sem os desmarcados)
                </p>
              )}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {porMes.length === 0 ? (
                <p className="text-sm text-muted">Ainda não há nada na agenda para este cliente.</p>
              ) : (
                porMes.map(([mes, eventos]) => (
                  <section key={mes} className="mb-4 last:mb-0">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
                      {MESES[Number(mes.slice(5, 7)) - 1]} {mes.slice(0, 4)} <span className="font-normal normal-case">· {eventos.length}</span>
                    </h3>
                    <ul className="mt-1.5 flex flex-col gap-1">
                      {eventos.map((e) => {
                        const cancelado = e.estado === 'Cancelado'
                        const futuro = e.data > hoje || (e.data === hoje && e.estado === 'Agendado')
                        const destino = e.estudioSlug ? `/painel/${e.estudioSlug}/agenda` : basePath
                        const podeDesmarcar = !somenteLeitura && e.estado === 'Agendado'
                        const aberto = aDesmarcar === e.id
                        return (
                          <li key={e.id} ref={e.id === idProximo ? proximoRef : undefined}>
                            <div className={`flex items-center gap-1 rounded-lg ${e.id === idProximo ? 'ring-1 ring-brand' : ''}`}>
                            <Link
                              href={`${destino}?vista=dia&data=${e.data}`}
                              className={`flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-brand/[.08] ${cancelado ? 'opacity-55' : ''}`}
                            >
                              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: corTipoEvento(e.tipo).tx }} />
                              <span className="w-24 shrink-0 font-mono text-xs text-muted">
                                {diaSemana(e.data)} {e.data.slice(8, 10)}/{e.data.slice(5, 7)}
                              </span>
                              <span className="w-12 shrink-0 font-mono text-xs text-foreground">{e.horaInicio.slice(0, 5)}</span>
                              <span className={`min-w-0 flex-1 truncate text-foreground ${cancelado ? 'line-through' : ''}`}>
                                {rotuloTipoEvento(e.tipo, e.titulo)}
                                {e.nomePt && <span className="text-muted"> · {e.nomePt.split(' ')[0]}</span>}
                                {e.nota && <span className="text-muted" title={e.nota}> · {e.nota}</span>}
                                {cancelado && e.motivoCancelamento && (
                                  <span className="inline-block text-muted no-underline" title={`Motivo: ${e.motivoCancelamento}`}> · motivo: {e.motivoCancelamento}</span>
                                )}
                              </span>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${podeDesmarcar ? 'max-sm:hidden' : ''} ${
                                  cancelado
                                    ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                                    : e.estado === 'Concluído'
                                      ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                                      : futuro
                                        ? 'bg-sky-500/15 text-sky-800 dark:text-sky-200'
                                        : 'bg-foreground/[.06] text-muted'
                                }`}
                              >
                                {cancelado ? 'Desmarcado' : e.estado === 'Concluído' ? 'Realizado' : futuro ? 'Agendado' : 'Por fechar'}
                              </span>
                            </Link>
                            {podeDesmarcar && (
                              <button
                                type="button"
                                onClick={() => (aberto ? setADesmarcar(null) : abrirDesmarcar(e))}
                                aria-expanded={aberto}
                                disabled={aPendente}
                                className={`mr-1 inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 pointer-coarse:px-3 pointer-coarse:py-2 pointer-coarse:text-xs ${
                                  aberto ? 'border-foreground bg-foreground text-background' : 'border-border-subtle text-foreground hover:bg-foreground/[.06]'
                                }`}
                              >
                                <Ban className="h-3 w-3" /> Desmarcar
                              </button>
                            )}
                            </div>
                            {aberto && (
                              <div className="mt-1 mb-2 flex flex-col gap-2.5 rounded-xl border border-border-subtle bg-foreground/[.03] p-3">
                                {e.grupoId && (
                                  <p className="text-xs text-muted">Treino em dupla: fica desmarcado para os dois clientes, como na Agenda.</p>
                                )}
                                <fieldset className="flex flex-col gap-1.5">
                                  <legend className="text-[11px] font-semibold text-muted">Motivo (obrigatório)</legend>
                                  <div className="flex flex-wrap gap-1">
                                    {MOTIVOS_DESMARCACAO.map((m) => (
                                      <button
                                        key={m}
                                        type="button"
                                        aria-pressed={motivo === m}
                                        onClick={() => setMotivo(m)}
                                        className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors pointer-coarse:px-3 pointer-coarse:py-2 pointer-coarse:text-sm ${
                                          motivo === m ? 'border-foreground bg-foreground text-background' : 'border-border-subtle bg-surface text-foreground'
                                        }`}
                                      >
                                        {m}
                                      </button>
                                    ))}
                                  </div>
                                  <input
                                    type="text"
                                    value={motivo}
                                    onChange={(ev) => setMotivo(ev.target.value)}
                                    maxLength={MAX_MOTIVO_DESMARCACAO}
                                    placeholder="Escolhe em cima ou escreve o motivo"
                                    aria-label="Motivo da desmarcação"
                                    className="rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-sm outline-none focus:border-brand"
                                  />
                                </fieldset>
                                {e.data <= hoje && (
                                  <fieldset className="flex flex-col gap-1.5">
                                    <legend className="text-[11px] font-semibold text-muted">O treino foi realizado, mesmo assim? (obrigatório)</legend>
                                    <div className="segmentos grid grid-cols-2">
                                      <button type="button" aria-pressed={contarComoRealizado === true} onClick={() => setContarComoRealizado(true)}>
                                        Sim, conta como realizado
                                      </button>
                                      <button type="button" aria-pressed={contarComoRealizado === false} onClick={() => setContarComoRealizado(false)}>
                                        Não
                                      </button>
                                    </div>
                                  </fieldset>
                                )}
                                <fieldset className="flex flex-col gap-1.5">
                                  <legend className="text-[11px] font-semibold text-muted">Já foi remarcado para outro dia? (obrigatório)</legend>
                                  <div className="segmentos grid grid-cols-2">
                                    <button type="button" aria-pressed={foiRemarcado === true} onClick={() => setFoiRemarcado(true)}>
                                      Sim, já remarcou
                                    </button>
                                    <button type="button" aria-pressed={foiRemarcado === false} onClick={() => setFoiRemarcado(false)}>
                                      Ainda não
                                    </button>
                                  </div>
                                </fieldset>
                                {erroDesmarcar && <p className="rounded-md bg-red-500/15 px-3 py-2 text-xs text-red-700 dark:text-red-300">{erroDesmarcar}</p>}
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={aPendente || contarComoRealizado === null || foiRemarcado === null || !motivo.trim()}
                                    onClick={() => confirmarDesmarcar(e)}
                                    className="rounded-full bg-foreground px-4 py-1.5 text-xs font-semibold text-background hover:opacity-90 disabled:opacity-40 pointer-coarse:py-2.5 pointer-coarse:text-sm"
                                  >
                                    {aPendente ? 'A desmarcar…' : 'Desmarcar treino'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={aPendente}
                                    onClick={() => setADesmarcar(null)}
                                    className="rounded-full px-3 py-1.5 text-xs font-semibold text-muted hover:bg-foreground/[.06] pointer-coarse:py-2.5 pointer-coarse:text-sm"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              </div>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  </section>
                ))
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
