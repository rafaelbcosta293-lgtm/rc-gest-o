'use client'

import { Fragment, useEffect, useState, useSyncExternalStore, useTransition } from 'react'
import { BLOCOS_HORARIO, DIAS_SEMANA, chaveSlot, slotDentroDaGrelha } from '@/lib/data/horarios'
import { fmt } from '@/lib/data/presencas'
import type { Perfil } from '@/lib/supabase/database.types'
import { DiaEditavel, DiaSoLeitura, HorasTelemovel, SemanaVisual, nomeDoDia } from './GrelhaHorariosTelemovel'

export type SlotPt = { pt_id: string; nome: string }
export type CorPt = { bg: string; tx: string }

const CINZA_OMISSAO: CorPt = { bg: '#F2F5FA', tx: '#6B7688' }

function corDoPt(corPorPt: Record<string, CorPt> | undefined, ptId: string): CorPt {
  return corPorPt?.[ptId] ?? CINZA_OMISSAO
}

// Com mais de uma pessoa no mesmo bloco, ficam lado a lado (em colunas
// da mesma largura, sempre pela mesma ordem — alfabética — para cada
// pessoa manter a sua coluna de linha para linha) e só com o primeiro
// nome, para caber; o nome completo aparece ao passar o rato.
function Insignia({ nome, cor, compacta = false }: { nome: string; cor: CorPt; compacta?: boolean }) {
  return (
    <span
      title={nome}
      className="min-w-0 flex-1 truncate rounded px-1 py-px text-center text-[9px] font-medium leading-tight"
      style={{ background: cor.bg, color: cor.tx }}
    >
      {compacta ? nome.trim().split(/\s+/)[0] : nome}
    </span>
  )
}

const porNome = (a: string, b: string) => a.localeCompare(b, 'pt')

// A grelha e o resumo de horas por baixo usam as mesmas colunas, para
// cada dia do resumo ficar exatamente por baixo do mesmo dia da grelha.
// O resumo tem mais uma coluna à direita (o total da semana); a grelha
// reserva esse espaço com uma margem.
const LARGURA_ROTULO = 96
const LARGURA_TOTAL = 60
const COLUNAS_GRELHA = `${LARGURA_ROTULO}px repeat(7, 1fr)`
const COLUNAS_RESUMO = `${LARGURA_ROTULO}px repeat(7, 1fr) ${LARGURA_TOTAL}px`
const HORAS_POR_BLOCO = 0.5

const fmtHoras = (h: number) => (h === 0 ? '–' : `${String(h).replace('.', ',')}h`)

// Horas de cada instrutor em cada dia da semana e o total da semana —
// por ordem alfabética, só quem tem pelo menos um bloco marcado. Na
// grelha editável acompanha o que está no ecrã, mesmo antes de guardar.
function ResumoHoras({
  dias,
  blocosPorPt,
  nomes,
  corPorPt,
}: {
  dias: string[]
  // pt_id → nº de blocos em cada um dos 7 dias
  blocosPorPt: Map<string, number[]>
  nomes: Map<string, string>
  corPorPt?: Record<string, CorPt>
}) {
  const linhas = [...blocosPorPt.entries()]
    .map(([id, blocos]) => ({ id, nome: nomes.get(id) ?? '—', horas: blocos.map((b) => b * HORAS_POR_BLOCO) }))
    .filter((l) => l.horas.some((h) => h > 0))
    .sort((a, b) => porNome(a.nome, b.nome))
  if (linhas.length === 0) return null
  const totalDia = dias.map((_, i) => linhas.reduce((s, l) => s + l.horas[i], 0))
  const cel = 'flex items-center justify-center bg-surface px-1 py-1 tabular-nums'
  return (
    <div
      className="mt-2 grid min-w-[620px] gap-px overflow-hidden rounded-lg border border-border-subtle bg-black/10 text-[11px] dark:bg-white/10"
      style={{ gridTemplateColumns: COLUNAS_RESUMO }}
    >
      <div className="bg-zinc-50 px-1.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:bg-zinc-900">Horas</div>
      {dias.map((d, i) => (
        <div key={d} className="bg-zinc-50 py-1 text-center text-[10px] font-medium text-foreground dark:bg-zinc-900">
          {DIAS_SEMANA[i].slice(0, 3)}
        </div>
      ))}
      <div className="bg-zinc-50 py-1 text-center text-[10px] font-semibold text-foreground dark:bg-zinc-900">Total</div>
      {linhas.map((l) => {
        const cor = corDoPt(corPorPt, l.id)
        return (
          <Fragment key={l.id}>
            <div className="flex items-center bg-surface p-0.5">
              <span title={l.nome} className="w-full truncate rounded px-1.5 py-0.5 text-[10px] font-medium" style={{ background: cor.bg, color: cor.tx }}>
                {l.nome.trim().split(/\s+/)[0]}
              </span>
            </div>
            {l.horas.map((h, i) => (
              <div key={dias[i]} className={`${cel} ${h === 0 ? 'text-zinc-300 dark:text-zinc-700' : 'text-foreground'}`}>
                {fmtHoras(h)}
              </div>
            ))}
            <div className={`${cel} font-bold text-foreground`}>{fmtHoras(l.horas.reduce((s, h) => s + h, 0))}</div>
          </Fragment>
        )
      })}
      <div className="flex items-center bg-zinc-50 px-1.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:bg-zinc-900">
        Total
      </div>
      {totalDia.map((h, i) => (
        <div key={dias[i]} className="flex items-center justify-center bg-zinc-50 py-1 font-semibold tabular-nums text-foreground dark:bg-zinc-900">
          {fmtHoras(h)}
        </div>
      ))}
      <div className="flex items-center justify-center bg-zinc-50 py-1 font-bold tabular-nums text-foreground dark:bg-zinc-900">
        {fmtHoras(totalDia.reduce((s, h) => s + h, 0))}
      </div>
    </div>
  )
}

// Conta os blocos de cada instrutor por dia a partir de "chave do bloco
// → ids de quem lá está".
function contarBlocos(dias: string[], idsPorChave: (chave: string) => string[]): Map<string, number[]> {
  const mapa = new Map<string, number[]>()
  dias.forEach((dia, i) => {
    for (const bloco of BLOCOS_HORARIO) {
      for (const id of idsPorChave(chaveSlot(dia, bloco.hora, bloco.minuto))) {
        const linha = mapa.get(id) ?? Array<number>(dias.length).fill(0)
        linha[i]++
        mapa.set(id, linha)
      }
    }
  })
  return mapa
}

type PropsComuns = {
  dias: string[]
  slots: Record<string, SlotPt[]>
  corPorPt?: Record<string, CorPt>
  // O dia de hoje (AAAA-MM-DD), para o telemóvel abrir logo nele.
  hoje?: string
}

type PropsSoLeitura = PropsComuns & { editavel?: false }

type AtribuicaoSlot = { data: string; hora: number; minuto: number; pt_ids: string[] }
type ResultadoGuardar = { ok: true } | { error: string }

type PropsEditavel = PropsComuns & {
  editavel: true
  pts: Pick<Perfil, 'id' | 'nome'>[]
  estudioSlug: string
  estudioId: number
  semana: string
  guardar: (input: {
    estudioSlug: string
    estudioId: number
    semana: string
    atribuicoes: AtribuicaoSlot[]
  }) => Promise<ResultadoGuardar>
}

export default function GrelhaHorarios(props: PropsSoLeitura | PropsEditavel) {
  return props.editavel ? <GrelhaEditavel {...props} /> : <GrelhaSoLeitura {...props} />
}

function Cabecalho({ dias }: { dias: string[] }) {
  return (
    <>
      <div className="bg-zinc-50 p-0.5 dark:bg-zinc-900" />
      {dias.map((d, i) => (
        <div
          key={d}
          className="bg-zinc-50 p-0.5 text-center text-[10px] font-medium text-foreground dark:bg-zinc-900"
        >
          {DIAS_SEMANA[i].slice(0, 3)}
          <br />
          <span className="font-normal text-muted">{fmt(d)}</span>
        </div>
      ))}
    </>
  )
}

// O que a equipa vê em "Horários": a mesma grelha da Coordenação, com
// os nomes de quem está em cada bloco, mas sem a tabela de horas por
// instrutor — essa é uma ferramenta de quem planeia a escala.
function GrelhaSoLeitura({ dias, slots, corPorPt, hoje }: PropsSoLeitura) {
  // Telemóvel: o dia que se abriu com um toque (nenhum, à partida).
  const [diaAberto, setDiaAberto] = useState<number | null>(null)
  const nomes = new Map<string, string>()
  for (const lista of Object.values(slots)) for (const s of lista) nomes.set(s.pt_id, s.nome)
  const idsEm = (chave: string) => (slots[chave] ?? []).map((s) => s.pt_id)
  return (
    <>
    <div className="flex flex-col gap-3 sm:hidden">
      <SemanaVisual
        dias={dias}
        idsEm={idsEm}
        nomes={nomes}
        corPorPt={corPorPt}
        hoje={hoje}
        diaAberto={diaAberto}
        aoTocarDia={(i) => setDiaAberto((atual) => (atual === i ? null : i))}
      />
      {diaAberto !== null && (
        <>
          <h3 className="px-0.5 text-[15px] font-semibold text-foreground">{nomeDoDia(dias, diaAberto)}</h3>
          <DiaSoLeitura dia={dias[diaAberto]} idsEm={idsEm} nomes={nomes} corPorPt={corPorPt} />
        </>
      )}
    </div>
    <div className="hidden overflow-x-auto sm:block">
      <div
        className="grid min-w-[620px] gap-px overflow-hidden rounded-lg border border-border-subtle bg-black/10 text-[10px] dark:bg-white/10"
        style={{ gridTemplateColumns: COLUNAS_GRELHA }}
      >
        <Cabecalho dias={dias} />
        {BLOCOS_HORARIO.map((bloco) => (
          <Fragment key={`${bloco.hora}-${bloco.minuto}`}>
            <div className="flex items-center whitespace-nowrap bg-surface px-1 py-0.5 text-[9px] text-muted">
              {bloco.intervalo}
            </div>
            {dias.map((dia) => {
              const atual = slots[chaveSlot(dia, bloco.hora, bloco.minuto)] ?? []
              return (
                <div
                  key={dia}
                  className="flex min-h-[1.25rem] items-center justify-center gap-0.5 bg-surface p-0.5 text-[9px] leading-tight"
                >
                  {atual.length === 0 ? (
                    <span className="text-center text-zinc-300 dark:text-zinc-700">—</span>
                  ) : (
                    [...atual]
                      .sort((a, b) => porNome(a.nome, b.nome))
                      .map((s) => (
                        <Insignia key={s.pt_id} nome={s.nome} cor={corDoPt(corPorPt, s.pt_id)} compacta={atual.length > 1} />
                      ))
                  )}
                </div>
              )
            })}
          </Fragment>
        ))}
      </div>
    </div>
    </>
  )
}

function estadoInicialDeSlots(slots: Record<string, SlotPt[]>): Record<string, string[]> {
  const estado: Record<string, string[]> = {}
  for (const [chave, lista] of Object.entries(slots)) {
    // Um turno gravado fora da grelha não entra: assim não se vê nem se
    // volta a gravar.
    if (!slotDentroDaGrelha(chave)) continue
    estado[chave] = lista.map((s) => s.pt_id)
  }
  return estado
}

// Texto estável do que uma escala contém — serve para saber se o que
// está gravado no servidor ainda é o mesmo de quando um rascunho foi
// começado.
function assinaturaEscala(estado: Record<string, string[]>): string {
  return Object.keys(estado)
    .filter((k) => estado[k].length > 0)
    .sort()
    .map((k) => `${k}=${[...estado[k]].sort().join(',')}`)
    .join(';')
}

type RascunhoEscala = { base: string; atribuicoes: Record<string, string[]> }

// Lê um rascunho guardado no browser, se foi feito sobre a escala que
// está gravada agora e ainda acrescenta alguma coisa a ela.
function lerRascunhoValido(chave: string, baseServidor: string): Record<string, string[]> | null {
  try {
    const bruto = window.sessionStorage.getItem(chave)
    if (!bruto) return null
    const rascunho = JSON.parse(bruto) as RascunhoEscala
    if (rascunho.base !== baseServidor) return null
    if (assinaturaEscala(rascunho.atribuicoes) === baseServidor) return null
    return rascunho.atribuicoes
  } catch {
    // Sem acesso ao armazenamento do browser (modo privado, etc.): a
    // grelha funciona na mesma, só não recupera rascunhos.
    return null
  }
}

const semSubscricao = () => () => {}

// O rascunho só existe no browser, por isso a grelha é montada duas
// vezes: primeiro tal como o servidor a desenhou (para o HTML bater
// certo) e, logo a seguir, já no browser, a ler o rascunho.
function GrelhaEditavel(props: PropsEditavel) {
  const noBrowser = useSyncExternalStore(
    semSubscricao,
    () => true,
    () => false
  )
  return <GrelhaEditavelInterior key={noBrowser ? 'browser' : 'servidor'} {...props} lerRascunho={noBrowser} />
}

function GrelhaEditavelInterior({
  dias,
  slots,
  corPorPt,
  hoje,
  pts,
  estudioSlug,
  estudioId,
  semana,
  guardar,
  lerRascunho,
}: PropsEditavel & { lerRascunho: boolean }) {
  // Telemóvel: o dia que se abriu com um toque para o planear.
  const [diaAberto, setDiaAberto] = useState<number | null>(null)
  // Rascunho: o que ainda não foi guardado fica também no browser
  // (sessionStorage, por estúdio e semana). A página pode recarregar a
  // meio — ao guardar o outro estúdio depois de sair uma versão nova da
  // app, ou com um F5 sem querer — e sem isto a escala por guardar
  // perdia-se. Só se recupera um rascunho feito sobre a mesma escala que
  // está gravada agora; se entretanto o servidor mudou, ignora-se.
  const chaveRascunho = `rc-escala-rascunho:${estudioSlug}:${semana}`
  const baseServidor = assinaturaEscala(estadoInicialDeSlots(slots))
  const [rascunhoInicial] = useState(() => (lerRascunho ? lerRascunhoValido(chaveRascunho, baseServidor) : null))

  const [atribuicoes, setAtribuicoes] = useState<Record<string, string[]>>(
    () => rascunhoInicial ?? estadoInicialDeSlots(slots)
  )
  const [abertaChave, setAbertaChave] = useState<string | null>(null)
  const [alterado, setAlterado] = useState(rascunhoInicial !== null)
  const [recuperado, setRecuperado] = useState(rascunhoInicial !== null)
  const [estadoGuardar, setEstadoGuardar] = useState<'idle' | 'guardado' | 'erro'>('idle')
  const [aGuardar, iniciarGuardar] = useTransition()
  const ptsPorId = new Map(pts.map((p) => [p.id, p.nome]))

  useEffect(() => {
    if (!alterado) return
    try {
      const rascunho: RascunhoEscala = { base: baseServidor, atribuicoes }
      window.sessionStorage.setItem(chaveRascunho, JSON.stringify(rascunho))
    } catch {
      // Ver nota acima.
    }
  }, [alterado, atribuicoes, baseServidor, chaveRascunho])

  const esquecerRascunho = () => {
    try {
      window.sessionStorage.removeItem(chaveRascunho)
    } catch {
      // Ver nota acima.
    }
  }

  // Volta ao que está gravado, deitando fora o que não foi guardado.
  const descartarAlteracoes = () => {
    esquecerRascunho()
    setAtribuicoes(estadoInicialDeSlots(slots))
    setAlterado(false)
    setRecuperado(false)
    setEstadoGuardar('idle')
  }

  // Modo "pintar": com um instrutor escolhido aqui, arrastar o rato por
  // cima de vários blocos marca-os todos de uma vez (o primeiro bloco
  // tocado decide se a passagem adiciona ou remove esse instrutor,
  // tal como arrastar um marcador — ou apagá-lo — por cima de texto).
  // Sem ninguém escolhido, cada bloco continua a abrir a lista
  // completa para escolhas precisas (vários instrutores no mesmo
  // bloco), exatamente como antes.
  const [ptAtivoId, setPtAtivoId] = useState<string | null>(null)
  const [arrastando, setArrastando] = useState<{ adicionar: boolean } | null>(null)

  const aplicarPt = (chave: string, ptId: string, adicionar: boolean) => {
    setAtribuicoes((atual) => {
      const lista = atual[chave] ?? []
      const jaTem = lista.includes(ptId)
      if (adicionar === jaTem) return atual
      const nova = adicionar ? [...lista, ptId] : lista.filter((id) => id !== ptId)
      return { ...atual, [chave]: nova }
    })
    setAlterado(true)
    setEstadoGuardar('idle')
  }

  const alternarPt = (chave: string, ptId: string) => {
    const lista = atribuicoes[chave] ?? []
    aplicarPt(chave, ptId, !lista.includes(ptId))
  }

  // Termina sempre o arrasto ao soltar o rato, mesmo que seja fora de
  // um bloco (ex.: o cursor saiu da grelha antes de soltar).
  useEffect(() => {
    if (!arrastando) return
    function soltar() {
      setArrastando(null)
    }
    window.addEventListener('mouseup', soltar)
    return () => window.removeEventListener('mouseup', soltar)
  }, [arrastando])

  const guardarAlteracoes = () => {
    const atribuicoesParaEnviar: AtribuicaoSlot[] = Object.entries(atribuicoes)
      .filter(([, ptIds]) => ptIds.length > 0)
      .map(([chave, ptIds]) => {
        const [data, horaStr, minutoStr] = chave.split('_')
        return { data, hora: Number(horaStr), minuto: Number(minutoStr), pt_ids: ptIds }
      })

    iniciarGuardar(async () => {
      const resultado = await guardar({
        estudioSlug,
        estudioId,
        semana,
        atribuicoes: atribuicoesParaEnviar,
      })
      setEstadoGuardar('error' in resultado ? 'erro' : 'guardado')
      if (!('error' in resultado)) {
        setAlterado(false)
        setRecuperado(false)
        esquecerRascunho()
      }
    })
  }

  // Os botões de "Pintar com" aparecem por cima da grelha no computador
  // e na barra do fundo no telemóvel.
  const botoesPintar = pts.map((p) => {
    const ativo = ptAtivoId === p.id
    const cor = corDoPt(corPorPt, p.id)
    return (
      <button
        key={p.id}
        type="button"
        aria-pressed={ativo}
        onClick={() => {
          setPtAtivoId((atual) => (atual === p.id ? null : p.id))
          setAbertaChave(null)
        }}
        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium transition-all max-sm:px-3.5 max-sm:text-[13px] ${
          ativo ? 'ring-2 ring-offset-1' : 'opacity-70 hover:opacity-100 max-sm:opacity-100'
        }`}
        style={{ background: cor.bg, color: cor.tx, ...(ativo ? { boxShadow: `0 0 0 2px ${cor.tx}` } : {}) }}
      >
        {p.nome}
      </button>
    )
  })

  return (
    <div>
      {pts.length > 0 && (
        <div className="mb-2 flex flex-wrap items-center gap-1.5 max-sm:hidden">
          <span className="text-[11px] font-medium text-muted">Pintar com:</span>
          {botoesPintar}
        </div>
      )}
      <div className="flex flex-col gap-3 sm:hidden">
        <SemanaVisual
          dias={dias}
          idsEm={(chave) => atribuicoes[chave] ?? []}
          nomes={ptsPorId}
          corPorPt={corPorPt}
          hoje={hoje}
          diaAberto={diaAberto}
          aoTocarDia={(i) => {
            setDiaAberto((atual) => (atual === i ? null : i))
            setAbertaChave(null)
          }}
        />
        {diaAberto === null ? (
          <p className="px-0.5 text-[13px] text-muted">Toque num dia para o planear.</p>
        ) : (
          <>
            <h3 className="px-0.5 text-[15px] font-semibold text-foreground">{nomeDoDia(dias, diaAberto)}</h3>
            <DiaEditavel
              dia={dias[diaAberto]}
              idsEm={(chave) => atribuicoes[chave] ?? []}
              pts={pts}
              corPorPt={corPorPt}
              ptAtivoId={ptAtivoId}
              abertaChave={abertaChave}
              aoAbrir={setAbertaChave}
              aoAlternar={alternarPt}
            />
          </>
        )}
        <HorasTelemovel
          indice={diaAberto}
          blocosPorPt={contarBlocos(dias, (chave) => atribuicoes[chave] ?? [])}
          nomes={ptsPorId}
          corPorPt={corPorPt}
        />
      </div>
      <div className="hidden overflow-x-auto sm:block">
        <div
          className={`grid min-w-[620px] gap-px overflow-hidden rounded-lg border border-border-subtle bg-black/10 text-[10px] dark:bg-white/10 ${ptAtivoId ? 'select-none' : ''}`}
          style={{ gridTemplateColumns: COLUNAS_GRELHA, marginRight: LARGURA_TOTAL + 1 }}
        >
          <Cabecalho dias={dias} />
          {BLOCOS_HORARIO.map((bloco) => (
            <Fragment key={`${bloco.hora}-${bloco.minuto}`}>
              <div className="flex items-center whitespace-nowrap bg-surface px-1 py-0.5 text-[9px] text-muted">
                {bloco.intervalo}
              </div>
              {dias.map((dia) => {
                const chave = chaveSlot(dia, bloco.hora, bloco.minuto)
                const ptIdsAtuais = atribuicoes[chave] ?? []
                const aberta = abertaChave === chave && !ptAtivoId

                if (aberta) {
                  return (
                    <div
                      key={dia}
                      className="flex max-h-32 flex-col gap-0.5 overflow-y-auto bg-teal-50 p-1 dark:bg-teal-950"
                    >
                      {pts.map((p) => (
                        <label key={p.id} className="flex items-center gap-1 text-[10px]">
                          <input
                            type="checkbox"
                            checked={ptIdsAtuais.includes(p.id)}
                            onChange={() => alternarPt(chave, p.id)}
                          />
                          <span className="truncate">{p.nome}</span>
                        </label>
                      ))}
                      <button
                        type="button"
                        onClick={() => setAbertaChave(null)}
                        className="mt-0.5 self-start text-[9px] text-muted underline"
                      >
                        Fechar
                      </button>
                    </div>
                  )
                }

                const ptAtivoNesteSlot = ptAtivoId ? ptIdsAtuais.includes(ptAtivoId) : false

                return (
                  <button
                    key={dia}
                    type="button"
                    onMouseDown={
                      ptAtivoId
                        ? (e) => {
                            e.preventDefault()
                            const adicionar = !ptAtivoNesteSlot
                            aplicarPt(chave, ptAtivoId, adicionar)
                            setArrastando({ adicionar })
                          }
                        : undefined
                    }
                    onMouseEnter={
                      ptAtivoId && arrastando ? () => aplicarPt(chave, ptAtivoId, arrastando.adicionar) : undefined
                    }
                    onClick={ptAtivoId ? undefined : () => setAbertaChave(chave)}
                    className={`flex min-h-[1.25rem] items-center justify-center gap-0.5 p-0.5 text-[9px] leading-tight ${
                      ptAtivoId
                        ? `cursor-pointer ${ptAtivoNesteSlot ? '' : 'bg-surface hover:bg-foreground/[.05]'}`
                        : 'bg-surface hover:bg-foreground/[.05]'
                    }`}
                    style={ptAtivoId && ptAtivoNesteSlot ? { background: corDoPt(corPorPt, ptAtivoId).bg } : undefined}
                  >
                    {ptIdsAtuais.length === 0 ? (
                      <span className="text-center text-zinc-300 dark:text-zinc-700">+</span>
                    ) : (
                      [...ptIdsAtuais]
                        .sort((a, b) => porNome(ptsPorId.get(a) ?? '', ptsPorId.get(b) ?? ''))
                        .map((id) => (
                          <Insignia
                            key={id}
                            nome={ptsPorId.get(id) ?? '—'}
                            cor={corDoPt(corPorPt, id)}
                            compacta={ptIdsAtuais.length > 1}
                          />
                        ))
                    )}
                  </button>
                )
              })}
            </Fragment>
          ))}
        </div>
        <ResumoHoras
          dias={dias}
          blocosPorPt={contarBlocos(dias, (chave) => atribuicoes[chave] ?? [])}
          nomes={ptsPorId}
          corPorPt={corPorPt}
        />
      </div>

      {/* No telemóvel esta barra fica presa ao fundo do ecrã enquanto se
          percorre o dia: escolher com quem pintar e guardar sem ter de
          voltar ao cimo. */}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 max-sm:sticky max-sm:bottom-0 max-sm:z-[5] max-sm:-mx-4 max-sm:border-t max-sm:border-border-subtle max-sm:bg-background max-sm:px-4 max-sm:pt-2 max-sm:pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {pts.length > 0 && (
          <div className="-mx-4 flex w-[calc(100%+2rem)] items-center gap-1.5 overflow-x-auto px-4 py-1 sm:hidden">
            <span className="shrink-0 text-[11px] font-medium text-muted">Pintar com</span>
            {botoesPintar}
          </div>
        )}
        <button
          type="button"
          onClick={guardarAlteracoes}
          disabled={aGuardar}
          className="rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-black shadow-pop hover:bg-brand-strong hover:shadow-card-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {aGuardar ? 'A guardar…' : 'Guardar alterações'}
        </button>
        {estadoGuardar === 'guardado' && (
          <span className="text-xs text-teal-700 dark:text-teal-400">Guardado ✓</span>
        )}
        {estadoGuardar === 'erro' && (
          <span className="text-xs text-red-600">Não foi possível guardar — tenta outra vez.</span>
        )}
        {estadoGuardar === 'idle' && alterado && (
          <span className="text-xs text-amber-600">
            {recuperado
              ? 'Recuperei alterações que não tinham sido guardadas — confirma e guarda.'
              : 'Há alterações por guardar.'}
          </span>
        )}
        {alterado && !aGuardar && (
          <button type="button" onClick={descartarAlteracoes} className="text-xs text-muted underline hover:text-foreground">
            Descartar
          </button>
        )}
      </div>
    </div>
  )
}
