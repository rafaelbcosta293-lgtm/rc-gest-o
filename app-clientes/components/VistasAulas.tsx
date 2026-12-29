'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import Pastilha from '@/components/Pastilha'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import ListaDias, { type DiaDeAulas } from '@/components/ListaDias'
import { diaDoMes, nomeMes, somarDias, tituloDia } from '@/lib/datas'
import { corDoServico as corServico } from '@/components/ui'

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

// Cor de cada serviço: só da paleta da marca (components/ui.tsx). A cor
// diz o serviço; a reservada vai em salva com ✓.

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
    setSentido(0)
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
  // Para que lado se mudou de semana ou de mês (o calendário novo entra desse lado).
  const [sentido, setSentido] = useState(0)
  const ultimo = aulas.length > 0 ? aulas[aulas.length - 1].data : hoje
  const servicos = [...new Set(aulas.map((a) => a.servico))]

  const doDia = porDia.get(escolhido) ?? []
  const dias = useMemo<DiaDeAulas[]>(
    () => [...porDia].map(([dia, lista]) => ({ dia, ids: lista.map((a) => a.id), reservada: lista.some((a) => a.estado === 'reservada') })),
    [porDia]
  )

  return (
    <>
      <div className="segmentado mt-2.5 flex" role="group" aria-label="Forma de ver as aulas">
        <Pastilha />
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
            data-pastilha-item
            data-ativo={vista === v}
            onClick={() => escolher(v)}
            className="segmentado-opcao flex-1"
          >
            {rotulo}
          </button>
        ))}
      </div>

      {vista === 'lista' && <ListaDias dias={dias} hoje={hoje} cartoes={cartoes} />}

      {vista !== 'lista' && (
        <>
          <div className="mt-4">
            {vista === 'semana' ? (
              <Semana
                inicio={semana}
                hoje={hoje}
                escolhido={escolhido}
                porDia={porDia}
                podeAntes={semana > inicioDaSemana(hoje)}
                podeDepois={somarDias(semana, 7) <= ultimo}
                sentido={sentido}
                mudar={(n) => {
                  setSentido(n)
                  setSemana(somarDias(semana, n * 7))
                }}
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
                sentido={sentido}
                mudar={(n) => {
                  setSentido(n)
                  setMes(somarMes(mes, n))
                }}
                escolher={setEscolhido}
              />
            )}
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-xs text-muted">
              {servicos.map((s) => (
                <span key={s} className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full" style={{ background: corServico(s) }} /> {s}
                </span>
              ))}
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-ok" /> Reservada
              </span>
            </div>
          </div>

          <section className="pt-5">
            <h3 className="mb-2 px-1 text-[0.8rem] font-semibold tracking-[0.1em] text-label uppercase">{tituloDia(escolhido, hoje)}</h3>
            {doDia.length > 0 ? (
              <ul className="cartao divide-y divide-border/60 overflow-hidden rounded-[18px]">{doDia.map((a) => cartoes[a.id])}</ul>
            ) : (
              <p className="py-6 text-center text-sm text-muted">Sem aulas neste dia.</p>
            )}
          </section>
        </>
      )}
    </>
  )
}

// Classe de entrada do calendário conforme o sentido (nada no primeiro desenho).
const entrada = (sentido: number) => (sentido > 0 ? 'rc-vem-direita' : sentido < 0 ? 'rc-vem-esquerda' : '')

function somarMes(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number)
  const d = new Date(Date.UTC(a, m - 1 + n, 1))
  return d.toISOString().slice(0, 7)
}

function Cabecalho({ titulo, podeAntes, podeDepois, mudar }: { titulo: string; podeAntes: boolean; podeDepois: boolean; mudar: (n: number) => void }) {
  return (
    <div className="mb-2 flex items-center justify-between px-1">
      <button type="button" onClick={() => mudar(-1)} disabled={!podeAntes} aria-label="Anterior" className="botao-icone text-foreground active:bg-soft disabled:opacity-25">
        <ChevronLeft className="h-5 w-5" />
      </button>
      <p className="text-[0.95rem] font-semibold capitalize">{titulo}</p>
      <button type="button" onClick={() => mudar(1)} disabled={!podeDepois} aria-label="Seguinte" className="botao-icone text-foreground active:bg-soft disabled:opacity-25">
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
  sentido: number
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
      <div key={inicio} className={`grid grid-cols-7 gap-1 ${entrada(p.sentido)}`}>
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
              className={`flex min-h-[6.5rem] flex-col items-stretch gap-1 rounded-xl p-1 pt-1.5 transition-[background-color,box-shadow,transform] duration-200 active:scale-[.96] ${
                sel ? 'bg-brand/15 ring-1 ring-brand-strong/60' : 'active:bg-soft'
              } ${passado ? 'opacity-35' : ''}`}
            >
              <span className="text-center text-[0.7rem] font-semibold tracking-wide text-muted uppercase">{DIAS_CURTOS[i]}</span>
              <span
                className={`mx-auto grid h-7 w-7 place-items-center rounded-full text-sm font-semibold tabular-nums ${
                  d === p.hoje ? 'bg-ink text-on-ink' : 'text-foreground'
                }`}
              >
                {diaDoMes(d)}
              </span>
              {aulas.map((a) => (
                <span
                  key={a.id}
                  className={`rounded-md py-1 text-center text-[0.72rem] leading-none font-semibold tracking-[-0.02em] tabular-nums ${
                    a.estado === 'cancelada' ? 'line-through opacity-50' : a.estado === 'cheia' ? 'opacity-55' : ''
                  } ${a.estado === 'reservada' ? 'bg-ok text-[var(--sobre-ok)]' : ''}`}
                  style={
                    a.estado === 'reservada'
                      ? undefined
                      : { background: `color-mix(in srgb, ${corServico(a.servico)} 20%, transparent)`, boxShadow: `inset 0 2px 0 ${corServico(a.servico)}` }
                  }
                >
                  {a.hora.slice(0, 5)}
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
      <div key={mes} className={`grid grid-cols-7 gap-1 text-center ${entrada(p.sentido)}`}>
        {LETRAS.map((l, i) => (
          <span key={i} className="pb-1 text-[0.7rem] font-semibold text-muted">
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
              className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-xl transition-[background-color,box-shadow,transform] duration-200 active:scale-[.96] ${
                sel ? 'bg-ink text-on-ink' : d === p.hoje ? 'ring-1 ring-brand-strong' : aulas.length > 0 ? 'bg-[var(--botao-sec)] active:bg-soft' : ''
              } ${passado ? 'opacity-30' : ''}`}
            >
              <span className={`text-[0.95rem] tabular-nums ${aulas.length > 0 ? 'font-semibold' : 'font-medium text-muted'} ${sel ? '!text-on-ink' : d === p.hoje ? 'text-brand-ink' : ''}`}>{diaDoMes(d)}</span>
              <span className="flex h-1.5 items-center gap-0.5">
                {reservada && <span className="h-1.5 w-1.5 rounded-full bg-ok" />}
                {!reservada && cores.map((c) => <span key={c} className="h-1.5 w-1.5 rounded-full" style={{ background: c }} />)}
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}
