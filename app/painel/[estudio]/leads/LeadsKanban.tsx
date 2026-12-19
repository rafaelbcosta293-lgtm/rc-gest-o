'use client'

import { useJanelaOpcional } from '@/components/janela/Janela'
import { useMemo, useState, useTransition } from 'react'
import Link from '@/components/LinkRapido'
import { ESTADOS_LEAD, PALETA } from '@/lib/data/constantes'
import { Phone, CalendarCheck } from 'lucide-react'
import { nomeCurtoEstado } from './ResumoLeads'
import { diasDesde } from '@/lib/data/leads'
import { moverEstadoLeadRapido } from './actions'
import type { Lead, TemperaturaLead } from '@/lib/supabase/database.types'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { CANAL_WALK_IN, canalDaOrigem } from '@/lib/data/relatorioComercial'
import { usePesquisaGuardada } from '@/lib/navegacao/usePesquisaGuardada'

const ORDEM_FUNIL = Object.keys(ESTADOS_LEAD) as (keyof typeof ESTADOS_LEAD)[]
const MAX_FECHADAS = 8
// "18/12": dia e mês, sem o ano.
const fmtCurto = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
const TEMPERATURAS: TemperaturaLead[] = ['Fria', 'Morna', 'Quente']
const CORES_TEMPERATURA: Record<TemperaturaLead, { bg: string; tx: string }> = {
  Fria: PALETA.azul,
  Morna: PALETA.ambar,
  Quente: PALETA.vermelho,
}

// Badge da origem — só as 3 origens automáticas (webhooks) têm cor
// própria; origens manuais ("Instagram", "indicação", texto livre tal
// como sempre) ficam todas na mesma cor neutra.
const CORES_ORIGEM: Record<string, { bg: string; tx: string }> = {
  'Formulário Meta': PALETA.azul,
  'Landing page': PALETA.verde,
  'Walk-in': PALETA.roxo,
}
// A origem como aparece na etiqueta e no filtro: o canal do relatório
// comercial ("Meta Ads" e "Formulário Meta" são a mesma coisa).
const canalDaLead = (l: { origem: string | null; walk_in?: boolean }) => (l.walk_in ? CANAL_WALK_IN : l.origem ? canalDaOrigem(l.origem) : null)
function corOrigem(canal: string) {
  return CORES_ORIGEM[canal] ?? PALETA.neutro
}

export type LeadResumo = Pick<
  Lead,
  | 'id'
  | 'nome'
  | 'telefone'
  | 'estado'
  | 'origem'
  | 'temperatura'
  | 'responsavel_id'
  | 'proximo_contacto'
  | 'visita_data'
  | 'visita_hora'
  | 'valor_potencial'
  | 'entrada'
> & { responsavel: { nome: string } | null }

export default function LeadsKanban({
  estudioSlug,
  leads,
  pts,
}: {
  estudioSlug: string
  leads: LeadResumo[]
  pts: { id: string; nome: string }[]
}) {
  // Botão direito num cartão abre a janela de edição (quando a página a tem).
  const janela = useJanelaOpcional()
  const [busca, setBusca] = usePesquisaGuardada()
  const [filtroResponsavel, setFiltroResponsavel] = useState('')
  const [filtroOrigem, setFiltroOrigem] = useState('')
  const [filtroTemperatura, setFiltroTemperatura] = useState('')
  const [dragOverEstado, setDragOverEstado] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [, iniciarTransicao] = useTransition()

  const origens = useMemo(
    () => Array.from(new Set(leads.map(canalDaLead).filter((o): o is string => !!o))).sort(),
    [leads]
  )

  const hoje = hojeEmLisboa()

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return leads.filter((l) => {
      if (filtroResponsavel && l.responsavel_id !== filtroResponsavel) return false
      if (filtroOrigem && canalDaLead(l) !== filtroOrigem) return false
      if (filtroTemperatura && (l.temperatura ?? 'Morna') !== filtroTemperatura) return false
      if (termo) {
        const alvo = `${l.nome} ${l.telefone ?? ''}`.toLowerCase()
        if (!alvo.includes(termo)) return false
      }
      return true
    })
  }, [leads, busca, filtroResponsavel, filtroOrigem, filtroTemperatura])

  const porEstado = useMemo(() => {
    const mapa = new Map<string, LeadResumo[]>()
    for (const l of filtrados) {
      const lista = mapa.get(l.estado) ?? []
      lista.push(l)
      mapa.set(l.estado, lista)
    }
    return mapa
  }, [filtrados])

  function largar(id: string, estado: string) {
    setDragOverEstado(null)
    setErro(null)
    iniciarTransicao(async () => {
      const resultado = await moverEstadoLeadRapido({ estudioSlug, id, estado })
      if ('error' in resultado) setErro(resultado.error)
    })
  }

  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Pesquisar nome ou telefone…"
          className="min-w-[180px] flex-1 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
        />
        <select
          value={filtroResponsavel}
          onChange={(e) => setFiltroResponsavel(e.target.value)}
          className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
        >
          <option value="">Todos os responsáveis</option>
          {pts.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>
        <select
          value={filtroOrigem}
          onChange={(e) => setFiltroOrigem(e.target.value)}
          className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
        >
          <option value="">Todas as origens</option>
          {origens.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        <select
          value={filtroTemperatura}
          onChange={(e) => setFiltroTemperatura(e.target.value)}
          className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
        >
          <option value="">Todas as temperaturas</option>
          {TEMPERATURAS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      {erro && (
        <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {erro}
        </p>
      )}

      <div className="mt-3 flex gap-2 overflow-x-auto pb-4">
        {ORDEM_FUNIL.map((estado) => {
          const todas = porEstado.get(estado) ?? []
          // Ganhas e perdidas acumulam-se: mostram-se só as mais
          // recentes; as restantes estão na Lista.
          const fechada = estado === 'Ganha' || estado === 'Perdida'
          const lista = fechada ? [...todas].sort((x, y) => y.entrada.localeCompare(x.entrada)).slice(0, MAX_FECHADAS) : todas
          const cor = ESTADOS_LEAD[estado]
          const podeReceberDrop = estado !== 'Ganha'
          return (
            <div
              key={estado}
              onDragOver={(e) => {
                if (!podeReceberDrop) return
                e.preventDefault()
                setDragOverEstado(estado)
              }}
              onDragLeave={() => setDragOverEstado((atual) => (atual === estado ? null : atual))}
              onDrop={(e) => {
                if (!podeReceberDrop) return
                e.preventDefault()
                const id = e.dataTransfer.getData('text/plain')
                if (id) largar(id, estado)
              }}
              className={`flex w-52 shrink-0 flex-col rounded-xl border transition-colors ${
                dragOverEstado === estado ? 'border-accent bg-accent-soft' : 'border-border-subtle bg-foreground/[0.02]'
              }`}
            >
              <h2
                className="flex items-center gap-1.5 rounded-t-xl border-t-[3px] px-2.5 pb-1.5 pt-2 text-xs font-semibold text-foreground"
                style={{ borderTopColor: cor.tx }}
              >
                <span className="min-w-0 flex-1 truncate">{nomeCurtoEstado(estado)}</span>
                <span className="rounded-full bg-foreground/[0.06] px-1.5 font-mono text-[11px] tabular-nums text-muted">{todas.length}</span>
              </h2>

              <div className="flex flex-col gap-1 px-1.5 pb-1.5">
                {lista.map((l) => {
                  const corContacto = !l.proximo_contacto
                    ? null
                    : l.proximo_contacto < hoje
                      ? 'text-red-600 dark:text-red-400'
                      : l.proximo_contacto === hoje
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                  const temp = l.temperatura ?? 'Morna'
                  const canal = canalDaLead(l)
                  return (
                    <Link
                      key={l.id}
                      href={`/painel/${estudioSlug}/leads/${l.id}`}
                      draggable={estado !== 'Ganha'}
                      title={[l.nome, l.telefone, canal, l.responsavel?.nome, 'Botão direito do rato: editar aqui'].filter(Boolean).join(' · ')}
                      onContextMenu={
                        janela
                          ? (e) => {
                              e.preventDefault()
                              janela.abrir(l.id)
                            }
                          : undefined
                      }
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', l.id)
                        e.dataTransfer.effectAllowed = 'move'
                      }}
                      className="flex flex-col gap-0.5 rounded-lg border border-border-subtle bg-surface px-2 py-1.5 text-left transition-colors hover:border-brand/50 active:cursor-grabbing"
                    >
                      <span className="flex items-center gap-1.5">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ background: CORES_TEMPERATURA[temp].tx }}
                          aria-label={temp}
                          title={temp}
                        />
                        <strong className="min-w-0 flex-1 truncate text-[13px] font-semibold text-foreground">{l.nome}</strong>
                        <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted">{diasDesde(l.entrada)}d</span>
                      </span>
                      <span className="flex items-center gap-1.5 text-[11px] text-muted">
                        {canal && (
                          <span className="truncate rounded px-1 font-medium" style={{ background: corOrigem(canal).bg, color: corOrigem(canal).tx }}>
                            {canal}
                          </span>
                        )}
                        {l.proximo_contacto && corContacto && (
                          <span className={`inline-flex shrink-0 items-center gap-0.5 font-medium ${corContacto}`}>
                            <Phone className="h-3 w-3" aria-hidden /> {fmtCurto(l.proximo_contacto)}
                          </span>
                        )}
                        {l.visita_data && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 font-medium text-foreground/80">
                            <CalendarCheck className="h-3 w-3" aria-hidden /> {fmtCurto(l.visita_data)}
                            {l.visita_hora ? ` ${l.visita_hora.slice(0, 5)}` : ''}
                          </span>
                        )}
                      </span>
                    </Link>
                  )
                })}
                {fechada && todas.length > lista.length && (
                  <Link
                    href={`/painel/${estudioSlug}/leads/lista?estado=${encodeURIComponent(estado)}`}
                    className="rounded-lg px-2 py-1 text-center text-[11px] font-medium text-muted hover:text-foreground"
                  >
                    + {todas.length - lista.length} na Lista
                  </Link>
                )}
                {todas.length === 0 && <p className="px-1 py-2 text-center text-xs text-zinc-400">—</p>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
