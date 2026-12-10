'use client'

import { useSyncExternalStore } from 'react'
import { BLOCOS_HORARIO, DIAS_SEMANA, chaveSlot } from '@/lib/data/horarios'
import type { CorPt } from './GrelhaHorarios'

// Os Horários no telemóvel. A grelha de 7 dias não cabe num ecrã
// estreito (cada bloco ficava com 30 e poucos píxeis e os nomes
// cortados), por isso aqui vê-se um dia de cada vez, com os blocos
// seguidos de quem lá está juntos numa só linha ("07:00–13:00"), ou a
// semana inteira pessoa a pessoa.

const CINZA_OMISSAO: CorPt = { bg: '#F2F5FA', tx: '#6B7688' }
const corDe = (corPorPt: Record<string, CorPt> | undefined, id: string) => corPorPt?.[id] ?? CINZA_OMISSAO
const porNome = (a: string, b: string) => a.localeCompare(b, 'pt')
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
const fmtHoras = (h: number) => (h === 0 ? '–' : `${String(h).replace('.', ',')}h`)

type IdsEm = (chave: string) => string[]

// O dia escolhido fica guardado por semana e fora dos componentes, para
// as grelhas dos dois estúdios na mesma página andarem juntas: escolher
// "Qua" numa mostra a quarta-feira nas duas.
const diaPorSemana = new Map<string, number>()
let vistaAtual: 'dia' | 'semana' = 'dia'
const ouvintes = new Set<() => void>()
const subscrever = (f: () => void) => {
  ouvintes.add(f)
  return () => {
    ouvintes.delete(f)
  }
}
const avisar = () => ouvintes.forEach((f) => f())

// Índice (0 = segunda) do dia que se está a ver. Por omissão, hoje — ou
// segunda-feira, quando a semana aberta não é a de hoje.
export function useDiaEscolhido(dias: string[], hoje?: string): [number, (i: number) => void] {
  const semana = dias[0]
  const guardado = useSyncExternalStore(
    subscrever,
    () => diaPorSemana.get(semana) ?? -1,
    () => -1
  )
  const deHoje = hoje ? dias.indexOf(hoje) : -1
  const indice = guardado >= 0 ? guardado : Math.max(deHoje, 0)
  return [
    indice,
    (i) => {
      diaPorSemana.set(semana, i)
      avisar()
    },
  ]
}

export function useVistaHorario(): ['dia' | 'semana', (v: 'dia' | 'semana') => void] {
  const vista = useSyncExternalStore(
    subscrever,
    () => vistaAtual,
    () => 'dia' as const
  )
  return [
    vista,
    (v) => {
      vistaAtual = v
      avisar()
    },
  ]
}

export function EscolhaVista({ vista, aoMudar }: { vista: 'dia' | 'semana'; aoMudar: (v: 'dia' | 'semana') => void }) {
  return (
    <div className="barra-segmento w-full">
      {(['dia', 'semana'] as const).map((v) => (
        <button key={v} type="button" aria-pressed={vista === v} onClick={() => aoMudar(v)} className="barra-item h-9 flex-1">
          {v === 'dia' ? 'Por dia' : 'Por pessoa'}
        </button>
      ))}
    </div>
  )
}

// Os sete dias da semana, à largura do ecrã. O ponto por baixo do número
// diz que há alguém marcado nesse dia.
export function SeletorDia({
  dias,
  indice,
  aoEscolher,
  hoje,
  comTurnos,
}: {
  dias: string[]
  indice: number
  aoEscolher: (i: number) => void
  hoje?: string
  comTurnos: boolean[]
}) {
  return (
    <div className="grid grid-cols-7 gap-1">
      {dias.map((d, i) => {
        const ativo = i === indice
        const eHoje = d === hoje
        return (
          <button
            key={d}
            type="button"
            aria-pressed={ativo}
            aria-label={`${DIAS_SEMANA[i]}, dia ${Number(d.slice(8))}${eHoje ? ' (hoje)' : ''}`}
            onClick={() => aoEscolher(i)}
            className={`flex h-[3.75rem] flex-col items-center justify-center gap-0.5 rounded-xl border transition-colors ${
              ativo ? 'border-brand bg-brand text-black' : 'border-border-subtle bg-surface text-foreground'
            }`}
          >
            <span className={`text-[11px] font-medium leading-none ${ativo ? 'text-black/70' : 'text-muted'}`}>
              {DIAS_SEMANA[i].slice(0, 3)}
            </span>
            <span
              className={`text-[17px] font-semibold leading-none tabular-nums ${
                eHoje && !ativo ? 'rounded-full px-1.5 py-0.5 ring-2 ring-brand' : 'py-0.5'
              }`}
            >
              {Number(d.slice(8))}
            </span>
            <span
              className={`h-1 w-1 rounded-full ${comTurnos[i] ? (ativo ? 'bg-black/60' : 'bg-foreground/40') : 'bg-transparent'}`}
            />
          </button>
        )
      })}
    </div>
  )
}

// Quais dos sete dias têm alguém marcado.
export function diasComTurnos(dias: string[], idsEm: IdsEm): boolean[] {
  return dias.map((d) => BLOCOS_HORARIO.some((b) => idsEm(chaveSlot(d, b.hora, b.minuto)).length > 0))
}

// Em "Horários" (consulta), a escolha da vista e do dia aparece uma só
// vez no cimo da página e vale para todos os estúdios mostrados.
export function ControlosHorarioTelemovel({
  dias,
  hoje,
  comTurnos,
}: {
  dias: string[]
  hoje?: string
  comTurnos: boolean[]
}) {
  const [indice, escolherDia] = useDiaEscolhido(dias, hoje)
  const [vista, mudarVista] = useVistaHorario()
  return (
    <div className="flex flex-col gap-3 sm:hidden">
      <EscolhaVista vista={vista} aoMudar={mudarVista} />
      {vista === 'dia' && (
        <>
          <SeletorDia dias={dias} indice={indice} aoEscolher={escolherDia} hoje={hoje} comTurnos={comTurnos} />
          <p className="px-0.5 text-[15px] font-semibold text-foreground">{nomeDoDia(dias, indice)}</p>
        </>
      )}
    </div>
  )
}

// O nome com a cor da pessoa. A letra é a cor dela escurecida: com a cor
// tal e qual, alguns nomes (o castanho, o âmbar) liam-se mal.
function Pessoa({ nome, cor, curto = false }: { nome: string; cor: CorPt; curto?: boolean }) {
  return (
    <span
      className="inline-flex max-w-full items-center rounded-md px-2 py-1 text-[13px] font-medium leading-tight"
      style={{ background: cor.bg, color: `color-mix(in srgb, ${cor.tx} 62%, black)` }}
    >
      <span className="truncate">{curto ? nome.trim().split(/\s+/)[0] : nome}</span>
    </span>
  )
}

type Segmento = { inicio: number; fim: number; ids: string[] }

// Junta os blocos seguidos com as mesmas pessoas. As horas vazias antes
// do primeiro turno e depois do último não entram; as do meio ficam,
// para se ver que o estúdio está sem ninguém.
function segmentosDoDia(dia: string, idsEm: IdsEm): Segmento[] {
  const segmentos: (Segmento & { marca: string })[] = []
  for (const b of BLOCOS_HORARIO) {
    const ids = [...idsEm(chaveSlot(dia, b.hora, b.minuto))].sort()
    const marca = ids.join(',')
    const inicio = b.hora * 60 + b.minuto
    const ultimo = segmentos[segmentos.length - 1]
    if (ultimo && ultimo.fim === inicio && ultimo.marca === marca) ultimo.fim = inicio + 30
    else segmentos.push({ inicio, fim: inicio + 30, ids, marca })
  }
  while (segmentos.length > 0 && segmentos[0].ids.length === 0) segmentos.shift()
  while (segmentos.length > 0 && segmentos[segmentos.length - 1].ids.length === 0) segmentos.pop()
  return segmentos
}

// Os turnos de cada pessoa em cada dia ("07:00–13:00"), com os blocos
// seguidos juntos.
function turnosPorPessoa(dias: string[], idsEm: IdsEm): Map<string, { inicio: number; fim: number }[][]> {
  const mapa = new Map<string, { inicio: number; fim: number }[][]>()
  dias.forEach((dia, i) => {
    for (const b of BLOCOS_HORARIO) {
      const inicio = b.hora * 60 + b.minuto
      for (const id of idsEm(chaveSlot(dia, b.hora, b.minuto))) {
        const semana = mapa.get(id) ?? dias.map(() => [])
        const turnos = semana[i]
        const ultimo = turnos[turnos.length - 1]
        if (ultimo && ultimo.fim === inicio) ultimo.fim = inicio + 30
        else turnos.push({ inicio, fim: inicio + 30 })
        mapa.set(id, semana)
      }
    }
  })
  return mapa
}

const cartao = 'overflow-hidden rounded-xl border border-border-subtle bg-surface'

// Um dia, de cima para baixo: a que horas e quem.
export function DiaSoLeitura({
  dia,
  idsEm,
  nomes,
  corPorPt,
}: {
  dia: string
  idsEm: IdsEm
  nomes: Map<string, string>
  corPorPt?: Record<string, CorPt>
}) {
  const segmentos = segmentosDoDia(dia, idsEm)
  if (segmentos.length === 0) {
    return <p className={`${cartao} px-4 py-6 text-center text-sm text-muted`}>Sem turnos neste dia.</p>
  }
  return (
    <ul className={`${cartao} divide-y divide-border-subtle`}>
      {segmentos.map((s) => (
        <li key={s.inicio} className="flex items-start gap-3 px-3.5 py-3">
          <span
            className={`w-[5.5rem] shrink-0 pt-1 text-[13px] font-semibold tabular-nums ${
              s.ids.length === 0 ? 'text-muted' : 'text-foreground'
            }`}
          >
            {hhmm(s.inicio)}–{hhmm(s.fim)}
          </span>
          {s.ids.length === 0 ? (
            <span className="pt-1 text-[13px] text-muted">Ninguém</span>
          ) : (
            <span className="flex min-w-0 flex-1 flex-wrap gap-1.5">
              {[...s.ids]
                .sort((a, b) => porNome(nomes.get(a) ?? '', nomes.get(b) ?? ''))
                .map((id) => (
                  <Pessoa key={id} nome={nomes.get(id) ?? '—'} cor={corDe(corPorPt, id)} />
                ))}
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

// A semana pessoa a pessoa: em que dias trabalha e a que horas.
export function SemanaPorPessoa({
  dias,
  idsEm,
  nomes,
  corPorPt,
  hoje,
}: {
  dias: string[]
  idsEm: IdsEm
  nomes: Map<string, string>
  corPorPt?: Record<string, CorPt>
  hoje?: string
}) {
  const pessoas = [...turnosPorPessoa(dias, idsEm).entries()]
    .map(([id, semana]) => ({ id, nome: nomes.get(id) ?? '—', semana }))
    .sort((a, b) => porNome(a.nome, b.nome))
  if (pessoas.length === 0) {
    return <p className={`${cartao} px-4 py-6 text-center text-sm text-muted`}>Sem turnos nesta semana.</p>
  }
  return (
    <div className="flex flex-col gap-2.5">
      {pessoas.map((p) => (
        <div key={p.id} className={`${cartao} px-3.5 py-3`}>
          <Pessoa nome={p.nome} cor={corDe(corPorPt, p.id)} />
          <dl className="mt-2 flex flex-col gap-1.5">
            {p.semana.map((turnos, i) =>
              turnos.length === 0 ? null : (
                <div key={dias[i]} className="flex items-baseline gap-3 text-[13px]">
                  <dt className={`w-9 shrink-0 ${dias[i] === hoje ? 'font-bold text-foreground' : 'text-muted'}`}>
                    {DIAS_SEMANA[i].slice(0, 3)}
                  </dt>
                  <dd className={`tabular-nums text-foreground ${dias[i] === hoje ? 'font-semibold' : ''}`}>
                    {turnos.map((t) => `${hhmm(t.inicio)}–${hhmm(t.fim)}`).join(' · ')}
                  </dd>
                </div>
              )
            )}
          </dl>
        </div>
      ))}
    </div>
  )
}

// Um dia para planear: uma linha por bloco de meia hora, à largura do
// ecrã. Com alguém escolhido em "Pintar com", um toque põe ou tira essa
// pessoa; sem ninguém, o toque abre a lista da equipa.
export function DiaEditavel({
  dia,
  idsEm,
  pts,
  corPorPt,
  ptAtivoId,
  abertaChave,
  aoAbrir,
  aoAlternar,
}: {
  dia: string
  idsEm: IdsEm
  pts: { id: string; nome: string }[]
  corPorPt?: Record<string, CorPt>
  ptAtivoId: string | null
  abertaChave: string | null
  aoAbrir: (chave: string | null) => void
  aoAlternar: (chave: string, ptId: string) => void
}) {
  const nomes = new Map(pts.map((p) => [p.id, p.nome]))
  return (
    <ul className={`${cartao} divide-y divide-border-subtle ${ptAtivoId ? 'select-none' : ''}`}>
      {BLOCOS_HORARIO.map((b) => {
        const chave = chaveSlot(dia, b.hora, b.minuto)
        const ids = idsEm(chave)
        const aberta = abertaChave === chave && !ptAtivoId
        const temAtivo = ptAtivoId ? ids.includes(ptAtivoId) : false
        return (
          <li key={chave} className={b.minuto === 0 ? '' : 'border-dashed'}>
            <button
              type="button"
              aria-expanded={ptAtivoId ? undefined : aberta}
              onClick={() => (ptAtivoId ? aoAlternar(chave, ptAtivoId) : aoAbrir(aberta ? null : chave))}
              className="flex min-h-11 w-full items-center gap-2.5 px-3 py-1.5 text-left active:bg-foreground/[.05]"
              style={temAtivo && ptAtivoId ? { background: corDe(corPorPt, ptAtivoId).bg } : undefined}
            >
              <span
                className={`w-[5.5rem] shrink-0 text-[13px] tabular-nums ${
                  b.minuto === 0 ? 'font-semibold text-foreground' : 'text-muted'
                }`}
                style={temAtivo ? { color: '#1c1c1e' } : undefined}
              >
                {b.intervalo}
              </span>
              {ids.length === 0 ? (
                <span className="text-base leading-none text-foreground/30">+</span>
              ) : (
                <span className="flex min-w-0 flex-1 flex-wrap gap-1.5">
                  {[...ids]
                    .sort((x, y) => porNome(nomes.get(x) ?? '', nomes.get(y) ?? ''))
                    .map((id) => (
                      <Pessoa key={id} nome={nomes.get(id) ?? '—'} cor={corDe(corPorPt, id)} curto={ids.length > 2} />
                    ))}
                </span>
              )}
            </button>
            {aberta && (
              <div className="flex flex-col bg-foreground/[.04] px-3 pb-2">
                {pts.map((p) => (
                  <label key={p.id} className="flex min-h-10 items-center gap-3 text-sm text-foreground">
                    <input
                      type="checkbox"
                      className="h-5 w-5"
                      checked={ids.includes(p.id)}
                      onChange={() => aoAlternar(chave, p.id)}
                    />
                    <span className="truncate">{p.nome}</span>
                  </label>
                ))}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

// Horas de cada pessoa no dia que se está a ver e na semana inteira.
export function HorasTelemovel({
  indice,
  blocosPorPt,
  nomes,
  corPorPt,
}: {
  indice: number
  // pt_id → nº de blocos em cada um dos 7 dias
  blocosPorPt: Map<string, number[]>
  nomes: Map<string, string>
  corPorPt?: Record<string, CorPt>
}) {
  const linhas = [...blocosPorPt.entries()]
    .map(([id, blocos]) => ({
      id,
      nome: nomes.get(id) ?? '—',
      dia: (blocos[indice] ?? 0) * 0.5,
      semana: blocos.reduce((s, b) => s + b, 0) * 0.5,
    }))
    .filter((l) => l.semana > 0)
    .sort((a, b) => porNome(a.nome, b.nome))
  if (linhas.length === 0) return null
  const cabecalho = 'text-[11px] font-semibold uppercase tracking-wider text-muted'
  return (
    <div className={`${cartao} mt-3`}>
      <div className="grid grid-cols-[1fr_3.5rem_4rem] items-center gap-x-2 gap-y-2 px-3.5 py-3">
        <span className={cabecalho}>Horas</span>
        <span className={`${cabecalho} text-right`}>{DIAS_SEMANA[indice].slice(0, 3)}</span>
        <span className={`${cabecalho} text-right`}>Semana</span>
        {linhas.map((l) => (
          <div key={l.id} className="contents">
            <span className="min-w-0">
              <Pessoa nome={l.nome} cor={corDe(corPorPt, l.id)} />
            </span>
            <span className={`text-right text-sm tabular-nums ${l.dia === 0 ? 'text-muted' : 'text-foreground'}`}>
              {fmtHoras(l.dia)}
            </span>
            <span className="text-right text-sm font-bold tabular-nums text-foreground">{fmtHoras(l.semana)}</span>
          </div>
        ))}
        <span className="border-t border-border-subtle pt-2 text-[13px] font-semibold text-foreground">Total</span>
        <span className="border-t border-border-subtle pt-2 text-right text-sm font-semibold tabular-nums text-foreground">
          {fmtHoras(linhas.reduce((s, l) => s + l.dia, 0))}
        </span>
        <span className="border-t border-border-subtle pt-2 text-right text-sm font-bold tabular-nums text-foreground">
          {fmtHoras(linhas.reduce((s, l) => s + l.semana, 0))}
        </span>
      </div>
    </div>
  )
}

// "Quinta, 10 de dezembro" — o dia que se está a ver, por extenso.
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export function nomeDoDia(dias: string[], indice: number): string {
  const d = dias[indice]
  return `${DIAS_SEMANA[indice]}, ${Number(d.slice(8))} de ${MESES[Number(d.slice(5, 7)) - 1]}`
}
