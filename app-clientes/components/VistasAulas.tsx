'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import ListaDias, { type DiaDeAulas } from '@/components/ListaDias'
import { diaDoMes, nomeMes, somarDias, tituloDia } from '@/lib/datas'

// "Reservar aula" vista de três formas, à escolha de cada pessoa (pedido
// do Rafael, 22 dez 2026): Lista (a de sempre), Semana e Mês. Na semana
// e no mês, toca-se num dia e os cartões das aulas desse dia aparecem por
// baixo (os mesmos cartões da lista, com o botão de reservar). A escolha
// fica guardada neste telemóvel.

export type EstadoResumo = 'reservada' | 'livre' | 'cheia' | 'breve' | 'cancelada'
export type AulaResumo = { id: string; data: string; hora: string; servico: string; estado: EstadoResumo }

type Vista = 'lista' | 'semana' | 'mes'
const CHAVE = 'rc-vista-aulas'
const LETRAS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D']
const DIAS_CURTOS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']

// Segunda-feira = 0 … domingo = 6.
function diaDaSemana(dia: string): number {
  return (new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7
}
const inicioDaSemana = (dia: string) => somarDias(dia, -diaDaSemana(dia))

// Cor de cada serviço, a mesma da Agenda da gestão.
function corServico(servico: string): string {
  return /pilates/i.test(servico) ? '#d946ef' : '#0ea5e9'
}
const sigla = (servico: string) =>
  servico
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

export default function VistasAulas({
  aulas,
  cartoes,
  hoje,
}: {
  aulas: AulaResumo[]
  cartoes: Record<string, ReactNode>
  hoje: string
}) {
  const [vista, setVista] = useState<Vista>('lista')
  useEffect(() => {
    try {
      const v = window.localStorage.getItem(CHAVE)
      // eslint-disable-next-line react-hooks/set-state-in-effect -- preferência deste telemóvel, só existe no browser
      if (v === 'semana' || v === 'mes') setVista(v)
    } catch {}
  }, [])
  function escolher(v: Vista) {
    setVista(v)
    try {
      window.localStorage.setItem(CHAVE, v)
    } catch {}
  }

  const porDia = useMemo(() => {
    const m = new Map<string, AulaResumo[]>()
    for (const a of aulas) m.set(a.data, [...(m.get(a.data) ?? []), a])
    return m
  }, [aulas])
  const primeiroComAulas = aulas.find((a) => a.data >= hoje)?.data ?? hoje
  const [escolhido, setEscolhido] = useState(primeiroComAulas)
  const [semana, setSemana] = useState(inicioDaSemana(primeiroComAulas))
  const [mes, setMes] = useState(primeiroComAulas.slice(0, 7))
  const ultimo = aulas.length > 0 ? aulas[aulas.length - 1].data : hoje
  const servicos = [...new Set(aulas.map((a) => a.servico))]

  const doDia = porDia.get(escolhido) ?? []
  const dias = useMemo<DiaDeAulas[]>(
    () => [...porDia].map(([dia, lista]) => ({ dia, ids: lista.map((a) => a.id), reservada: lista.some((a) => a.estado === 'reservada') })),
    [porDia]
  )

  return (
    <>
      <div className="mt-2.5 flex rounded-xl bg-soft p-1" role="group" aria-label="Forma de ver as aulas">
        {(
          [
            ['lista', 'Lista'],
            ['semana', 'Semana'],
            ['mes', 'Mês'],
          ] as const
        ).map(([v, rotulo]) => (
          <button
            key={v}
            type="button"
            aria-pressed={vista === v}
            onClick={() => escolher(v)}
            className={`h-9 flex-1 rounded-lg text-sm font-semibold transition-colors ${
              vista === v ? 'bg-surface text-foreground shadow-card' : 'text-muted active:text-foreground'
            }`}
          >
            {rotulo}
          </button>
        ))}
      </div>

      {vista === 'lista' && <ListaDias dias={dias} hoje={hoje} cartoes={cartoes} />}

      {vista !== 'lista' && (
        <>
          <div className="mt-4 rounded-2xl bg-surface p-3 shadow-card ring-1 ring-border">
            {vista === 'semana' ? (
              <Semana
                inicio={semana}
                hoje={hoje}
                escolhido={escolhido}
                porDia={porDia}
                podeAntes={semana > inicioDaSemana(hoje)}
                podeDepois={somarDias(semana, 7) <= ultimo}
                mudar={(n) => setSemana(somarDias(semana, n * 7))}
                escolher={setEscolhido}
              />
            ) : (
              <Mes
                mes={mes}
                hoje={hoje}
                escolhido={escolhido}
                porDia={porDia}
                podeAntes={mes > hoje.slice(0, 7)}
                podeDepois={mes < ultimo.slice(0, 7)}
                mudar={(n) => setMes(somarMes(mes, n))}
                escolher={setEscolhido}
              />
            )}
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-[0.7rem] text-muted">
              {servicos.map((s) => (
                <span key={s} className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full" style={{ background: corServico(s) }} /> {s}
                </span>
              ))}
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> Reservada
              </span>
            </div>
          </div>

          <section className="pt-5">
            <h3 className="mb-2.5 px-1 text-[0.8rem] font-semibold tracking-[0.08em] text-muted uppercase">{tituloDia(escolhido, hoje)}</h3>
            {doDia.length > 0 ? (
              <ul className="space-y-3">{doDia.map((a) => cartoes[a.id])}</ul>
            ) : (
              <p className="rounded-2xl bg-surface px-4 py-5 text-center text-sm text-muted ring-1 ring-border">Sem aulas neste dia.</p>
            )}
          </section>
        </>
      )}
    </>
  )
}

function somarMes(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number)
  const d = new Date(Date.UTC(a, m - 1 + n, 1))
  return d.toISOString().slice(0, 7)
}

function Cabecalho({ titulo, podeAntes, podeDepois, mudar }: { titulo: string; podeAntes: boolean; podeDepois: boolean; mudar: (n: number) => void }) {
  return (
    <div className="mb-2 flex items-center justify-between px-1">
      <button type="button" onClick={() => mudar(-1)} disabled={!podeAntes} aria-label="Anterior" className="grid h-11 w-11 place-items-center rounded-full text-foreground active:bg-soft disabled:opacity-25">
        <ChevronLeft className="h-5 w-5" />
      </button>
      <p className="text-[0.95rem] font-semibold capitalize">{titulo}</p>
      <button type="button" onClick={() => mudar(1)} disabled={!podeDepois} aria-label="Seguinte" className="grid h-11 w-11 place-items-center rounded-full text-foreground active:bg-soft disabled:opacity-25">
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  )
}

type PropsGrelha = {
  hoje: string
  escolhido: string
  porDia: Map<string, AulaResumo[]>
  podeAntes: boolean
  podeDepois: boolean
  mudar: (n: number) => void
  escolher: (dia: string) => void
}

function Semana({ inicio, ...p }: PropsGrelha & { inicio: string }) {
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(inicio, i))
  const fim = dias[6]
  const titulo = `${diaDoMes(inicio)}${inicio.slice(5, 7) !== fim.slice(5, 7) ? ` ${nomeMes(inicio.slice(0, 7)).split(' ')[0].slice(0, 3)}` : ''} – ${diaDoMes(fim)} ${nomeMes(fim.slice(0, 7)).split(' ')[0].slice(0, 3)}`
  return (
    <>
      <Cabecalho titulo={titulo} podeAntes={p.podeAntes} podeDepois={p.podeDepois} mudar={p.mudar} />
      <div className="grid grid-cols-7 gap-1">
        {dias.map((d, i) => {
          const aulas = p.porDia.get(d) ?? []
          const passado = d < p.hoje
          const sel = d === p.escolhido
          return (
            <button
              key={d}
              type="button"
              onClick={() => p.escolher(d)}
              disabled={passado}
              aria-pressed={sel}
              aria-label={`${tituloDia(d, p.hoje)}: ${aulas.length === 0 ? 'sem aulas' : `${aulas.length} ${aulas.length === 1 ? 'aula' : 'aulas'}`}`}
              className={`flex min-h-[7.5rem] flex-col items-stretch gap-1 rounded-xl p-1 pt-1.5 transition-colors ${
                sel ? 'bg-ink/[.06] ring-2 ring-ink dark:bg-white/10' : 'active:bg-soft'
              } ${passado ? 'opacity-35' : ''}`}
            >
              <span className="text-center text-[0.65rem] font-semibold tracking-wide text-muted uppercase">{DIAS_CURTOS[i]}</span>
              <span
                className={`mx-auto grid h-7 w-7 place-items-center rounded-full text-sm font-bold tabular-nums ${
                  d === p.hoje ? 'bg-ink text-on-ink' : 'text-foreground'
                }`}
              >
                {diaDoMes(d)}
              </span>
              {aulas.map((a) => (
                <span
                  key={a.id}
                  className={`rounded-md px-0.5 py-1 text-center text-[0.62rem] leading-none font-semibold tabular-nums ${
                    a.estado === 'cancelada' ? 'line-through opacity-50' : a.estado === 'cheia' ? 'opacity-55' : ''
                  } ${a.estado === 'reservada' ? 'ring-2 ring-emerald-500' : ''}`}
                  style={{
                    background: a.estado === 'reservada' ? 'color-mix(in srgb, #10b981 30%, transparent)' : `color-mix(in srgb, ${corServico(a.servico)} 18%, transparent)`,
                    boxShadow: `inset 0 2px 0 ${corServico(a.servico)}`,
                  }}
                >
                  {a.hora.slice(0, 5)}
                  <span className="mt-0.5 block text-[0.55rem] font-bold opacity-70">{sigla(a.servico)}</span>
                </span>
              ))}
            </button>
          )
        })}
      </div>
    </>
  )
}

function Mes({ mes, ...p }: PropsGrelha & { mes: string }) {
  const primeiro = `${mes}-01`
  const vazios = diaDaSemana(primeiro)
  const [a, m] = mes.split('-').map(Number)
  const nDias = new Date(Date.UTC(a, m, 0)).getUTCDate()
  const dias = Array.from({ length: nDias }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`)
  return (
    <>
      <Cabecalho titulo={nomeMes(mes)} podeAntes={p.podeAntes} podeDepois={p.podeDepois} mudar={p.mudar} />
      <div className="grid grid-cols-7 gap-1 text-center">
        {LETRAS.map((l, i) => (
          <span key={i} className="pb-1 text-[0.65rem] font-semibold text-muted">
            {l}
          </span>
        ))}
        {Array.from({ length: vazios }, (_, i) => (
          <span key={`v${i}`} />
        ))}
        {dias.map((d) => {
          const aulas = p.porDia.get(d) ?? []
          const passado = d < p.hoje
          const sel = d === p.escolhido
          const reservada = aulas.some((x) => x.estado === 'reservada')
          const cores = [...new Set(aulas.filter((x) => x.estado !== 'cancelada').map((x) => corServico(x.servico)))]
          return (
            <button
              key={d}
              type="button"
              onClick={() => p.escolher(d)}
              disabled={passado}
              aria-pressed={sel}
              aria-label={`${tituloDia(d, p.hoje)}: ${aulas.length === 0 ? 'sem aulas' : `${aulas.length} ${aulas.length === 1 ? 'aula' : 'aulas'}`}${reservada ? ', com reserva' : ''}`}
              className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-xl transition-colors ${
                sel ? 'bg-ink text-on-ink' : d === p.hoje ? 'ring-2 ring-ink' : aulas.length > 0 ? 'bg-soft active:bg-soft/70' : ''
              } ${passado ? 'opacity-30' : ''}`}
            >
              <span className={`text-[0.95rem] tabular-nums ${aulas.length > 0 ? 'font-bold' : 'font-medium text-muted'} ${sel ? '!text-on-ink' : ''}`}>{diaDoMes(d)}</span>
              <span className="flex h-1.5 items-center gap-0.5">
                {reservada && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
                {!reservada && cores.map((c) => <span key={c} className="h-1.5 w-1.5 rounded-full" style={{ background: c }} />)}
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}
