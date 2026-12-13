'use client'

import { BLOCOS_HORARIO, DIAS_SEMANA, chaveSlot } from '@/lib/data/horarios'
import type { CorPt } from './GrelhaHorarios'

// Os Horários no telemóvel. A grelha do computador (uma célula por meia
// hora e por dia, com o nome escrito em cada uma) não cabe num ecrã
// estreito. Aqui a semana inteira cabe à largura do ecrã: cada turno é um
// bloco de cor contínuo no dia certo, com o primeiro nome escrito ao alto.
// Tocar num dia abre, por baixo, esse dia ao pormenor.

const CINZA_OMISSAO: CorPt = { bg: '#F2F5FA', tx: '#6B7688' }
const corDe = (corPorPt: Record<string, CorPt> | undefined, id: string) => corPorPt?.[id] ?? CINZA_OMISSAO
const porNome = (a: string, b: string) => a.localeCompare(b, 'pt')
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
const fmtHoras = (h: number) => (h === 0 ? '–' : `${String(h).replace('.', ',')}h`)

type IdsEm = (chave: string) => string[]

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

// Onde fica cada turno dentro do seu dia: quando duas pessoas estão ao
// mesmo tempo, ficam lado a lado (cada uma na sua faixa); sozinha, uma
// pessoa ocupa a largura toda do dia.
type Bloco = { id: string; inicio: number; fim: number; faixa: number; faixas: number }
function blocosDoDia(turnos: { id: string; inicio: number; fim: number }[]): Bloco[] {
  const ordenados = [...turnos].sort((a, b) => a.inicio - b.inicio || a.id.localeCompare(b.id))
  const blocos: Bloco[] = []
  let grupo: Bloco[] = []
  let fimDoGrupo = -1
  let fimDaFaixa: number[] = []
  const fechar = () => {
    for (const b of grupo) b.faixas = fimDaFaixa.length
    grupo = []
    fimDaFaixa = []
  }
  for (const t of ordenados) {
    if (grupo.length > 0 && t.inicio >= fimDoGrupo) fechar()
    let faixa = fimDaFaixa.findIndex((fim) => fim <= t.inicio)
    if (faixa < 0) faixa = fimDaFaixa.length
    fimDaFaixa[faixa] = t.fim
    const bloco = { ...t, faixa, faixas: 1 }
    grupo.push(bloco)
    blocos.push(bloco)
    fimDoGrupo = Math.max(fimDoGrupo, t.fim)
  }
  fechar()
  return blocos
}

const PRIMEIRA_HORA = BLOCOS_HORARIO[0].hora
const N_BLOCOS = BLOCOS_HORARIO.length
// Altura de meia hora na semana visual, em píxeis.
const ALT = 14
const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0]

// A semana inteira à largura do ecrã. Cada dia é um botão: tocar abre
// esse dia por baixo (aoTocarDia).
export function SemanaVisual({
  dias,
  idsEm,
  nomes,
  corPorPt,
  hoje,
  diaAberto,
  aoTocarDia,
}: {
  dias: string[]
  idsEm: IdsEm
  nomes: Map<string, string>
  corPorPt?: Record<string, CorPt>
  hoje?: string
  diaAberto: number | null
  aoTocarDia: (i: number) => void
}) {
  const porPessoa = turnosPorPessoa(dias, idsEm)
  const pessoas = [...porPessoa.keys()]
    .map((id) => ({ id, nome: nomes.get(id) ?? '—' }))
    .sort((a, b) => porNome(a.nome, b.nome))
  const blocosPorDia = dias.map((_, i) =>
    blocosDoDia(pessoas.flatMap((p) => (porPessoa.get(p.id)?.[i] ?? []).map((t) => ({ id: p.id, ...t }))))
  )
  const horas = Array.from({ length: N_BLOCOS / 2 }, (_, i) => PRIMEIRA_HORA + i)
  return (
    <div>
      {pessoas.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {pessoas.map((p) => (
            <Pessoa key={p.id} nome={p.nome} cor={corDe(corPorPt, p.id)} />
          ))}
        </div>
      )}
      <div className={`${cartao} flex`}>
        <div className="w-7 shrink-0 border-r border-border-subtle">
          <div className="h-11" />
          <div className="relative" style={{ height: N_BLOCOS * ALT }}>
            {horas.map((h, i) => (
              <span
                key={h}
                className="absolute right-1 text-[10px] leading-none tabular-nums text-muted"
                style={{ top: i * 2 * ALT + 2 }}
              >
                {String(h).padStart(2, '0')}
              </span>
            ))}
          </div>
        </div>
        {dias.map((d, i) => {
          const aberto = diaAberto === i
          const eHoje = d === hoje
          return (
            <button
              key={d}
              type="button"
              aria-pressed={aberto}
              aria-label={`${DIAS_SEMANA[i]}, dia ${Number(d.slice(8))}${eHoje ? ' (hoje)' : ''}`}
              onClick={() => aoTocarDia(i)}
              className={`block min-w-0 flex-1 border-r border-border-subtle p-0 last:border-r-0 ${
                aberto ? 'bg-foreground/[.09]' : ''
              }`}
            >
              <span className="flex h-11 flex-col items-center justify-center gap-0.5 border-b border-border-subtle">
                <span className="text-[10px] font-medium leading-none text-muted">{DIAS_SEMANA[i].slice(0, 3)}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[13px] font-semibold leading-none tabular-nums ${
                    eHoje ? 'bg-brand text-black' : 'text-foreground'
                  }`}
                >
                  {Number(d.slice(8))}
                </span>
              </span>
              <span
                className="relative block"
                style={{
                  height: N_BLOCOS * ALT,
                  backgroundImage: `repeating-linear-gradient(to bottom, var(--border-subtle) 0 1px, transparent 1px ${2 * ALT}px)`,
                }}
              >
                {blocosPorDia[i].map((b) => {
                  const cor = corDe(corPorPt, b.id)
                  const altura = ((b.fim - b.inicio) / 30) * ALT - 2
                  return (
                    <span
                      key={`${b.id}-${b.inicio}`}
                      className="absolute flex items-start justify-center overflow-hidden rounded-[5px] pt-1"
                      style={{
                        top: ((b.inicio - PRIMEIRA_HORA * 60) / 30) * ALT + 1,
                        height: altura,
                        left: `calc(${(b.faixa / b.faixas) * 100}% + 1px)`,
                        width: `calc(${100 / b.faixas}% - 2px)`,
                        background: `color-mix(in srgb, ${cor.tx} 28%, white)`,
                        color: `color-mix(in srgb, ${cor.tx} 55%, black)`,
                        boxShadow: `inset 0 2px 0 ${cor.tx}`,
                      }}
                    >
                      <span
                        className="text-[10.5px] font-semibold leading-none"
                        style={altura >= 40 ? { writingMode: 'vertical-rl' } : undefined}
                      >
                        {altura >= 40 ? primeiroNome(nomes.get(b.id) ?? '') : primeiroNome(nomes.get(b.id) ?? '').slice(0, 1)}
                      </span>
                    </span>
                  )
                })}
              </span>
            </button>
          )
        })}
      </div>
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

// Horas de cada pessoa na semana inteira e, com um dia aberto, nesse dia.
export function HorasTelemovel({
  indice,
  blocosPorPt,
  nomes,
  corPorPt,
}: {
  indice: number | null
  // pt_id → nº de blocos em cada um dos 7 dias
  blocosPorPt: Map<string, number[]>
  nomes: Map<string, string>
  corPorPt?: Record<string, CorPt>
}) {
  const linhas = [...blocosPorPt.entries()]
    .map(([id, blocos]) => ({
      id,
      nome: nomes.get(id) ?? '—',
      dia: indice === null ? 0 : (blocos[indice] ?? 0) * 0.5,
      semana: blocos.reduce((s, b) => s + b, 0) * 0.5,
    }))
    .filter((l) => l.semana > 0)
    .sort((a, b) => porNome(a.nome, b.nome))
  if (linhas.length === 0) return null
  const cabecalho = 'text-[11px] font-semibold uppercase tracking-wider text-muted'
  const comDia = indice !== null
  return (
    <div className={cartao}>
      <div
        className={`grid items-center gap-x-2 gap-y-2 px-3.5 py-3 ${comDia ? 'grid-cols-[1fr_3.5rem_4rem]' : 'grid-cols-[1fr_4rem]'}`}
      >
        <span className={cabecalho}>Horas</span>
        {comDia && <span className={`${cabecalho} text-right`}>{DIAS_SEMANA[indice].slice(0, 3)}</span>}
        <span className={`${cabecalho} text-right`}>Semana</span>
        {linhas.map((l) => (
          <div key={l.id} className="contents">
            <span className="min-w-0">
              <Pessoa nome={l.nome} cor={corDe(corPorPt, l.id)} />
            </span>
            {comDia && (
              <span className={`text-right text-sm tabular-nums ${l.dia === 0 ? 'text-muted' : 'text-foreground'}`}>
                {fmtHoras(l.dia)}
              </span>
            )}
            <span className="text-right text-sm font-bold tabular-nums text-foreground">{fmtHoras(l.semana)}</span>
          </div>
        ))}
        <span className="border-t border-border-subtle pt-2 text-[13px] font-semibold text-foreground">Total</span>
        {comDia && (
          <span className="border-t border-border-subtle pt-2 text-right text-sm font-semibold tabular-nums text-foreground">
            {fmtHoras(linhas.reduce((s, l) => s + l.dia, 0))}
          </span>
        )}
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
