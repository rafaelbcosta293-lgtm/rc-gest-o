'use client'

import { useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { LETRA_DIA, type DiaAnual, type MesAnual } from '@/lib/data/calendarioAnual'
import { confirmar } from '@/components/confirmar'
import { apagarEventosDoAno, fecharDiasDoAno, marcarEventoDoAno, reabrirDiasDoAno } from './actions'

const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const NOMES_MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
// Como no calendário em Excel do Rafael (21 dez 2026): os dias da semana
// em cima (a semana começa à segunda), os meses à esquerda e o número do
// dia em cada quadrado. 37 colunas chegam para qualquer mês.
const COLUNAS = Array.from({ length: 37 }, (_, i) => i)
const LETRA_COLUNA = (c: number) => LETRA_DIA[(c + 1) % 7]

// Iniciais de cada pessoa ("Rafael Costa" → "RC"); se duas pessoas derem
// as mesmas, junta-se mais uma letra do último nome.
function iniciaisDe(pessoas: [string, string][]): Map<string, string> {
  const base = (nome: string, extra: number) => {
    const partes = nome.trim().split(/\s+/)
    const primeiro = partes[0] ?? ''
    const ultimo = partes.length > 1 ? partes[partes.length - 1] : ''
    return (primeiro.slice(0, 1) + ultimo.slice(0, 1 + extra) || primeiro.slice(0, 2 + extra)).toUpperCase()
  }
  const saida = new Map<string, string>()
  for (const [id, nome] of pessoas) {
    let extra = 0
    let ini = base(nome, extra)
    while ([...saida.values()].includes(ini) && extra < 3) ini = base(nome, ++extra)
    saida.set(id, ini)
  }
  return saida
}

const diaLongo = (d: DiaAnual) => `${DIAS_SEMANA[d.semana]}, ${Number(d.data.slice(8, 10))} de ${NOMES_MES[Number(d.data.slice(5, 7)) - 1]}`
const diaCurto = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

function nomesFerias(d: DiaAnual): string {
  return d.ferias.map((p) => (p.estado === 'Pendente' ? `${p.nome} (por aprovar)` : p.nome)).join(', ')
}

function tituloDia(d: DiaAnual): string {
  const partes = [`${DIAS_SEMANA[d.semana].slice(0, 3)} ${diaCurto(d.data)}`]
  if (d.feriado) partes.push(d.feriado)
  if (d.fechado) partes.push(`Fechado: ${d.fechado}`)
  if (d.eventos.length > 0) partes.push(`Evento: ${d.eventos.join(', ')}`)
  if (d.ferias.length > 0) partes.push(`Férias: ${nomesFerias(d)}`)
  return partes.join(' · ')
}

export default function CalendarioAnual({
  meses,
  hoje,
  estudio,
  outro,
  fechadosOutro,
}: {
  meses: MesAnual[]
  hoje: string
  estudio: { id: number; nome: string }
  outro: { id: number; nome: string } | null
  fechadosOutro: Record<string, string>
}) {
  const router = useRouter()
  const [aGravar, iniciar] = useTransition()
  const [escolhidos, setEscolhidos] = useState<string[]>([])
  const [motivo, setMotivo] = useState('')
  const [nosDois, setNosDois] = useState(false)
  const [pessoa, setPessoa] = useState<string | null>(null)
  const [mensagem, setMensagem] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)
  const ultimo = useRef<string | null>(null)

  const todos = useMemo(() => meses.flatMap((m) => m.dias), [meses])
  const porData = useMemo(() => new Map(todos.map((d) => [d.data, d])), [todos])
  const pessoas = useMemo(() => {
    const m = new Map<string, string>()
    for (const d of todos) for (const p of d.ferias) m.set(p.perfilId, p.nome)
    return [...m.entries()].sort((a, b) => a[1].localeCompare(b[1], 'pt'))
  }, [todos])
  const iniciais = useMemo(() => iniciaisDe(pessoas), [pessoas])
  const escolhidosSet = new Set(escolhidos)
  const diasEscolhidos = escolhidos.map((d) => porData.get(d)).filter((d): d is DiaAnual => !!d)
  const feriadosPorFechar = todos.filter((d) => d.feriado && !d.fechado).map((d) => d.data)

  function escolher(d: DiaAnual, intervalo: boolean) {
    setMensagem(null)
    // Ler já o último dia tocado: a função de baixo só corre depois.
    const anterior = ultimo.current
    setEscolhidos((atual) => {
      if (intervalo && anterior && anterior !== d.data) {
        const [de, ate] = [anterior, d.data].sort()
        const novos = todos.filter((x) => x.data >= de && x.data <= ate).map((x) => x.data)
        return [...new Set([...atual, ...novos])].sort()
      }
      return atual.includes(d.data) ? atual.filter((x) => x !== d.data) : [...atual, d.data].sort()
    })
    ultimo.current = d.data
    // Um só dia de feriado: o motivo vem já preenchido com o nome.
    if (escolhidos.length === 0 && d.feriado && !motivo) setMotivo(d.feriado)
  }

  function limpar() {
    setEscolhidos([])
    setMotivo('')
    ultimo.current = null
  }

  const alvos = nosDois && outro ? [estudio, outro] : [estudio]
  const nomesAlvo = alvos.map((e) => e.nome).join(' e ')
  const algumFechado = diasEscolhidos.some((d) => d.fechado || (nosDois && fechadosOutro[d.data]))
  const algumAberto = diasEscolhidos.some((d) => !d.fechado || (nosDois && !fechadosOutro[d.data]))
  const algumEvento = diasEscolhidos.some((d) => d.eventos.length > 0)
  const eventosDoAno = todos.filter((d) => d.eventos.length > 0)
  const n = diasEscolhidos.length
  const nDias = `${n} ${n === 1 ? 'dia' : 'dias'}`

  async function fechar() {
    const motivoFinal = motivo.trim() || (n === 1 && diasEscolhidos[0].feriado) || null
    const pergunta = `Fechar ${nomesAlvo} ${n === 1 ? `a ${diaCurto(diasEscolhidos[0].data)}` : `em ${nDias}`}? A Agenda e as Aulas deixam de aceitar marcações ${n === 1 ? 'nesse dia' : 'nesses dias'}.`
    if (!(await confirmar(pergunta, { botao: 'Fechar' }))) return
    iniciar(async () => {
      const r = await fecharDiasDoAno({ estudioIds: alvos.map((e) => e.id), datas: escolhidos, motivo: motivoFinal })
      if ('error' in r) return setMensagem({ tipo: 'erro', texto: r.error })
      const ja: string[] = []
      if (r.marcacoes > 0) ja.push(`${r.marcacoes} ${r.marcacoes === 1 ? 'marcação na Agenda' : 'marcações na Agenda'}`)
      if (r.aulas > 0) ja.push(`${r.aulas} ${r.aulas === 1 ? 'aula' : 'aulas'}`)
      setMensagem({
        tipo: 'ok',
        texto:
          `${nomesAlvo}: ${nDias} ${n === 1 ? 'fechado' : 'fechados'}.` +
          (ja.length > 0 ? ` Já havia ${ja.join(' e ')} ${n === 1 ? 'nesse dia' : 'nesses dias'}: ficam como estão, desmarca-as se for preciso.` : ''),
      })
      limpar()
      router.refresh()
    })
  }

  async function reabrir() {
    if (!(await confirmar(`Reabrir ${nomesAlvo} ${n === 1 ? `a ${diaCurto(diasEscolhidos[0].data)}` : `em ${nDias}`}?`, { botao: 'Reabrir' }))) return
    iniciar(async () => {
      const r = await reabrirDiasDoAno({ estudioIds: alvos.map((e) => e.id), datas: escolhidos })
      if ('error' in r) return setMensagem({ tipo: 'erro', texto: r.error })
      setMensagem({ tipo: 'ok', texto: `${nomesAlvo}: ${nDias} ${n === 1 ? 'reaberto' : 'reabertos'}.` })
      limpar()
      router.refresh()
    })
  }

  // Evento do estúdio: só fica no mapa do ano (não fecha o estúdio).
  async function marcarEvento() {
    const titulo = motivo.trim()
    if (!titulo) return setMensagem({ tipo: 'erro', texto: 'Escreve o nome do evento (ex.: Jantar de Natal).' })
    iniciar(async () => {
      const r = await marcarEventoDoAno({ estudioIds: alvos.map((e) => e.id), datas: escolhidos, titulo })
      if ('error' in r) return setMensagem({ tipo: 'erro', texto: r.error })
      setMensagem({ tipo: 'ok', texto: `${titulo}: marcado ${n === 1 ? `a ${diaCurto(escolhidos[0])}` : `em ${nDias}`} (${nomesAlvo}).` })
      limpar()
      router.refresh()
    })
  }

  async function apagarEvento() {
    const nomes = [...new Set(diasEscolhidos.flatMap((d) => d.eventos))].join(', ')
    if (!(await confirmar(`Apagar ${nomes ? `"${nomes}"` : 'os eventos'} ${n === 1 ? `de ${diaCurto(diasEscolhidos[0].data)}` : `destes ${nDias}`} (${nomesAlvo})?`, { botao: 'Apagar' }))) return
    iniciar(async () => {
      const r = await apagarEventosDoAno({ estudioIds: alvos.map((e) => e.id), datas: escolhidos })
      if ('error' in r) return setMensagem({ tipo: 'erro', texto: r.error })
      setMensagem({ tipo: 'ok', texto: 'Evento apagado.' })
      limpar()
      router.refresh()
    })
  }

  function resumoEscolha(): string {
    if (n === 1) {
      const d = diasEscolhidos[0]
      const partes = [diaLongo(d)]
      if (d.feriado) partes.push(d.feriado)
      partes.push(d.fechado ? `fechado (${d.fechado})` : 'aberto')
      if (d.eventos.length > 0) partes.push(d.eventos.join(', '))
      if (d.ferias.length > 0) partes.push(`de férias: ${nomesFerias(d)}`)
      return partes.join(' · ')
    }
    const feriados = diasEscolhidos.filter((d) => d.feriado).length
    const fechados = diasEscolhidos.filter((d) => d.fechado).length
    const partes = [`${nDias} escolhidos (${diaCurto(escolhidos[0])} a ${diaCurto(escolhidos[escolhidos.length - 1])})`]
    if (feriados > 0) partes.push(`${feriados} ${feriados === 1 ? 'feriado' : 'feriados'}`)
    if (fechados > 0) partes.push(`${fechados} já ${fechados === 1 ? 'fechado' : 'fechados'}`)
    return partes.join(' · ')
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-1.5">
        {pessoas.length > 0 && (
          <>
            <span className="mr-1 text-xs font-medium text-muted">Férias de</span>
            {[{ id: null as string | null, nome: 'Toda a equipa' }, ...pessoas.map(([id, nome]) => ({ id: id as string | null, nome }))].map((p) => (
              <button
                key={p.id ?? 'todos'}
                type="button"
                onClick={() => setPessoa(p.id)}
                aria-pressed={pessoa === p.id}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  pessoa === p.id ? 'bg-foreground text-background' : 'border border-border-subtle bg-surface text-foreground hover:bg-foreground/[.05]'
                }`}
              >
                {p.id && (
                  <span className={`mr-1.5 text-[10px] font-bold ${pessoa === p.id ? 'opacity-70' : 'text-muted'}`}>{iniciais.get(p.id)}</span>
                )}
                {p.nome}
              </button>
            ))}
          </>
        )}
        {feriadosPorFechar.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setMensagem(null)
              setEscolhidos(feriadosPorFechar)
              setMotivo('Feriado')
            }}
            className="ml-auto rounded-full border border-border-subtle bg-surface px-3 py-1 text-xs font-semibold text-foreground hover:bg-foreground/[.05]"
          >
            Escolher os feriados por fechar ({feriadosPorFechar.length})
          </button>
        )}
      </div>

      {mensagem && (
        <p
          className={`mt-3 rounded-md px-3 py-2 text-sm ${
            mensagem.tipo === 'ok' ? 'bg-foreground/[.06] text-foreground' : 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300'
          }`}
        >
          {mensagem.texto}
        </p>
      )}

      <div className="mt-3 overflow-x-auto rounded-xl border border-border-subtle bg-surface shadow-card">
        <table className="w-full min-w-[1040px] table-fixed border-collapse select-none text-center">
          <colgroup>
            <col className="w-12" />
            {COLUNAS.map((c) => (
              <col key={c} />
            ))}
          </colgroup>
          <thead>
            <tr className="border-b border-border-subtle">
              <th className="sticky left-0 z-10 bg-surface" />
              {COLUNAS.map((c) => (
                <th
                  key={c}
                  scope="col"
                  className={`py-1.5 text-[11px] font-semibold ${c % 7 >= 5 ? 'bg-foreground/[.06] text-foreground' : 'text-muted'}`}
                >
                  {LETRA_COLUNA(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {meses.map((m) => {
              const inicio = (m.dias[0].semana + 6) % 7
              return (
                <tr key={m.mes} className="border-b border-border-subtle/70 last:border-0">
                  <th scope="row" className="sticky left-0 z-10 bg-surface px-2 text-left text-xs font-semibold text-foreground">
                    {m.nome.slice(0, 3)}
                  </th>
                  {COLUNAS.map((c) => {
                    const d = m.dias[c - inicio]
                    if (!d) return <td key={c} className="border-l border-border-subtle/30 bg-foreground/[.045]" />
                    const sel = escolhidosSet.has(d.data)
                    const ferias = pessoa ? d.ferias.filter((p) => p.perfilId === pessoa) : d.ferias
                    const aprovados = ferias.filter((p) => p.estado === 'Aprovado').length
                    const deFerias = ferias.length > 0 && !d.fechado
                    const fundo = d.fechado
                      ? 'bg-foreground text-background'
                      : d.feriado
                        ? 'bg-brand/30 text-foreground'
                        : deFerias && aprovados > 0
                          ? 'bg-slate-500/25 text-foreground'
                          : d.eventos.length > 0
                            ? 'bg-[#8e7cc3]/30 text-foreground'
                          : d.fimDeSemana
                            ? 'bg-foreground/[.06] text-muted'
                            : 'text-foreground/80 hover:bg-foreground/[.04]'
                    const marca =
                      ferias.length === 0 ? null : ferias.length === 1 ? iniciais.get(ferias[0].perfilId) : String(ferias.length)
                    return (
                      <td key={c} className="border-l border-border-subtle/50 p-0">
                        <button
                          type="button"
                          title={tituloDia(d)}
                          aria-label={tituloDia(d)}
                          aria-pressed={sel}
                          onClick={(e) => escolher(d, e.shiftKey)}
                          className={`relative flex h-10 w-full flex-col items-center justify-center gap-0.5 leading-none ${fundo} ${
                            sel ? 'outline outline-2 -outline-offset-2 outline-brand' : ''
                          } ${ferias.length > 0 && aprovados === 0 ? 'outline-1 -outline-offset-4 outline-dashed outline-slate-500' : ''}`}
                        >
                          {d.eventos.length > 0 && (
                            <span className="absolute top-0.5 right-0.5 h-1.5 w-1.5 rounded-full bg-[#8e7cc3] ring-1 ring-surface" />
                          )}
                          <span
                            className={`text-[11px] font-semibold tabular-nums ${
                              d.data === hoje ? 'rounded-full bg-brand px-1 text-black' : ''
                            }`}
                          >
                            {Number(d.data.slice(8, 10))}
                          </span>
                          {marca ? (
                            <span className={`text-[8px] font-bold tracking-tight ${ferias.length > 1 ? 'rounded-full bg-foreground/80 px-1 text-background' : ''}`}>
                              {marca}
                            </span>
                          ) : (
                            <span className="h-2" />
                          )}
                        </button>
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-foreground/[.08]" /> Fim de semana</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-brand/40" /> Feriado</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-foreground" /> Estúdio fechado</span>
        <span className="inline-flex items-center gap-1.5"><span className="relative h-3 w-3 rounded-sm bg-[#8e7cc3]/25"><span className="absolute top-0 right-0 h-1.5 w-1.5 rounded-full bg-[#8e7cc3]" /></span> Evento do estúdio</span>
        <span className="inline-flex items-center gap-1.5"><span className="rounded-sm bg-slate-500/25 px-1 text-[9px] font-bold text-foreground">RC</span> De férias (iniciais)</span>
        <span className="inline-flex items-center gap-1.5"><span className="rounded-full bg-foreground/80 px-1 text-[9px] font-bold text-background">2</span> Várias pessoas</span>
        <span className="inline-flex items-center gap-1.5"><span className="rounded-sm border border-dashed border-slate-500 px-1 text-[9px] font-bold">RC</span> Por aprovar</span>
        <span>Toca nos dias para os escolher; com Shift escolhes um intervalo.</span>
      </div>

      {eventosDoAno.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {eventosDoAno.flatMap((d) =>
            d.eventos.map((t) => (
              <li key={`${d.data}-${t}`}>
                <button
                  type="button"
                  onClick={() => {
                    setMensagem(null)
                    setEscolhidos([d.data])
                    ultimo.current = d.data
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#8e7cc3]/15 px-2.5 py-1 text-xs text-foreground hover:bg-[#8e7cc3]/25"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#8e7cc3]" />
                  <span className="font-semibold tabular-nums">{diaCurto(d.data)}</span> {t}
                </button>
              </li>
            ))
          )}
        </ul>
      )}

      {n > 0 && (
        <div className="sticky bottom-3 z-20 mt-3 rounded-2xl border border-border-subtle bg-surface/95 p-3 shadow-lg backdrop-blur">
          <p className="text-sm font-medium text-foreground">{resumoEscolha()}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                maxLength={120}
                placeholder="Nome (ex.: Jantar de Natal) ou motivo do fecho"
                aria-label="Nome do evento ou motivo do fecho"
                className="min-w-0 flex-1 rounded-lg border border-border-subtle bg-background px-3 py-1.5 text-sm text-foreground sm:max-w-xs"
              />
            {outro && (
              <label className="inline-flex items-center gap-1.5 text-sm text-foreground">
                <input type="checkbox" checked={nosDois} onChange={(e) => setNosDois(e.target.checked)} className="h-4 w-4 accent-[var(--color-brand)]" />
                Também em {outro.nome}
              </label>
            )}
            <div className="ml-auto flex flex-wrap gap-2">
              <button
                type="button"
                onClick={marcarEvento}
                disabled={aGravar}
                className="rounded-full bg-[#8e7cc3] px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                Marcar evento
              </button>
              {algumEvento && (
                <button
                  type="button"
                  onClick={apagarEvento}
                  disabled={aGravar}
                  className="rounded-full border border-border-strong px-4 py-1.5 text-sm font-semibold text-foreground disabled:opacity-50"
                >
                  Apagar evento
                </button>
              )}
              {algumAberto && (
                <button
                  type="button"
                  onClick={fechar}
                  disabled={aGravar}
                  className="rounded-full bg-foreground px-4 py-1.5 text-sm font-semibold text-background disabled:opacity-50"
                >
                  {aGravar ? 'A gravar…' : 'Fechar o estúdio'}
                </button>
              )}
              {algumFechado && (
                <button
                  type="button"
                  onClick={reabrir}
                  disabled={aGravar}
                  className="rounded-full border border-border-strong px-4 py-1.5 text-sm font-semibold text-foreground disabled:opacity-50"
                >
                  Reabrir
                </button>
              )}
              <button type="button" onClick={limpar} className="rounded-full px-3 py-1.5 text-sm text-muted hover:text-foreground">
                Limpar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
