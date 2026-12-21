'use client'

import MolduraJanela from '@/components/janela/MolduraJanela'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Repeat, Sparkles, Trash2, UserMinus, UserPlus, X } from 'lucide-react'
import CamposSessaoExperimental, { type LeadOpcao } from '@/components/CamposSessaoExperimental'
import { normalizarTexto } from '@/lib/texto'
import {
  apagarAulaRapido,
  cancelarAula,
  inscreverExperimentalNaAula,
  inscreverNaAula,
  mudarAulaRapido,
  mudarInscricao,
  reabrirAula,
  removerInscricao,
  type ResultadoAula,
} from './actions'
import type { EscopoAula, EstadoInscricao } from '@/lib/data/aulas'
import { confirmar } from '@/components/confirmar'

export type InscritoNaJanela = {
  id: string
  // null = pessoa em sessão experimental (ainda não é cliente).
  clienteId: string | null
  experimental: boolean
  nome: string
  estado: EstadoInscricao
  origem: 'equipa' | 'cliente'
  // Estado da pessoa neste serviço (Ativo, Pendente…), ou null se não
  // está inscrita no serviço.
  estadoServico: string | null
}

export type ClienteOpcaoAula = { id: string; nome: string; estadoServico: string | null }

export type AulaNaJanela = {
  id: string
  servicoNome: string
  data: string
  dataLabel: string
  // O horário semanal que a gerou (null = aula avulsa).
  horarioId: string | null
  horaInicio: string
  duracaoMin: number
  instrutorId: string | null
  lotacao: number
  estado: 'Aberta' | 'Cancelada'
  motivoCancelamento: string | null
}

const ESTILO_INSCRICAO: Record<EstadoInscricao, string> = {
  Inscrito: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200',
  Presente: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200',
  Faltou: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200',
  Cancelada: 'bg-zinc-100 text-zinc-500 line-through dark:bg-zinc-800',
}

const campoCls =
  'rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-sm text-zinc-900 outline-none focus:border-brand pointer-coarse:py-2.5 pointer-coarse:text-base'
const botaoCls =
  'rounded-full border border-border-strong bg-surface px-3 py-1.5 text-xs font-semibold hover:bg-brand/[.08] pointer-coarse:px-4 pointer-coarse:py-2.5 pointer-coarse:text-sm'

const ESCOPOS: { valor: EscopoAula; rotulo: string }[] = [
  { valor: 'um', rotulo: 'Só esta' },
  { valor: 'seguintes', rotulo: 'Esta e as seguintes' },
  { valor: 'serie', rotulo: 'Todas' },
]

// A janela de uma aula: quem está inscrito (com presença), inscrever
// mais alguém (até à lotação), e mudar a aula (dia, hora, duração,
// lotação, instrutor), cancelá-la ou apagá-la. Numa aula que se repete,
// mudar e apagar perguntam a que aulas aplicar — só esta, esta e as
// seguintes, ou todas — como nos treinos da Agenda. Fica aberta depois
// de cada ação, para se fazerem várias.
export default function JanelaAula({
  estudioSlug,
  aula,
  inscritos,
  listaEspera = [],
  clientes,
  leads,
  estudioId,
  instrutores,
  podeEscrever,
  basePath,
  servicoParam,
  fecharHref,
}: {
  estudioSlug: string
  aula: AulaNaJanela
  inscritos: InscritoNaJanela[]
  // Por ordem: quem pediu primeiro entra primeiro, se vagar um lugar.
  listaEspera?: { id: string; nome: string }[]
  clientes: ClienteOpcaoAula[]
  // Leads do CRM, para a sessão experimental de quem ainda não é cliente.
  leads: LeadOpcao[]
  estudioId: number
  instrutores: { id: string; nome: string }[]
  podeEscrever: boolean
  basePath: string
  servicoParam: string | null
  fecharHref: string
}) {
  const router = useRouter()
  const [aGravar, iniciar] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  const [pesquisa, setPesquisa] = useState('')
  const [editar, setEditar] = useState(false)
  const [escopo, setEscopo] = useState<EscopoAula>('um')
  const [apagar, setApagar] = useState(false)
  // "Cancelar a aula": o motivo escreve-se aqui (antes era uma caixa do browser).
  const [cancelar, setCancelar] = useState(false)
  const [motivo, setMotivo] = useState('')
  // Formulário "sessão experimental" (pessoa que ainda não é cliente).
  const [experimental, setExperimental] = useState(false)
  const repete = !!aula.horarioId

  const ativos = inscritos.filter((i) => i.estado !== 'Cancelada')
  const cheia = ativos.length >= aula.lotacao
  const jaInscritos = new Set(ativos.map((i) => i.clienteId).filter((id): id is string => !!id))

  const sugestoes = useMemo(() => {
    const alvo = normalizarTexto(pesquisa)
    return clientes
      .filter((c) => !jaInscritos.has(c.id))
      .filter((c) => !alvo || alvo.split(/\s+/).every((p) => normalizarTexto(c.nome).includes(p)))
      .slice(0, 8)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clientes, pesquisa, inscritos])

  function correr(acao: () => Promise<ResultadoAula>) {
    setErro(null)
    iniciar(async () => {
      const r = await acao()
      if ('error' in r) setErro(r.error)
      else router.refresh()
    })
  }

  function fechar() {
    router.replace(fecharHref, { scroll: false })
  }

  // O endereço desta janela (ou só da página) na semana de um dado dia.
  function endereco(data: string | null, extra: Record<string, string> = {}) {
    const p = new URLSearchParams()
    if (data) p.set('data', data)
    if (servicoParam) p.set('servico', servicoParam)
    for (const [k, v] of Object.entries(extra)) p.set(k, v)
    const q = p.toString()
    return q ? `${basePath}?${q}` : basePath
  }

  function guardar(f: FormData) {
    const data = (f.get('data') as string) || aula.data
    setErro(null)
    iniciar(async () => {
      const r = await mudarAulaRapido({
        estudioSlug,
        aulaId: aula.id,
        escopo: repete ? escopo : 'um',
        data,
        horaInicio: f.get('hora_inicio') as string,
        duracaoMin: Number(f.get('duracao_min')) || aula.duracaoMin,
        lotacao: Number(f.get('lotacao')) || null,
        instrutorId: (f.get('instrutor_id') as string) || null,
      })
      if ('error' in r) setErro(r.error)
      // A aula pode ter passado para outra semana: a janela segue-a.
      else if (data !== aula.data) router.replace(endereco(data, { aula: aula.id }), { scroll: false })
      else router.refresh()
    })
  }

  async function apagarAula(alcance: EscopoAula) {
    const aviso =
      alcance === 'serie'
        ? 'Apagar todas as aulas desta série? O horário semanal deixa de abrir aulas. As aulas com inscritos ou presenças ficam.'
        : alcance === 'seguintes'
          ? 'Apagar esta aula e as seguintes? O horário semanal acaba na véspera. As aulas com inscritos ficam.'
          : 'Apagar esta aula?'
    if (!(await confirmar(aviso))) return
    setErro(null)
    iniciar(async () => {
      const r = await apagarAulaRapido({ estudioSlug, aulaId: aula.id, escopo: alcance })
      if ('error' in r) setErro(r.error)
      else {
        const extra: Record<string, string> = { ok: 'aulas-apagadas' }
        if (r.ficaram > 0) extra.ficaram = String(r.ficaram)
        router.replace(endereco(aula.data, extra), { scroll: false })
      }
    })
  }

  return (
    <MolduraJanela titulo="Aula" largura="max-w-xl" aoFechar={fechar}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-foreground">
              {aula.servicoNome} · {aula.horaInicio}
            </h2>
            <p className="text-xs text-muted">
              {aula.dataLabel} · {aula.duracaoMin} min · {instrutores.find((p) => p.id === aula.instrutorId)?.nome ?? 'sem instrutor'}
            </p>
            {repete && (
              <p className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-muted">
                <Repeat className="h-3 w-3" /> Repete-se todas as semanas
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                aula.estado === 'Cancelada'
                  ? 'bg-zinc-200 text-zinc-600'
                  : cheia
                    ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
              }`}
            >
              {aula.estado === 'Cancelada' ? 'Cancelada' : `${ativos.length}/${aula.lotacao}${cheia ? ' · cheia' : ''}`}
            </span>
            <button
              type="button"
              onClick={fechar}
              aria-label="Fechar"
              className="flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-foreground/[.08] hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {erro && <p className="mt-2 rounded-md bg-red-500/15 px-3 py-2 text-sm text-red-700 dark:text-red-300">{erro}</p>}
        {aula.estado === 'Cancelada' && (
          <p className="mt-2 rounded-md bg-zinc-100 px-3 py-2 text-sm text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
            Aula cancelada{aula.motivoCancelamento ? ` — ${aula.motivoCancelamento}` : ''}.
          </p>
        )}

        <fieldset disabled={aGravar} className={`min-w-0 ${aGravar ? 'opacity-60' : ''}`}>
          <h3 className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted">Inscritos</h3>
          {inscritos.length === 0 && <p className="mt-1 text-sm text-muted">Ainda ninguém se inscreveu.</p>}
          <ul className="mt-1 flex flex-col divide-y divide-border-subtle">
            {inscritos.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-2 py-1.5 text-sm">
                <span className={`flex-1 font-medium ${i.estado === 'Cancelada' ? 'text-muted line-through' : 'text-foreground'}`}>
                  {i.nome}
                  {i.experimental && (
                    <span className="ml-1.5 rounded-full bg-violet-100 px-1.5 py-0.5 text-[11px] font-semibold text-violet-800 dark:bg-violet-950 dark:text-violet-200">
                      Experimental
                    </span>
                  )}
                  {i.estadoServico && i.estadoServico !== 'Ativo' && (
                    <span className="ml-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">({i.estadoServico} no serviço)</span>
                  )}
                  {!i.experimental && !i.estadoServico && (
                    <span className="ml-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">(sem inscrição no serviço)</span>
                  )}
                  {i.origem === 'cliente' && <span className="ml-1.5 text-[11px] text-muted">· pela app</span>}
                </span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${ESTILO_INSCRICAO[i.estado]}`}>{i.estado}</span>
                {podeEscrever && aula.estado === 'Aberta' && (
                  <span className="flex gap-1">
                    {i.estado !== 'Presente' && i.estado !== 'Cancelada' && (
                      <button
                        type="button"
                        title="Marcar presente"
                        onClick={() => correr(() => mudarInscricao({ estudioSlug, inscricaoId: i.id, estado: 'Presente' }))}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-emerald-600/40 text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {i.estado !== 'Faltou' && i.estado !== 'Cancelada' && (
                      <button
                        type="button"
                        title="Marcar falta"
                        onClick={() => correr(() => mudarInscricao({ estudioSlug, inscricaoId: i.id, estado: 'Faltou' }))}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-red-600/40 text-xs font-bold text-red-700 hover:bg-red-50 dark:hover:bg-red-950"
                      >
                        F
                      </button>
                    )}
                    {i.estado === 'Cancelada' ? (
                      <button
                        type="button"
                        title="Voltar a inscrever"
                        disabled={cheia}
                        onClick={() => correr(() => mudarInscricao({ estudioSlug, inscricaoId: i.id, estado: 'Inscrito' }))}
                        className="rounded-full border border-border-strong bg-surface px-2 py-1 text-[11px] font-semibold hover:bg-brand/[.08] disabled:opacity-40"
                      >
                        Reinscrever
                      </button>
                    ) : (
                      <>
                        {i.estado !== 'Inscrito' && (
                          <button
                            type="button"
                            title="Desfazer (volta a Inscrito)"
                            onClick={() => correr(() => mudarInscricao({ estudioSlug, inscricaoId: i.id, estado: 'Inscrito' }))}
                            className="rounded-full border border-border-strong bg-surface px-2 py-1 text-[11px] font-semibold hover:bg-brand/[.08]"
                          >
                            Desfazer
                          </button>
                        )}
                        <button
                          type="button"
                          title="Desistiu: cancelar a inscrição (liberta o lugar e fica no histórico como cancelada)"
                          onClick={() => correr(() => mudarInscricao({ estudioSlug, inscricaoId: i.id, estado: 'Cancelada' }))}
                          className="flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-foreground/[.08] hover:text-red-600"
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      title="Remover — inscrito por engano (apaga a inscrição, sem ficar no histórico)"
                      aria-label={`Remover ${i.nome} desta aula`}
                      onClick={() => {
                        confirmar(`Remover ${i.nome} desta aula? A inscrição é apagada (para quando foi um engano).`).then((ok) => {
                          if (ok) correr(() => removerInscricao({ estudioSlug, inscricaoId: i.id }))
                        })
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ul>

          {listaEspera.length > 0 && (
            <>
              <h3 className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted">Lista de espera</h3>
              <ol className="mt-1 flex flex-col divide-y divide-border-subtle">
                {listaEspera.map((e, n) => (
                  <li key={e.id} className="flex items-center gap-2 py-1.5 text-sm text-foreground">
                    <span className="w-5 text-right text-xs font-semibold tabular-nums text-muted">{n + 1}.</span>
                    <span className="font-medium">{e.nome}</span>
                    <span className="text-[11px] text-muted">· pela app</span>
                  </li>
                ))}
              </ol>
              <p className="mt-1 text-xs text-muted">Se vagar um lugar, o primeiro entra sozinho (até 2 horas antes) e recebe um aviso.</p>
            </>
          )}

          {podeEscrever && aula.estado === 'Aberta' && (
            <div className="mt-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Inscrever</h3>
              {cheia ? (
                <p className="mt-1 text-sm text-red-700 dark:text-red-300">A aula está cheia ({aula.lotacao} lugares).</p>
              ) : (
                <>
                  <input
                    value={pesquisa}
                    onChange={(e) => setPesquisa(e.target.value)}
                    placeholder="Procurar cliente…"
                    aria-label="Procurar cliente para inscrever"
                    className={`${campoCls} mt-1 w-full`}
                  />
                  <ul className="mt-1 flex flex-col">
                    {sugestoes.map((c) => (
                      <li key={c.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setPesquisa('')
                            correr(() => inscreverNaAula({ estudioSlug, aulaId: aula.id, clienteId: c.id }))
                          }}
                          className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-brand/[.08]"
                        >
                          <UserPlus className="h-3.5 w-3.5 shrink-0 text-muted" />
                          <span className="flex-1">{c.nome}</span>
                          <span className="text-[11px] text-muted">{c.estadoServico ? `${c.estadoServico} no serviço` : 'sem o serviço'}</span>
                        </button>
                      </li>
                    ))}
                    {sugestoes.length === 0 && <li className="px-2 py-1.5 text-sm text-muted">Nenhum cliente encontrado.</li>}
                  </ul>

                  {/* Quem vem experimentar e ainda não é cliente: fica na
                      aula com o nome e o telemóvel (ou a lead do CRM) e
                      ocupa um lugar como os outros. */}
                  {!experimental ? (
                    <button
                      type="button"
                      onClick={() => setExperimental(true)}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-violet-400 bg-violet-50 px-3 py-1.5 text-xs font-bold text-violet-800 hover:bg-violet-100 pointer-coarse:py-2.5 pointer-coarse:text-sm dark:bg-violet-950 dark:text-violet-200"
                    >
                      <Sparkles className="h-3.5 w-3.5" /> Sessão experimental (não é cliente)
                    </button>
                  ) : (
                    <form
                      className="mt-2 flex flex-col gap-3 rounded-lg border border-violet-300 bg-violet-50/60 p-3 dark:border-violet-800 dark:bg-violet-950/40"
                      onSubmit={(e) => {
                        e.preventDefault()
                        const f = new FormData(e.currentTarget)
                        const nome = String(f.get('titulo') ?? '').trim()
                        if (!nome) {
                          setErro('Escreve o nome da pessoa que vem experimentar.')
                          return
                        }
                        setErro(null)
                        iniciar(async () => {
                          const r = await inscreverExperimentalNaAula({
                            estudioSlug,
                            aulaId: aula.id,
                            nome,
                            telefone: String(f.get('telefone') ?? '').trim() || null,
                            leadId: String(f.get('lead_id') ?? '') || null,
                          })
                          if ('error' in r) setErro(r.error)
                          else {
                            setExperimental(false)
                            router.refresh()
                          }
                        })
                      }}
                    >
                      <p className="text-xs font-semibold text-violet-900 dark:text-violet-200">Ainda não é cliente. Conta para a lotação da aula.</p>
                      <CamposSessaoExperimental leads={leads} estudioSlug={estudioSlug} estudioId={estudioId} semTipoDeVisita />
                      <div className="flex gap-2">
                        <button type="submit" className="rounded-full bg-brand px-4 py-1.5 text-sm font-bold text-black hover:bg-brand-strong pointer-coarse:py-2.5">
                          Adicionar à aula
                        </button>
                        <button type="button" onClick={() => setExperimental(false)} className={botaoCls}>
                          Cancelar
                        </button>
                      </div>
                    </form>
                  )}
                </>
              )}
            </div>
          )}

          {podeEscrever && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
              <button
                type="button"
                onClick={() => {
                  setEditar((v) => !v)
                  setApagar(false)
                  setCancelar(false)
                }}
                aria-expanded={editar}
                className={botaoCls}
              >
                {editar ? 'Fechar alterações' : 'Alterar a aula'}
              </button>
              {aula.estado === 'Aberta' ? (
                <button
                  type="button"
                  onClick={() => {
                    setCancelar((v) => !v)
                    setApagar(false)
                    setEditar(false)
                  }}
                  aria-expanded={cancelar}
                  className={`${botaoCls} border-red-600/40 text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950`}
                >
                  Cancelar a aula
                </button>
              ) : (
                <button type="button" onClick={() => correr(() => reabrirAula({ estudioSlug, aulaId: aula.id }))} className={botaoCls}>
                  Reabrir a aula
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setApagar((v) => !v)
                  setEditar(false)
                  setCancelar(false)
                }}
                aria-expanded={apagar}
                className={`${botaoCls} ml-auto inline-flex items-center gap-1 text-muted hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950`}
              >
                <Trash2 className="h-3.5 w-3.5" /> Apagar
              </button>
            </div>
          )}

          {podeEscrever && cancelar && aula.estado === 'Aberta' && (
            <div className="mt-2 rounded-xl border border-red-600/30 bg-red-50/60 p-3 dark:bg-red-950/30">
              <p className="text-xs text-muted">
                {ativos.length > 0
                  ? `A aula fica no mapa como cancelada. Há ${ativos.length} inscrito(s): avisa-os.`
                  : 'A aula fica no mapa como cancelada.'}
              </p>
              <label className="mt-2 flex flex-col gap-1 text-xs font-medium text-muted">
                Motivo (opcional)
                <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={200} className={campoCls} />
              </label>
              <button
                type="button"
                disabled={aGravar}
                onClick={async () => {
                  if (!(await confirmar(ativos.length > 0 ? `Cancelar a aula? Há ${ativos.length} inscrito(s).` : 'Cancelar a aula?', { botao: 'Sim, cancelar a aula', perigo: true }))) return
                  correr(() => cancelarAula({ estudioSlug, aulaId: aula.id, motivo: motivo.trim() || null }))
                  setCancelar(false)
                }}
                className={`${botaoCls} mt-2 border-red-600/40 text-red-700 hover:bg-red-100 dark:text-red-300 dark:hover:bg-red-950`}
              >
                Confirmar cancelamento
              </button>
            </div>
          )}

          {podeEscrever && apagar && (
            <div className="mt-2 rounded-xl border border-red-600/30 bg-red-50/60 p-3 dark:bg-red-950/30">
              <p className="text-xs text-muted">
                {repete
                  ? 'Apagar tira a aula do mapa (não fica como cancelada). As aulas com inscritos nunca são apagadas — cancela-as, para avisares as pessoas.'
                  : 'Apagar tira a aula do mapa (não fica como cancelada). Se tiver inscritos, cancela-a em vez de a apagar.'}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" onClick={() => apagarAula('um')} className={`${botaoCls} border-red-600/40 text-red-700 hover:bg-red-100 dark:text-red-300 dark:hover:bg-red-950`}>
                  {repete ? 'Só esta' : 'Apagar esta aula'}
                </button>
                {repete && (
                  <>
                    <button type="button" onClick={() => apagarAula('seguintes')} className={`${botaoCls} border-red-600/40 text-red-700 hover:bg-red-100 dark:text-red-300 dark:hover:bg-red-950`}>
                      Esta e as seguintes
                    </button>
                    <button type="button" onClick={() => apagarAula('serie')} className={`${botaoCls} border-red-600/40 text-red-700 hover:bg-red-100 dark:text-red-300 dark:hover:bg-red-950`}>
                      Todas as da série
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {podeEscrever && editar && (
            <form
              className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3"
              onSubmit={(e) => {
                e.preventDefault()
                guardar(new FormData(e.currentTarget))
              }}
            >
              <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                Dia
                <input name="data" type="date" required defaultValue={aula.data} className={campoCls} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                Hora
                <input name="hora_inicio" type="time" required defaultValue={aula.horaInicio} className={campoCls} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                Duração (min)
                <input name="duracao_min" type="number" inputMode="numeric" min={10} max={240} defaultValue={aula.duracaoMin} className={campoCls} />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-muted">
                Lotação
                <input name="lotacao" type="number" inputMode="numeric" min={1} max={50} defaultValue={aula.lotacao} className={campoCls} />
              </label>
              <label className="col-span-2 flex flex-col gap-1 text-xs font-medium text-muted">
                Instrutor
                <select name="instrutor_id" defaultValue={aula.instrutorId ?? ''} className={campoCls}>
                  <option value="">—</option>
                  {instrutores.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                    </option>
                  ))}
                </select>
              </label>
              {repete && (
                <fieldset className="col-span-2 flex flex-col gap-1.5 sm:col-span-3">
                  <legend className="text-xs font-semibold text-muted">Ao guardar, aplicar a</legend>
                  <div className="mt-1 grid grid-cols-3 gap-1 segmentos">
                    {ESCOPOS.map((o) => (
                      <button
                        key={o.valor}
                        type="button"
                        aria-pressed={escopo === o.valor}
                        onClick={() => setEscopo(o.valor)}
                        className={`rounded-full px-2 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:py-2.5 ${
                          escopo === o.valor ? 'bg-surface text-foreground shadow-sm' : 'text-muted hover:text-foreground'
                        }`}
                      >
                        {o.rotulo}
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-muted">
                    {escopo === 'um'
                      ? 'Muda só esta aula; o horário semanal fica como está.'
                      : escopo === 'seguintes'
                        ? 'Muda esta aula, as seguintes e o horário semanal daqui em diante.'
                        : 'Muda todas as aulas da série ainda por acontecer e o horário semanal.'}
                  </p>
                </fieldset>
              )}
              <button
                type="submit"
                className="col-span-2 justify-self-start rounded-full bg-brand px-4 py-1.5 text-xs font-bold text-black hover:bg-brand-strong sm:col-span-3 pointer-coarse:py-2.5 pointer-coarse:text-sm"
              >
                Guardar
              </button>
            </form>
          )}
        </fieldset>
        {aGravar && <p className="mt-2 text-xs text-muted">A gravar…</p>}
    </MolduraJanela>
  )
}
