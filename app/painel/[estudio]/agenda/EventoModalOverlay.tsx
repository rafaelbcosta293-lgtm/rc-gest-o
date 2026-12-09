'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from '@/components/LinkRapido'
import { X, Trash2, Ban, RotateCcw, ClipboardCheck, ClipboardX, Gauge } from 'lucide-react'
import ClienteCombobox, { type ClienteOpcao } from '@/components/ClienteCombobox'
import CamposSessaoExperimental, { type LeadOpcao } from '@/components/CamposSessaoExperimental'
import { MAX_MOTIVO_DESMARCACAO, MOTIVOS_DESMARCACAO, TIPOS_EVENTO_AGENDA } from '@/lib/data/agenda'
import type { TipoEventoAgenda as TipoEvento } from '@/lib/supabase/database.types'
import type { EscopoApagar, EscopoEditar } from './actions'
import type { EstadoModal, PtOpcao, EstudioOpcao } from './AgendaInterativa'
import { estadoDoPlano, exigeInstrutor } from '@/lib/data/controloInstrutores'
import { planearTreinoDoEvento } from '../treinos/[clienteId]/treino/actions'

const inputCls =
  'w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-brand pointer-coarse:py-2.5 pointer-coarse:text-base'

const DURACOES_COMUNS = [30, 40, 45, 60, 90, 120]

// Ficha de criar/editar evento — carregada à parte (ver AgendaInterativa.tsx,
// next/dynamic) e só pedida ao browser quando se abre mesmo o modal, em vez
// de entrar sempre no bundle inicial da Agenda (a página mais visitada).
// O botão Guardar está fora do <form> (na barra de cima da folha): liga-se a ele por este id.
const ID_FORMULARIO = 'formulario-evento-agenda'

export default function EventoModalOverlay({
  modal,
  clientes,
  outroEstudio,
  clientesOutroEstudio,
  leads,
  pts,
  estudioId,
  erro,
  aPendente,
  slug,
  onFechar,
  onSubmeter,
  onDesmarcar,
  onGuardarMotivo,
  onReativar,
  onApagar,
  onPararSerie,
  somenteLeitura,
}: {
  modal: Extract<EstadoModal, { aberto: true }>
  clientes: ClienteOpcao[]
  outroEstudio: EstudioOpcao | null
  clientesOutroEstudio: ClienteOpcao[]
  leads: LeadOpcao[]
  pts: PtOpcao[]
  estudioId: number
  erro: string | null
  aPendente: boolean
  slug: string
  onFechar: () => void
  onSubmeter: (formData: FormData, clienteIds: string[]) => void
  onDesmarcar: (contarComoRealizado: boolean, foiRemarcado: boolean, motivo: string) => void
  // Acrescentar ou corrigir o motivo de um evento já desmarcado.
  onGuardarMotivo: (motivo: string) => void
  onReativar: () => void
  onApagar: (escopo: EscopoApagar) => void
  onPararSerie: () => void
  somenteLeitura: boolean
}) {
  const editar = modal.modo === 'editar'
  const evento = modal.modo === 'editar' ? modal.evento : null
  const dataDefault = modal.modo === 'editar' ? modal.evento.data : modal.data
  const horaDefault = modal.modo === 'editar' ? modal.evento.hora_inicio.slice(0, 5) : modal.horaInicio
  const duracaoDefault = modal.modo === 'editar' ? modal.evento.duracao_min : modal.duracaoMin

  const [tipo, setTipo] = useState<TipoEvento>(evento?.tipo ?? 'Treino')

  // "Planear este treino": um toque abre o plano deste treino (cria-o se
  // ainda não existir) — sem passos pelo meio.
  const router = useRouter()
  const [aAbrirPlano, iniciarAbrirPlano] = useTransition()
  const [planoAAbrir, setPlanoAAbrir] = useState<string | null>(null)
  const [erroPlano, setErroPlano] = useState<string | null>(null)
  const abrirPlano = (clienteId: string, eventoId: string) => {
    setErroPlano(null)
    setPlanoAAbrir(eventoId)
    iniciarAbrirPlano(async () => {
      const resultado = await planearTreinoDoEvento({ estudioSlug: slug, estudioId, clienteId, eventoId })
      if ('error' in resultado) {
        setErroPlano(resultado.error)
        setPlanoAAbrir(null)
        return
      }
      router.push(resultado.href)
    })
  }
  const experimental = tipo === 'Sessão experimental'
  // Sessão experimental a dois: a outra linha do mesmo grupo.
  const outraPessoa =
    modal.modo === 'editar' && modal.evento.tipo === 'Sessão experimental'
      ? (modal.grupo.find((e) => e.id !== modal.evento.id) ?? null)
      : null

  // Desmarcar não é imediato — pede sempre, antes, se o treino foi
  // realizado mesmo assim ou não (obrigatório, sem omissão possível),
  // para a ficha do cliente nunca ficar errada por um clique a mais.
  const [aConfirmarDesmarcar, setAConfirmarDesmarcar] = useState(false)
  const [contarComoRealizado, setContarComoRealizado] = useState<boolean | null>(null)
  const [foiRemarcado, setFoiRemarcado] = useState<boolean | null>(null)
  // O motivo também é obrigatório: fica com o evento e lê-se depois ao
  // passar o rato por cima do desmarcado (ou ao abri-lo). Num evento já
  // desmarcado começa com o que lá está, para se poder corrigir.
  const [motivo, setMotivo] = useState(evento?.estado === 'Cancelado' ? (evento.motivo_cancelamento ?? '') : '')

  // Apagar também não é imediato quando o evento é parte de uma série
  // — pede sempre primeiro qual o âmbito (só este, os seguintes, os
  // anteriores ou a série toda), nunca ao acaso.
  const [aConfirmarApagar, setAConfirmarApagar] = useState(false)
  const [escopoApagar, setEscopoApagar] = useState<EscopoApagar>('um')

  // Editar uma ocorrência de uma série — por omissão só afeta esta,
  // mas pode-se escolher alargar a "este e os seguintes" ou "toda a
  // série" (ver EscopoEditar em actions.ts). Só disponível quando não
  // há treino em simultâneo (participantes.length <= 1) — reconciliar
  // grupos de várias pessoas em várias ocorrências de uma vez é um
  // problema diferente, fora deste v1.
  const [escopoEditar, setEscopoEditar] = useState<EscopoEditar>('um')

  // Quem já está neste treino — para um treino em simultâneo, o grupo
  // tem mais do que uma pessoa; pode-se adicionar ou remover enquanto
  // se edita, e guardar aplica a todas.
  const [participantes, setParticipantes] = useState<ClienteOpcao[]>(() =>
    modal.modo === 'editar'
      ? modal.grupo
          .map((e) => (e.cliente ? { id: e.cliente.id, nome: e.cliente.nome } : null))
          .filter((c): c is ClienteOpcao => c !== null)
      : []
  )

  // Repetição só existe ao criar — uma ocorrência já guardada edita-se
  // sempre sozinha (ver aviso "só afeta esta ocorrência" mais abaixo).
  const [repete, setRepete] = useState(false)
  const [limiteModo, setLimiteModo] = useState<'vezes' | 'ate' | 'indefinido'>('vezes')

  // Opção discreta para agendar aqui um cliente do outro estúdio (ver
  // NovoEventoForm para a explicação completa) — desligada por omissão.
  const [clienteDeFora, setClienteDeFora] = useState(false)

  // Duração controlada, para os botões rápidos (30, 40, 45… min) a
  // poderem mudar com um toque, sem abrir o teclado.
  const [duracao, setDuracao] = useState(String(duracaoDefault))

  return (
    // Folha como as do iPhone/iPad: no telemóvel sobe do fundo do ecrã,
    // com os cantos de cima redondos; em ecrãs maiores é um cartão ao
    // centro. A barra de cima fica sempre à vista — Cancelar à esquerda,
    // o título ao centro e Guardar à direita — para não ser preciso
    // descer até ao fim do formulário para guardar.
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={onFechar}>
      <div
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-[20px] bg-surface px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-pop sm:max-h-[90dvh] sm:rounded-[20px] pointer-coarse:sm:max-w-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-20 -mx-5 grid grid-cols-[1fr_auto_1fr] items-center gap-2 mb-4 rounded-t-[20px] border-b border-border-subtle bg-surface/90 px-3 py-2.5 backdrop-blur-md">
          <button
            type="button"
            onClick={onFechar}
            className="justify-self-start rounded-lg px-2 py-1.5 text-[15px] text-muted hover:bg-foreground/[.06] hover:text-foreground"
          >
            {somenteLeitura ? 'Fechar' : 'Cancelar'}
          </button>
          <h2 className="text-[16px] font-semibold text-foreground">
            {editar ? (somenteLeitura ? 'Evento' : 'Editar evento') : 'Novo evento'}
          </h2>
          {somenteLeitura ? (
            <span />
          ) : (
            <button
              type="submit"
              form={ID_FORMULARIO}
              disabled={aPendente}
              className="justify-self-end rounded-full bg-brand px-4 py-1.5 text-[15px] font-semibold text-black hover:bg-brand-strong disabled:opacity-60"
            >
              {aPendente ? 'A guardar…' : 'Guardar'}
            </button>
          )}
        </div>

        {evento?.serie_id && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-brand/[.06] px-3 py-2">
            <p className="text-xs text-muted">
              {participantes.length <= 1
                ? 'Parte de uma série repetida — escolhe abaixo se guardar afeta só este dia, este e os seguintes, ou toda a série.'
                : 'Parte de uma série repetida — guardar, desmarcar ou apagar um treino em simultâneo afeta só este dia.'}
            </p>
            {!somenteLeitura && (
              <button
                type="button"
                onClick={onPararSerie}
                disabled={aPendente}
                className="shrink-0 rounded-full border border-border-strong bg-surface px-2.5 py-1 text-xs font-bold pointer-coarse:px-4 pointer-coarse:py-2.5 pointer-coarse:text-sm hover:bg-foreground/[.08] disabled:opacity-60"
              >
                Parar repetição
              </button>
            )}
          </div>
        )}

        {somenteLeitura && (
          <p className="mt-2 rounded-md bg-brand/[.06] px-3 py-2 text-xs text-muted">
            A tua conta só pode ver a Agenda — pede a um responsável para fazer alterações.
          </p>
        )}

        {participantes.length > 1 && (
          <p className="mt-2 rounded-lg bg-brand/[.06] px-3 py-2 text-xs text-muted">
            Treino em simultâneo — guardar, mover, desmarcar ou apagar aplica-se a todas as
            pessoas.
          </p>
        )}

        {editar && evento?.estado === 'Cancelado' && (
          <div className="mt-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 dark:border-amber-800 dark:bg-amber-950/40">
            <p className="text-xs font-bold text-amber-800 dark:text-amber-300">Evento desmarcado</p>
            {somenteLeitura ? (
              <p className="mt-0.5 text-sm text-foreground">{evento.motivo_cancelamento ? `Motivo: ${evento.motivo_cancelamento}` : 'Sem motivo registado.'}</p>
            ) : (
              <div className="mt-1.5 flex items-center gap-1.5">
                <input
                  type="text"
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  maxLength={MAX_MOTIVO_DESMARCACAO}
                  placeholder="Motivo da desmarcação (ainda por escrever)"
                  aria-label="Motivo da desmarcação"
                  className={`${inputCls} min-w-0 flex-1`}
                />
                <button
                  type="button"
                  disabled={aPendente || !motivo.trim() || motivo.trim() === (evento.motivo_cancelamento ?? '')}
                  onClick={() => onGuardarMotivo(motivo)}
                  className="shrink-0 rounded-full bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-40 pointer-coarse:px-4 pointer-coarse:py-2.5 pointer-coarse:text-sm"
                >
                  Guardar motivo
                </button>
              </div>
            )}
          </div>
        )}

        {erro && (
          <p className="mt-2 rounded-md bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950 dark:text-red-300">
            {erro}
          </p>
        )}

        <form
          id={ID_FORMULARIO}
          onSubmit={(e) => {
            e.preventDefault()
            onSubmeter(
              new FormData(e.currentTarget),
              participantes.map((c) => c.id)
            )
          }}
          className="mt-3 flex flex-col gap-3"
        >
          <fieldset disabled={somenteLeitura} className="contents">
          <div className="grid grid-cols-5 gap-[2px] rounded-[10px] bg-foreground/[.08] p-[2px]">
            {TIPOS_EVENTO_AGENDA.map((t) => (
              <label key={t} className="relative">
                <input
                  type="radio"
                  name="tipo"
                  value={t}
                  checked={tipo === t}
                  onChange={() => setTipo(t)}
                  className="peer sr-only"
                />
                <span className="block cursor-pointer rounded-[8px] px-1 py-1.5 text-center text-[11px] font-medium whitespace-nowrap pointer-coarse:py-2 pointer-coarse:text-[11px] pointer-coarse:tracking-tight text-foreground/70 transition-all peer-checked:bg-white peer-checked:font-semibold peer-checked:text-black peer-checked:shadow-[0_1px_3px_rgba(0,0,0,.14),0_0_0_0.5px_rgba(0,0,0,.05)] peer-focus-visible:ring-2 peer-focus-visible:ring-brand">
                  {/* Nome curto, para caber numa linha. */}
                  {t === 'Sessão experimental' ? 'Experimental' : t}
                </span>
              </label>
            ))}
          </div>

          {experimental ? (
            <CamposSessaoExperimental
              leads={leads}
              estudioSlug={slug}
              estudioId={estudioId}
              defaultNome={evento?.titulo ?? ''}
              defaultTelefone={evento?.telefone ?? ''}
              defaultLeadId={evento?.lead_id ?? ''}
              defaultVisitaTipo={evento?.visita_tipo ?? null}
              permiteSegundaPessoa
              defaultSegundaPessoa={
                outraPessoa
                  ? { id: outraPessoa.id, nome: outraPessoa.titulo ?? '', telefone: outraPessoa.telefone, leadId: outraPessoa.lead_id }
                  : null
              }
            />
          ) : (
            <div className="flex flex-col gap-1.5">
              {participantes.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {participantes.map((c) => (
                    <span
                      key={c.id}
                      className="inline-flex items-center gap-1 rounded-full bg-brand/[.12] px-2.5 py-1 text-xs font-medium text-foreground"
                    >
                      {c.nome}
                      <button
                        type="button"
                        onClick={() => setParticipantes((lista) => lista.filter((x) => x.id !== c.id))}
                        className="text-muted hover:text-foreground"
                        title={`Remover ${c.nome} deste treino`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              {/* Atalhos para o resto do que há sobre cada pessoa do treino. */}
              {participantes.length > 0 && (
                <ul className="flex flex-col gap-0.5">
                  {participantes.map((c) => {
                    // Só para clientes deste estúdio (os do outro têm a ficha lá).
                    if (clientesOutroEstudio.some((x) => x.id === c.id) && !clientes.some((x) => x.id === c.id)) return null
                    const s = slug
                    const atalho = 'text-muted underline hover:text-foreground'
                    return (
                      <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px]">
                        {participantes.length > 1 && <span className="font-medium text-foreground">{c.nome}:</span>}
                        <Link href={`/painel/${s}/clientes/${c.id}`} className={atalho}>
                          Ficha do cliente
                        </Link>
                        <Link href={`/painel/${s}/treinos/${c.id}`} className={atalho}>
                          Plano de treino
                        </Link>
                        <Link href={`/painel/${s}/pagamentos/${c.id}`} className={atalho}>
                          Pagamentos
                        </Link>
                        <Link href={`/painel/${s}/presencas/${c.id}`} className={atalho}>
                          Presenças
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}
              <ClienteCombobox
                clientes={clienteDeFora ? clientesOutroEstudio : clientes}
                excluirIds={participantes.map((c) => c.id)}
                onSelecionar={(c) => setParticipantes((lista) => [...lista, c])}
                placeholder={
                  participantes.length === 0
                    ? '— Reunião / outro (sem cliente) — ou escreve para adicionar'
                    : 'Adicionar mais alguém ao mesmo treino…'
                }
              />
              {outroEstudio && (
                <label className="inline-flex w-fit items-center gap-1.5 text-[11px] text-muted">
                  <input
                    type="checkbox"
                    checked={clienteDeFora}
                    onChange={(e) => setClienteDeFora(e.target.checked)}
                    className="h-3 w-3"
                  />
                  Cliente de {outroEstudio.nome}
                </label>
              )}
            </div>
          )}

          {/* Num treino o instrutor é obrigatório: é por aqui que se sabe
              quem deu cada treino (avaliação dos instrutores). */}
          <select
            name="pt_id"
            defaultValue={evento?.pt_id ?? ''}
            required={exigeInstrutor(tipo)}
            aria-label="Instrutor"
            className={`${inputCls} ${exigeInstrutor(tipo) ? 'invalid:border-red-500 invalid:text-red-700' : ''}`}
          >
            <option value="">{exigeInstrutor(tipo) ? '— Quem dá o treino? (obrigatório) —' : '— Sem instrutor —'}</option>
            {pts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>

          {/* Só faz sentido para Reunião/Outro — Treino e Avaliação têm
              sempre um cliente (o combobox acima), não um título livre. */}
          {(tipo === 'Reunião' || tipo === 'Outro') && (
            <input
              name="titulo"
              defaultValue={evento?.titulo ?? ''}
              placeholder="Título (sem cliente)"
              className={inputCls}
            />
          )}

          <div className="grid grid-cols-3 gap-2">
            <label className="flex min-w-0 flex-col gap-1">
              <span className="text-[11px] font-semibold text-muted">Dia</span>
              <input
                type="date"
                name="data"
                defaultValue={dataDefault}
                required
                readOnly={escopoEditar !== 'um'}
                title={escopoEditar !== 'um' ? 'A data de cada ocorrência mantém-se — escolhe "Só este" para a mudar.' : undefined}
                className={`${inputCls} ${escopoEditar !== 'um' ? 'opacity-50' : ''}`}
              />
            </label>
            <label className="flex min-w-0 flex-col gap-1">
              <span className="text-[11px] font-semibold text-muted">Hora</span>
              <input type="time" name="hora_inicio" defaultValue={horaDefault} required className={inputCls} />
            </label>
            <label className="flex min-w-0 flex-col gap-1">
              <span className="text-[11px] font-semibold text-muted">Duração (min)</span>
              <input
                type="number"
                inputMode="numeric"
                name="duracao_min"
                min={5}
                max={1440}
                step={1}
                value={duracao}
                onChange={(e) => setDuracao(e.target.value)}
                required
                className={inputCls}
                title="Duração em minutos — qualquer valor, não só os sugeridos"
              />
            </label>
          </div>
          {/* Durações mais usadas, a um toque (qualquer outro valor escreve-se no campo). */}
          {!somenteLeitura && (
            <div className="-mt-1 flex flex-wrap gap-1.5" role="group" aria-label="Durações mais usadas">
              {DURACOES_COMUNS.map((min) => {
                const ativa = Number(duracao) === min
                return (
                  <button
                    key={min}
                    type="button"
                    onClick={() => setDuracao(String(min))}
                    aria-pressed={ativa}
                    className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors pointer-coarse:px-3.5 pointer-coarse:py-2 pointer-coarse:text-sm ${
                      ativa ? 'border-brand bg-brand text-black' : 'border-border-subtle text-muted hover:border-border-strong hover:text-foreground'
                    }`}
                  >
                    {min >= 60 && min % 60 === 0 ? `${min / 60} h` : `${min} min`}
                  </button>
                )
              })}
            </div>
          )}

          {editar && evento?.serie_id && participantes.length <= 1 && (
            <fieldset className="flex flex-col gap-1.5">
              <legend className="text-xs font-semibold text-muted">Ao guardar, aplicar a</legend>
              <div className="grid grid-cols-3 gap-[2px] rounded-[10px] bg-foreground/[.08] p-[2px]">
                {(
                  [
                    { valor: 'um', label: 'Só este' },
                    { valor: 'seguintes', label: 'Este e seguintes' },
                    { valor: 'serie', label: 'Toda a série' },
                  ] as const
                ).map((o) => (
                  <label key={o.valor} className="relative">
                    <input
                      type="radio"
                      name="escopo"
                      value={o.valor}
                      checked={escopoEditar === o.valor}
                      onChange={() => setEscopoEditar(o.valor)}
                      className="peer sr-only"
                    />
                    <span className="block cursor-pointer rounded-[8px] px-1 py-1.5 text-center text-[12px] font-medium whitespace-nowrap pointer-coarse:py-2 pointer-coarse:text-[13px] text-foreground/70 transition-all peer-checked:bg-white peer-checked:font-semibold peer-checked:text-black peer-checked:shadow-[0_1px_3px_rgba(0,0,0,.14),0_0_0_0.5px_rgba(0,0,0,.05)] peer-focus-visible:ring-2 peer-focus-visible:ring-brand">
                      {o.label}
                    </span>
                  </label>
                ))}
              </div>
              {escopoEditar !== 'um' && (
                <p className="text-[11px] text-muted">
                  A data de cada ocorrência mantém-se — só a hora, duração, cliente, tipo e nota
                  ficam iguais em todas.
                  {exigeInstrutor(tipo) && ' O instrutor fica só neste treino: nos outros escolhe-se um a um.'}
                </p>
              )}
            </fieldset>
          )}

          {!editar && (
            <div className="rounded-xl border border-border-subtle bg-surface p-3">
              <label className="text-xs font-semibold text-muted">Repetição</label>
              <select
                name="repeticao"
                defaultValue="nao"
                onChange={(e) => setRepete(e.target.value !== 'nao')}
                className={`${inputCls} mt-1.5`}
              >
                <option value="nao">Não repete</option>
                <option value="semanal">Semanal</option>
                <option value="quinzenal">Quinzenal</option>
              </select>

              {repete && (
                <div className="mt-2 flex flex-col gap-2">
                  {exigeInstrutor(tipo) && (
                    <p className="text-[11px] text-muted">
                      O instrutor fica só neste primeiro treino — nos seguintes escolhe-se um a um, por quem os der.
                    </p>
                  )}
                  <div className="grid grid-cols-3 gap-[2px] rounded-[10px] bg-foreground/[.08] p-[2px]">
                    {(
                      [
                        { valor: 'vezes', label: 'Nº de vezes' },
                        { valor: 'ate', label: 'Até uma data' },
                        { valor: 'indefinido', label: 'Indefinidamente' },
                      ] as const
                    ).map((o) => (
                      <label key={o.valor} className="relative">
                        <input
                          type="radio"
                          name="limite_modo"
                          value={o.valor}
                          checked={limiteModo === o.valor}
                          onChange={() => setLimiteModo(o.valor)}
                          className="peer sr-only"
                        />
                        <span className="block cursor-pointer rounded-[8px] px-1 py-1.5 text-center text-[12px] font-medium whitespace-nowrap pointer-coarse:py-2 pointer-coarse:text-[13px] text-foreground/70 transition-all peer-checked:bg-white peer-checked:font-semibold peer-checked:text-black peer-checked:shadow-[0_1px_3px_rgba(0,0,0,.14),0_0_0_0.5px_rgba(0,0,0,.05)] peer-focus-visible:ring-2 peer-focus-visible:ring-brand">
                          {o.label}
                        </span>
                      </label>
                    ))}
                  </div>
                  {limiteModo === 'vezes' && (
                    <input
                      type="number"
                      name="repete_vezes"
                      min={1}
                      max={52}
                      defaultValue={8}
                      className={inputCls}
                      placeholder="Quantas vezes"
                    />
                  )}
                  {limiteModo === 'ate' && (
                    <input type="date" name="repete_ate" required className={inputCls} />
                  )}
                  {limiteModo === 'indefinido' && (
                    <p className="text-xs text-muted">
                      Repete sempre à mesma hora até interromperes a série na ficha de um dos
                      eventos — não precisa de data de fim.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          <textarea
            name="nota"
            rows={2}
            defaultValue={evento?.nota ?? ''}
            placeholder="Nota (opcional)"
            className={inputCls}
          />

          {/* Plano de treino deste treino (um por cliente): um toque abre
              o que já existe ou começa um novo, já ligado a este treino. */}
          {modal.modo === 'editar' && modal.evento.tipo === 'Treino' && modal.evento.estado !== 'Cancelado' && (
            <div className="flex flex-col gap-1.5">
              {modal.grupo
                .filter((g) => g.cliente && g.cliente.estudio_id === estudioId)
                .map((g) => {
                  const estado = estadoDoPlano(g.plano)
                  const nome = modal.grupo.length > 1 ? ` · ${g.cliente!.nome_preferido || g.cliente!.nome.split(' ')[0]}` : ''
                  const aAbrir = aAbrirPlano && planoAAbrir === g.id
                  return (
                    <button
                      key={g.id}
                      type="button"
                      disabled={aAbrirPlano}
                      onClick={() => abrirPlano(g.cliente!.id, g.id)}
                      className={`inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[15px] font-semibold disabled:opacity-60 pointer-coarse:py-3 ${
                        estado === 'feito'
                          ? 'bg-foreground/[.06] text-foreground hover:bg-foreground/[.1]'
                          : 'bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-950 dark:text-red-300'
                      }`}
                    >
                      {estado === 'feito' ? <ClipboardCheck className="h-4 w-4" /> : <ClipboardX className="h-4 w-4" />}
                      {aAbrir ? 'A abrir…' : estado === 'feito' ? 'Ver plano de treino' : estado === 'vazio' ? 'Plano vazio — preencher' : 'Planear treino'}
                      {nome}
                    </button>
                  )
                })}
              {erroPlano && <p className="text-xs text-red-600">{erroPlano}</p>}
            </div>
          )}

          {/* Evento de avaliação: um toque abre a avaliação nova do cliente,
              já com o dia e o instrutor deste evento. */}
          {modal.modo === 'editar' && modal.evento.tipo === 'Avaliação' && modal.evento.estado !== 'Cancelado' && (
            <div className="flex flex-col gap-1.5">
              {modal.grupo
                .filter((g) => g.cliente && g.cliente.estudio_id === estudioId)
                .map((g) => (
                  <Link
                    key={g.id}
                    href={`/painel/${slug}/avaliacoes/${g.cliente!.id}/nova?data=${modal.evento.data}${modal.evento.pt_id ? `&pt=${modal.evento.pt_id}` : ''}`}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-foreground/[.06] px-4 py-2.5 text-[15px] font-semibold text-foreground hover:bg-foreground/[.1] pointer-coarse:py-3"
                  >
                    <Gauge className="h-4 w-4" />
                    Fazer avaliação
                    {modal.grupo.length > 1 ? ` · ${g.cliente!.nome_preferido || g.cliente!.nome.split(' ')[0]}` : ''}
                  </Link>
                ))}
            </div>
          )}

          </fieldset>
        </form>

        {/* Desmarcar ganha uma caixa à parte, bem visível — não é um
            ícone perdido ao lado de apagar/reativar — e nunca desmarca
            de imediato: pede sempre, primeiro, se o treino foi
            realizado mesmo assim ou não (sem valor por omissão). */}
        {editar && evento?.estado !== 'Cancelado' && !aConfirmarDesmarcar && !somenteLeitura && (
          <button
            type="button"
            onClick={() => {
              setContarComoRealizado(null)
              setFoiRemarcado(null)
              setAConfirmarDesmarcar(true)
            }}
            disabled={aPendente}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-foreground/[.06] px-4 py-2.5 text-[15px] font-semibold text-foreground hover:bg-foreground/[.1] disabled:opacity-60 pointer-coarse:py-3"
          >
            <Ban className="h-4 w-4" /> Desmarcar
          </button>
        )}

        {editar && aConfirmarDesmarcar && (
          <div className="mt-3 flex flex-col gap-2 rounded-xl border-2 border-amber-300 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/40">
            <p className="text-xs font-bold text-amber-800 dark:text-amber-300">Desmarcar este evento</p>
            <fieldset className="flex flex-col gap-1">
              <legend className="text-[11px] font-semibold text-muted">Motivo da desmarcação (obrigatório)</legend>
              <div className="flex flex-wrap gap-1">
                {MOTIVOS_DESMARCACAO.map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={motivo === m}
                    onClick={() => setMotivo(m)}
                    className={`rounded-md border px-2 py-1.5 text-xs font-medium transition-colors pointer-coarse:px-3 pointer-coarse:py-2.5 pointer-coarse:text-sm ${
                      motivo === m ? 'border-accent bg-accent-soft' : 'border-border-subtle bg-surface'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                maxLength={MAX_MOTIVO_DESMARCACAO}
                placeholder="Escolhe em cima ou escreve o motivo (podes acrescentar pormenores)"
                aria-label="Motivo da desmarcação"
                className={`${inputCls} mt-0.5`}
              />
            </fieldset>
            <fieldset className="flex flex-col gap-1">
              <legend className="text-[11px] font-semibold text-muted">
                O treino foi realizado, mesmo assim? (obrigatório)
              </legend>
              <div className="flex gap-1">
                <label
                  className={`flex-1 cursor-pointer rounded-md border px-2 py-1.5 text-center text-xs font-medium pointer-coarse:py-2.5 pointer-coarse:text-sm transition-colors ${
                    contarComoRealizado === true
                      ? 'border-accent bg-accent-soft'
                      : 'border-border-subtle bg-surface'
                  }`}
                >
                  <input
                    type="radio"
                    name="conta_como_realizado_modal"
                    className="sr-only"
                    checked={contarComoRealizado === true}
                    onChange={() => setContarComoRealizado(true)}
                  />
                  Sim, conta como realizado
                </label>
                <label
                  className={`flex-1 cursor-pointer rounded-md border px-2 py-1.5 text-center text-xs font-medium pointer-coarse:py-2.5 pointer-coarse:text-sm transition-colors ${
                    contarComoRealizado === false
                      ? 'border-accent bg-accent-soft'
                      : 'border-border-subtle bg-surface'
                  }`}
                >
                  <input
                    type="radio"
                    name="conta_como_realizado_modal"
                    className="sr-only"
                    checked={contarComoRealizado === false}
                    onChange={() => setContarComoRealizado(false)}
                  />
                  Não
                </label>
              </div>
            </fieldset>
            <fieldset className="flex flex-col gap-1">
              <legend className="text-[11px] font-semibold text-muted">
                Já foi remarcada para outro dia? (obrigatório)
              </legend>
              <div className="flex gap-1">
                <label
                  className={`flex-1 cursor-pointer rounded-md border px-2 py-1.5 text-center text-xs font-medium pointer-coarse:py-2.5 pointer-coarse:text-sm transition-colors ${
                    foiRemarcado === true ? 'border-accent bg-accent-soft' : 'border-border-subtle bg-surface'
                  }`}
                >
                  <input
                    type="radio"
                    name="foi_remarcado_modal"
                    className="sr-only"
                    checked={foiRemarcado === true}
                    onChange={() => setFoiRemarcado(true)}
                  />
                  Sim, já remarcou
                </label>
                <label
                  className={`flex-1 cursor-pointer rounded-md border px-2 py-1.5 text-center text-xs font-medium pointer-coarse:py-2.5 pointer-coarse:text-sm transition-colors ${
                    foiRemarcado === false ? 'border-accent bg-accent-soft' : 'border-border-subtle bg-surface'
                  }`}
                >
                  <input
                    type="radio"
                    name="foi_remarcado_modal"
                    className="sr-only"
                    checked={foiRemarcado === false}
                    onChange={() => setFoiRemarcado(false)}
                  />
                  Ainda não
                </label>
              </div>
            </fieldset>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={aPendente || contarComoRealizado === null || foiRemarcado === null || !motivo.trim()}
                onClick={() => {
                  if (contarComoRealizado === null || foiRemarcado === null || !motivo.trim()) return
                  onDesmarcar(contarComoRealizado, foiRemarcado, motivo)
                }}
                className="rounded-full bg-amber-600 px-3 py-1.5 text-xs font-bold pointer-coarse:px-4 pointer-coarse:py-2.5 pointer-coarse:text-sm text-white hover:bg-amber-700 disabled:opacity-50"
              >
                {aPendente ? 'A desmarcar…' : 'Confirmar'}
              </button>
              <button
                type="button"
                disabled={aPendente}
                onClick={() => setAConfirmarDesmarcar(false)}
                className="rounded-full border border-border-subtle px-3 py-1.5 text-xs font-semibold pointer-coarse:px-4 pointer-coarse:py-2.5 pointer-coarse:text-sm hover:bg-foreground/[.06]"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {/* Apagar um evento de série repetida pede sempre, primeiro, o
            âmbito — só esta ocorrência, os seguintes, os anteriores ou
            toda a série — nunca um clique só a apagar tudo às cegas. */}
        {/* Reativar (só nos desmarcados) e Apagar: linhas simples no fim da
            folha, como nas do iPhone — o Apagar a vermelho, por ser o
            único que não se pode desfazer. */}
        {editar && !somenteLeitura && !aConfirmarDesmarcar && !aConfirmarApagar && (
          <div className="mt-2 flex flex-col gap-2">
            {evento?.estado === 'Cancelado' && (
              <button
                type="button"
                onClick={onReativar}
                disabled={aPendente}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-foreground/[.06] px-4 py-2.5 text-[15px] font-semibold text-foreground hover:bg-foreground/[.1] disabled:opacity-60 pointer-coarse:py-3"
              >
                <RotateCcw className="h-4 w-4" /> Reativar
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (evento?.serie_id) {
                  setEscopoApagar('um')
                  setAConfirmarApagar(true)
                  return
                }
                const aviso = outraPessoa
                  ? 'Apagar esta sessão experimental? Remove as duas pessoas. Não é possível desfazer.'
                  : modal.modo === 'editar' && modal.grupo.length > 1
                    ? 'Apagar este treino em simultâneo? Remove todas as pessoas. Não é possível desfazer.'
                    : 'Apagar este evento? Não é possível desfazer.'
                if (window.confirm(aviso)) onApagar('um')
              }}
              disabled={aPendente}
              className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-[15px] font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 pointer-coarse:py-2.5 dark:text-red-300 dark:hover:bg-red-950"
            >
              <Trash2 className="h-4 w-4" /> Apagar evento
            </button>
          </div>
        )}

        {editar && aConfirmarApagar && (
          <div className="mt-3 flex flex-col gap-2 rounded-xl border-2 border-red-300 bg-red-50 p-3 dark:border-red-900 dark:bg-red-950/40">
            <p className="text-xs font-bold text-red-700 dark:text-red-300">
              Apagar evento — esta é uma série repetida
            </p>
            <fieldset className="flex flex-col gap-1">
              {(
                [
                  { valor: 'um', label: 'Só este evento' },
                  { valor: 'seguintes', label: 'Este e os seguintes' },
                  { valor: 'anteriores', label: 'Este e os anteriores' },
                  { valor: 'serie', label: 'Toda a série (passados e futuros)' },
                ] as const
              ).map((o) => (
                <label
                  key={o.valor}
                  className={`cursor-pointer rounded-md border px-2 py-1.5 text-xs font-medium pointer-coarse:py-2.5 pointer-coarse:text-sm transition-colors ${
                    escopoApagar === o.valor
                      ? 'border-red-400 bg-red-100 dark:bg-red-900/40'
                      : 'border-border-subtle bg-surface'
                  }`}
                >
                  <input
                    type="radio"
                    name="escopo_apagar_modal"
                    className="sr-only"
                    checked={escopoApagar === o.valor}
                    onChange={() => setEscopoApagar(o.valor)}
                  />
                  {o.label}
                </label>
              ))}
            </fieldset>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={aPendente}
                onClick={() => {
                  const avisos: Record<EscopoApagar, string> = {
                    um:
                      modal.modo === 'editar' && modal.grupo.length > 1
                        ? 'Apagar este treino em simultâneo? Remove todas as pessoas. Não é possível desfazer.'
                        : 'Apagar este evento? Não é possível desfazer.',
                    seguintes: 'Apagar este evento e todos os seguintes desta série? Não é possível desfazer.',
                    anteriores: 'Apagar este evento e todos os anteriores desta série? Não é possível desfazer.',
                    serie: 'Apagar TODOS os eventos desta série, passados e futuros? Não é possível desfazer.',
                  }
                  if (window.confirm(avisos[escopoApagar])) onApagar(escopoApagar)
                }}
                className="rounded-full bg-red-600 px-3 py-1.5 text-xs font-bold pointer-coarse:px-4 pointer-coarse:py-2.5 pointer-coarse:text-sm text-white hover:bg-red-700 disabled:opacity-50"
              >
                {aPendente ? 'A apagar…' : 'Confirmar'}
              </button>
              <button
                type="button"
                disabled={aPendente}
                onClick={() => setAConfirmarApagar(false)}
                className="rounded-full border border-border-subtle px-3 py-1.5 text-xs font-semibold pointer-coarse:px-4 pointer-coarse:py-2.5 pointer-coarse:text-sm hover:bg-foreground/[.06]"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {editar &&
          [evento, outraPessoa].map(
            (e) =>
              e?.lead_id && (
                <Link key={e.id} href={`/painel/${slug}/leads/${e.lead_id}`} className="mt-3 block text-center text-xs text-muted underline hover:text-foreground">
                  {outraPessoa ? `Ver a lead de ${e.titulo ?? 'quem vem'}` : 'Ver a lead desta sessão experimental'}
                </Link>
              )
          )}

        {editar && evento && (
          <Link
            href={`/painel/${slug}/agenda/${evento.id}`}
            className="mt-3 block text-center text-xs text-muted underline hover:text-foreground"
          >
            Ver ficha completa
          </Link>
        )}
      </div>
    </div>
  )
}
