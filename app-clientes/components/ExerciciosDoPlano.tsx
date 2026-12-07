'use client'

import { useMemo, useSyncExternalStore } from 'react'
import { Check, RotateCcw } from 'lucide-react'
import type { ExercicioPlano } from '@/lib/dados'

// Os exercícios de um plano, por blocos (aquecimento, principal…), para
// seguir durante o treino: toca-se em cada exercício para o dar como
// feito. As marcas ficam só neste telemóvel e só valem para o dia de
// hoje — amanhã o plano aparece limpo outra vez.

function Dado({ rotulo, valor }: { rotulo: string; valor: string | null }) {
  if (!valor) return null
  return (
    <span className="flex flex-col">
      <span className="text-[0.65rem] leading-none font-semibold tracking-wide text-muted uppercase">{rotulo}</span>
      <span className="mt-1 text-[0.95rem] leading-none font-semibold tabular-nums">{valor}</span>
    </span>
  )
}

// As marcas vivem no armazenamento do telemóvel (com uma cópia em
// memória, para o modo privado, onde não há armazenamento).
const memoria = new Map<string, string>()
const ouvintes = new Set<() => void>()
function subscrever(aviso: () => void) {
  ouvintes.add(aviso)
  return () => {
    ouvintes.delete(aviso)
  }
}
function ler(chave: string): string {
  try {
    return window.localStorage.getItem(chave) ?? memoria.get(chave) ?? '[]'
  } catch {
    return memoria.get(chave) ?? '[]'
  }
}
function escrever(chave: string, feitos: number[]) {
  const valor = JSON.stringify(feitos)
  memoria.set(chave, valor)
  try {
    if (feitos.length === 0) window.localStorage.removeItem(chave)
    else window.localStorage.setItem(chave, valor)
  } catch {
    // sem armazenamento: fica só em memória, enquanto a app estiver aberta
  }
  ouvintes.forEach((aviso) => aviso())
}

export default function ExerciciosDoPlano({ planoId, hoje, exercicios }: { planoId: string; hoje: string; exercicios: ExercicioPlano[] }) {
  const chave = `rc-plano:${planoId}:${hoje}`
  // No servidor (e no primeiro desenho) nada está marcado; as marcas de
  // hoje só se conhecem no telemóvel.
  const bruto = useSyncExternalStore(
    subscrever,
    () => ler(chave),
    () => '[]'
  )
  const feitos = useMemo(() => {
    try {
      const lista = JSON.parse(bruto)
      return new Set<number>(Array.isArray(lista) ? lista.filter((n) => Number.isInteger(n)) : [])
    } catch {
      return new Set<number>()
    }
  }, [bruto])

  function alternar(i: number) {
    const novo = new Set(feitos)
    if (novo.has(i)) novo.delete(i)
    else novo.add(i)
    escrever(chave, [...novo])
  }

  // Blocos pela ordem do plano (linhas seguidas do mesmo bloco ficam juntas).
  const blocos: { nome: string; itens: { i: number; e: ExercicioPlano }[] }[] = []
  exercicios.forEach((e, i) => {
    const ultimo = blocos[blocos.length - 1]
    if (ultimo && ultimo.nome === e.bloco) ultimo.itens.push({ i, e })
    else blocos.push({ nome: e.bloco, itens: [{ i, e }] })
  })
  const total = exercicios.length
  const nFeitos = [...feitos].filter((i) => i < total).length

  return (
    <div>
      <div className="mt-5 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-soft" role="img" aria-label={`${nFeitos} de ${total} exercícios feitos`}>
          <div className="h-full rounded-full bg-zinc-900 transition-[width]" style={{ width: `${total ? (nFeitos / total) * 100 : 0}%` }} />
        </div>
        <p className="shrink-0 text-xs font-medium text-muted tabular-nums">
          {nFeitos} de {total}
        </p>
        {nFeitos > 0 && (
          <button type="button" onClick={() => escrever(chave, [])} className="-my-2 -mr-2 inline-flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-muted active:bg-soft">
            <RotateCcw className="h-3.5 w-3.5" /> Recomeçar
          </button>
        )}
      </div>

      {blocos.map((b, bi) => (
        <section key={`${b.nome}-${bi}`} className="mt-6">
          <h2 className="mb-2.5 px-1 text-[0.8rem] font-semibold tracking-[0.08em] text-muted uppercase">{b.nome}</h2>
          <ul className="space-y-2.5">
            {b.itens.map(({ i, e }) => {
              const feito = feitos.has(i)
              return (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => alternar(i)}
                    aria-pressed={feito}
                    className={`flex w-full items-start gap-3.5 rounded-2xl p-4 text-left shadow-card ring-1 transition active:scale-[.99] ${
                      feito ? 'bg-soft ring-border' : 'bg-surface ring-border'
                    }`}
                  >
                    <span
                      aria-hidden
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                        feito ? 'border-zinc-900 bg-zinc-900 text-brand' : 'border-zinc-300 text-transparent'
                      }`}
                    >
                      <Check className="h-4 w-4" strokeWidth={3} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-[1.05rem] leading-snug font-semibold ${feito ? 'text-muted line-through' : ''}`}>{e.nome}</span>
                      {(e.series || e.reps || e.carga || e.descanso) && (
                        <span className="mt-2.5 flex flex-wrap gap-x-6 gap-y-2.5">
                          <Dado rotulo="Séries" valor={e.series} />
                          <Dado rotulo="Repetições" valor={e.reps} />
                          <Dado rotulo="Carga" valor={e.carga} />
                          <Dado rotulo="Descanso" valor={e.descanso} />
                        </span>
                      )}
                      {e.nota && <span className="mt-2.5 block text-sm leading-snug text-muted">{e.nota}</span>}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
