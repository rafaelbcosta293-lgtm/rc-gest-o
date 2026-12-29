'use client'

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Check, CircleAlert, CircleCheck, LoaderCircle, PencilLine, RotateCcw, Timer } from 'lucide-react'
import Folha from './Folha'
import { Visto } from './ui'
import { guardarRegisto } from '@/app/(app)/plano/actions'
import type { ExercicioPlano, NotaExercicio, RegistoPlano } from '@/lib/dados'
import { resumoExercicio } from '@/lib/vistas'

// Os exercícios de um plano, por blocos (aquecimento, principal…), para
// seguir durante o treino: toca-se em cada exercício para o dar como
// feito. As marcas ficam só neste telemóvel e só valem para o dia de
// hoje — amanhã o plano aparece limpo outra vez.
//
// Em cada exercício o cliente pode escrever uma nota livre (cargas, como
// correu), guardada sozinha; ao concluir o treino, uma nota final
// opcional. Tudo isto chega à equipa, na gestão.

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

type Gravacao = { tipo: 'parado' } | { tipo: 'a_guardar' } | { tipo: 'guardado' } | { tipo: 'erro'; texto: string }

const horaCurta = (iso: string) =>
  new Intl.DateTimeFormat('pt-PT', { timeZone: 'Europe/Lisbon', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso))

// Marcar um exercício: o círculo assenta com uma pequena mola e o ✓
// desenha-se (só com movimento; o estado muda na mesma).
function marcarComMola(botao: HTMLElement) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const circulo = botao.querySelector<HTMLElement>('[data-tick]')
  circulo?.animate([{ transform: 'scale(.8)' }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' })
  circulo?.querySelector('path')?.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 200, delay: 60, easing: 'ease-out', fill: 'backwards' })
}

export default function ExerciciosDoPlano({
  planoId,
  hoje,
  exercicios,
  registoHoje = null,
  anterior = null,
}: {
  planoId: string
  hoje: string
  exercicios: ExercicioPlano[]
  registoHoje?: RegistoPlano | null
  anterior?: RegistoPlano | null
}) {
  const chave = `rc-plano:${planoId}:${hoje}`

  // Notas por exercício (pelo número da linha no plano).
  const [notas, setNotas] = useState<Record<number, string>>(() => Object.fromEntries((registoHoje?.notas ?? []).map((n) => [n.i, n.nota])))
  const [abertas, setAbertas] = useState<Set<number>>(() => new Set())
  const [gravacao, setGravacao] = useState<Gravacao>({ tipo: 'parado' })
  const [concluido, setConcluido] = useState<string | null>(registoHoje?.concluido_em ?? null)
  // Acabou de concluir agora (e não ao voltar à página): só aí há celebração.
  const [celebrar, setCelebrar] = useState(false)
  const [notaFinal, setNotaFinal] = useState(registoHoje?.nota_final ?? '')
  const [folha, setFolha] = useState(false)
  const [aConcluir, setAConcluir] = useState(false)
  const [erroConcluir, setErroConcluir] = useState<string | null>(null)
  const temporizador = useRef<number | null>(null)
  // Notas escritas e ainda por guardar (para gravar se a app fechar).
  const porGuardar = useRef<Record<number, string> | null>(null)
  const ultimaVez = useMemo(() => new Map((anterior?.notas ?? []).map((n) => [n.i, n.nota])), [anterior])

  const lista = (n: Record<number, string>): NotaExercicio[] =>
    Object.entries(n)
      .filter(([, v]) => v.trim())
      .map(([i, v]) => ({ i: Number(i), exercicio: exercicios[Number(i)]?.nome ?? '', nota: v }))
      .sort((a, b) => a.i - b.i)

  async function gravar(n: Record<number, string>) {
    porGuardar.current = null
    setGravacao({ tipo: 'a_guardar' })
    const r = await guardarRegisto({ planoId, notas: lista(n) })
    setGravacao('erro' in r ? { tipo: 'erro', texto: r.erro } : { tipo: 'guardado' })
  }

  function escreverNota(i: number, valor: string) {
    const novo = { ...notas, [i]: valor.slice(0, 500) }
    setNotas(novo)
    porGuardar.current = novo
    if (temporizador.current) window.clearTimeout(temporizador.current)
    temporizador.current = window.setTimeout(() => void gravar(novo), 1200)
  }
  // Ao sair do campo, guarda já (sem esperar).
  function sairDoCampo() {
    if (!temporizador.current) return
    window.clearTimeout(temporizador.current)
    temporizador.current = null
    void gravar(notas)
  }
  // Se a app for para segundo plano ou o ecrã fechar antes de passar o
  // tempo de espera, a nota escrita guarda-se logo (não se perde).
  const gravarRef = useRef(gravar)
  useEffect(() => {
    gravarRef.current = gravar
  })
  useEffect(() => {
    const guardarJa = () => {
      if (temporizador.current) window.clearTimeout(temporizador.current)
      temporizador.current = null
      if (porGuardar.current) void gravarRef.current(porGuardar.current)
    }
    const aoEsconder = () => {
      if (document.visibilityState === 'hidden') guardarJa()
    }
    document.addEventListener('visibilitychange', aoEsconder)
    window.addEventListener('pagehide', guardarJa)
    return () => {
      document.removeEventListener('visibilitychange', aoEsconder)
      window.removeEventListener('pagehide', guardarJa)
      guardarJa()
    }
  }, [])

  async function concluir() {
    if (temporizador.current) window.clearTimeout(temporizador.current)
    temporizador.current = null
    porGuardar.current = null
    setAConcluir(true)
    setErroConcluir(null)
    const r = await guardarRegisto({ planoId, notas: lista(notas), notaFinal, concluir: true }).catch(() => ({ erro: 'Sem ligação. Tente de novo.' }))
    setAConcluir(false)
    if ('erro' in r) {
      // O erro aparece dentro da folha (a página por trás fica tapada).
      setErroConcluir(r.erro)
      return
    }
    setFolha(false)
    setGravacao({ tipo: 'guardado' })
    setConcluido(r.concluido_em ?? new Date().toISOString())
    setCelebrar(true)
  }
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
      {/* O painel do treino: um anel dourado que se vai fechando, e o "3 de 12". */}
      <div className="mt-4 flex items-center gap-3">
        <svg viewBox="0 0 44 44" className="h-11 w-11 shrink-0 -rotate-90" role="img" aria-label={`${nFeitos} de ${total} exercícios feitos`}>
          <circle cx="22" cy="22" r="18" fill="none" stroke="var(--track)" strokeWidth="5" />
          <circle
            cx="22"
            cy="22"
            r="18"
            fill="none"
            stroke="var(--brand)"
            strokeWidth="5"
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="1"
            className="anel-progresso"
            style={{ strokeDashoffset: total ? 1 - nFeitos / total : 1, opacity: nFeitos ? 1 : 0 }}
          />
        </svg>
        <p className="flex-1 text-[1.05rem] font-semibold tabular-nums">
          {nFeitos} <span className="font-medium text-muted">de {total}</span>
        </p>
        {nFeitos > 0 && (
          <button type="button" onClick={() => escrever(chave, [])} className="-mr-2 inline-flex h-11 items-center gap-1 rounded-full px-3 text-[0.85rem] font-semibold text-brand-ink transition-opacity active:opacity-60">
            <RotateCcw className="h-4 w-4" /> Recomeçar
          </button>
        )}
      </div>
      <p aria-live="polite" className="mt-1 min-h-4 text-xs font-medium">
        {gravacao.tipo === 'a_guardar' && (
          <span className="inline-flex items-center gap-1 text-muted">
            <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> A guardar as notas…
          </span>
        )}
        {gravacao.tipo === 'guardado' && (
          <span className="inline-flex items-center gap-1 text-ok-texto">
            <CircleCheck className="h-3.5 w-3.5" /> Notas guardadas
          </span>
        )}
        {gravacao.tipo === 'erro' && (
          <span role="alert" className="inline-flex items-center gap-1 text-erro-texto">
            <CircleAlert className="h-3.5 w-3.5" /> {gravacao.texto}
          </span>
        )}
      </p>

      {blocos.map((b, bi) => (
        <section key={`${b.nome}-${bi}`} className="mt-4">
          <h2 className="mb-2 px-1 text-[0.8rem] font-semibold tracking-[0.1em] text-label uppercase">{b.nome}</h2>
          <ul className="cartao divide-y divide-border/60 overflow-hidden rounded-[18px]">
            {b.itens.map(({ i, e }) => {
              const feito = feitos.has(i)
              const nota = notas[i] ?? ''
              const aEscrever = abertas.has(i)
              const antes = ultimaVez.get(i)
              const resumo = resumoExercicio(e)
              const fecharNota = () => {
                sairDoCampo()
                const novo = new Set(abertas)
                novo.delete(i)
                setAbertas(novo)
              }
              return (
                <li key={i} className={`transition-colors duration-200 ${feito ? 'bg-brand/[.08]' : ''}`}>
                  <div className="flex items-center">
                    <button
                      type="button"
                      onClick={(ev) => {
                        if (!feito) marcarComMola(ev.currentTarget)
                        alternar(i)
                      }}
                      aria-pressed={feito}
                      className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2 pl-3.5 text-left transition-colors active:bg-soft"
                    >
                      <span
                        aria-hidden
                        data-tick
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-200 ${
                          feito ? 'border-brand bg-brand text-[#1e1408]' : 'border-faint text-transparent'
                        }`}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
                          <path d="M20 6 9 17l-5-5" pathLength={1} strokeDasharray={1} />
                        </svg>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-[0.95rem] leading-snug font-semibold transition-colors duration-200 ${feito ? 'text-muted' : ''}`}>{e.nome}</span>
                        {(resumo || e.descanso) && (
                          <span className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-[0.82rem] leading-snug text-muted tabular-nums">
                            {resumo && <span className="font-medium text-label">{resumo}</span>}
                            {e.descanso && (
                              <span className="inline-flex items-center gap-1">
                                <Timer aria-hidden className="h-3.5 w-3.5" />
                                <span className="sr-only">Descanso</span>
                                {e.descanso}
                              </span>
                            )}
                          </span>
                        )}
                      </span>
                    </button>
                    <button
                      type="button"
                      // Com a nota aberta, o toque no lápis não tira o foco ao campo (fecha-a ele).
                      onMouseDown={(ev) => aEscrever && ev.preventDefault()}
                      onClick={() => (aEscrever ? fecharNota() : setAbertas(new Set(abertas).add(i)))}
                      aria-label={nota ? `Editar a nota sobre ${e.nome}` : `Escrever uma nota sobre ${e.nome}`}
                      aria-expanded={aEscrever}
                      className={`mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors active:bg-soft ${
                        nota ? 'text-foreground' : 'text-faint'
                      }`}
                    >
                      <PencilLine className="h-[1.1rem] w-[1.1rem]" strokeWidth={nota ? 2.4 : 2} />
                    </button>
                  </div>
                  {(e.nota || antes || nota || aEscrever) && (
                    <div className="-mt-1 space-y-1 pr-3.5 pb-2.5 pl-[3.25rem] text-[0.8rem] leading-snug">
                      {e.nota && <p className="text-muted">{e.nota}</p>}
                      {antes && (
                        <p className="text-muted">
                          <span className="font-semibold">Da última vez:</span> {antes}
                        </p>
                      )}
                      {aEscrever ? (
                        <div className="rc-abre -m-[3px] grid">
                          <div className="min-h-0 overflow-hidden p-[3px]">
                        <textarea
                          value={nota}
                          onChange={(ev) => escreverNota(i, ev.target.value)}
                          onBlur={fecharNota}
                          autoFocus
                          rows={2}
                          maxLength={500}
                          aria-label={`Nota sobre ${e.nome}`}
                          placeholder="Carga, repetições, como correu…"
                          className="campo mt-1 resize-none leading-snug"
                        />
                          </div>
                        </div>
                      ) : (
                        nota && (
                          <button type="button" onClick={() => setAbertas(new Set(abertas).add(i))} className="block w-full text-left font-medium text-label transition-opacity active:opacity-60">
                            <span className="text-muted">A minha nota:</span> {nota}
                          </button>
                        )
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ))}

      {/* Fim do treino: nota final opcional para os treinadores. */}
      <div className="mt-6">
        {concluido ? (
          // Momento de chegada: cartão escuro com o ✓ grande em ouro que se
          // desenha e o reflexo dourado (só quando se acaba de concluir).
          <div className={`vidro-escuro rounded-3xl p-5 text-center ${celebrar ? 'rc-reflexo rc-materializa' : ''}`}>
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand/15 text-brand">
              <Visto className="h-14 w-14" animar={celebrar} />
            </span>
            <p className="mt-3 text-[1.4rem] leading-tight font-semibold tracking-tight">Treino concluído</p>
            <p className="mt-1 text-sm text-white/75 tabular-nums">
              {nFeitos} de {total} exercícios · {horaCurta(concluido)}
            </p>
            <p className="mt-1 text-sm leading-snug text-white/60">O seu treinador vai ver as notas.</p>
            {notaFinal.trim() && <p className="mt-3 text-[0.95rem] leading-snug text-white/85 italic">“{notaFinal.trim()}”</p>}
          </div>
        ) : (
          // Com tudo feito, o botão passa a dourado e um reflexo passa uma vez.
          <button
            type="button"
            onClick={() => setFolha(true)}
            className={`botao w-full ${total > 0 && nFeitos === total ? 'botao-marca rc-reflexo' : 'botao-principal'}`}
          >
            <Check className="h-[1.1rem] w-[1.1rem]" /> Concluir treino
          </button>
        )}
      </div>

      <Folha titulo="Concluir o treino" aberta={folha} aoFechar={() => setFolha(false)}>
        <label className="mt-3 block">
          <span className="rotulo-campo">Nota para o seu treinador (opcional)</span>
          <textarea
            value={notaFinal}
            onChange={(ev) => setNotaFinal(ev.target.value.slice(0, 1000))}
            rows={4}
            maxLength={1000}
            placeholder="Como se sentiu, o que custou mais, dores…"
            className="campo mt-1.5 resize-none"
          />
        </label>
        {erroConcluir && (
          <p role="alert" className="rc-abana mt-3 flex items-start gap-2 rounded-2xl bg-erro-fundo px-3.5 py-3 text-sm leading-snug text-erro-texto">
            <CircleAlert className="mt-px h-[1.1rem] w-[1.1rem] shrink-0" />
            <span>{erroConcluir}</span>
          </p>
        )}
        <div className="mt-5 grid gap-2.5">
          <button
            type="button"
            onClick={() => void concluir()}
            disabled={aConcluir}
            aria-busy={aConcluir}
            className="botao botao-principal"
          >
            {aConcluir && <LoaderCircle className="h-4 w-4 animate-spin" />}
            {aConcluir ? 'A guardar…' : 'Concluir treino'}
          </button>
          <button type="button" onClick={() => setFolha(false)} className="botao botao-secundario">
            Voltar
          </button>
        </div>
      </Folha>
    </div>
  )
}
