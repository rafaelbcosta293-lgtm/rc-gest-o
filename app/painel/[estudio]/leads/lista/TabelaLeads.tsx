'use client'

import { useMemo, useState } from 'react'
import { Multi, opcoesDe } from '@/components/filtros/FiltrosEscolha'
import { useRouter } from 'next/navigation'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { ESTADOS_LEAD } from '@/lib/data/constantes'
import ExportarCsvButton from '@/components/ExportarCsvButton'
import CampoPesquisa from '@/components/CampoPesquisa'
import { usePesquisaGuardada } from '@/lib/navegacao/usePesquisaGuardada'
import { hojeEmLisboa } from '@/lib/data/hoje'
import type { EstadoLead, TemperaturaLead } from '@/lib/supabase/database.types'

export type LinhaLead = {
  id: string
  nome: string
  telefone: string | null
  email: string | null
  estado: EstadoLead
  canal: string | null
  campanha: string | null
  temperatura: TemperaturaLead | null
  responsavel_id: string | null
  responsavel: string | null
  entrada: string
  objetivo: string | null
  interesse: string | null
  modalidade_interesse: string | null
  disponibilidade: string | null
  proximo_contacto: string | null
  visita_data: string | null
  visita_hora: string | null
  valor_potencial: number | null
  motivo_perda: string | null
  nota: string | null
  cliente_id: string | null
  tentativas: number
  ultimo_contacto: string | null
  ultimo_resultado: string | null
}

type Chave = keyof LinhaLead
type Coluna = { chave: Chave; label: string; largura: string; num?: boolean; data?: boolean }

// A ordem e as larguras das colunas, como numa folha de Excel.
const COLUNAS: Coluna[] = [
  { chave: 'nome', label: 'Nome', largura: 'min-w-44' },
  { chave: 'telefone', label: 'Telefone', largura: 'min-w-28' },
  { chave: 'estado', label: 'Estado', largura: 'min-w-32' },
  { chave: 'temperatura', label: 'Temp.', largura: 'min-w-16' },
  { chave: 'canal', label: 'Origem', largura: 'min-w-28' },
  { chave: 'responsavel', label: 'Responsável', largura: 'min-w-28' },
  { chave: 'entrada', label: 'Entrada', largura: 'min-w-20', data: true },
  { chave: 'tentativas', label: 'Contactos', largura: 'min-w-20', num: true },
  { chave: 'ultimo_contacto', label: 'Último contacto', largura: 'min-w-24', data: true },
  { chave: 'ultimo_resultado', label: 'Resultado', largura: 'min-w-36' },
  { chave: 'proximo_contacto', label: 'Próximo', largura: 'min-w-20', data: true },
  { chave: 'visita_data', label: 'Experimental', largura: 'min-w-28', data: true },
  { chave: 'interesse', label: 'Interesse', largura: 'min-w-32' },
  { chave: 'objetivo', label: 'Objetivo', largura: 'min-w-36' },
  { chave: 'disponibilidade', label: 'Disponibilidade', largura: 'min-w-32' },
  { chave: 'valor_potencial', label: 'Valor', largura: 'min-w-16', num: true },
  { chave: 'email', label: 'Email', largura: 'min-w-44' },
  { chave: 'campanha', label: 'Campanha', largura: 'min-w-32' },
  { chave: 'motivo_perda', label: 'Motivo de perda', largura: 'min-w-32' },
  { chave: 'nota', label: 'Nota', largura: 'min-w-56' },
]

const ESTADOS = Object.keys(ESTADOS_LEAD) as EstadoLead[]
const fmtData = (d: string | null) => (d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(2, 4)}` : '')
const COR_TEMP: Record<string, string> = { Fria: 'bg-zinc-400', Morna: 'bg-brand', Quente: 'bg-red-500' }

function texto(l: LinhaLead, c: Coluna): string {
  if (c.chave === 'interesse') return [l.interesse, l.modalidade_interesse].filter(Boolean).join(' · ')
  const v = l[c.chave]
  if (v == null) return ''
  return String(v)
}

export default function TabelaLeads({
  slug,
  linhas,
  pts,
  estadoInicial,
}: {
  slug: string
  linhas: LinhaLead[]
  pts: { id: string; nome: string }[]
  estadoInicial: string
}) {
  const router = useRouter()
  const hoje = hojeEmLisboa()
  const [busca, setBusca] = usePesquisaGuardada('pesquisa-lista-leads')
  // Cada filtro aceita várias escolhas (vazio = todos). "abertas" no
  // endereço = todos os estados menos Ganha e Perdida.
  const [estado, setEstado] = useState<string[]>(() =>
    estadoInicial === 'abertas' ? ESTADOS.filter((e) => e !== 'Ganha' && e !== 'Perdida') : estadoInicial ? [estadoInicial] : []
  )
  const [responsavel, setResponsavel] = useState<string[]>([])
  const [canal, setCanal] = useState<string[]>([])
  const [temperatura, setTemperatura] = useState<string[]>([])
  const [interesse, setInteresse] = useState<string[]>([])
  const [ordem, setOrdem] = useState<{ chave: Chave; asc: boolean }>({ chave: 'entrada', asc: false })

  const canais = useMemo(() => opcoesDe(linhas.map((l) => l.canal), 'Sem origem'), [linhas])
  const interesses = useMemo(() => opcoesDe(linhas.map((l) => l.modalidade_interesse), 'Sem interesse'), [linhas])

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    const digitos = termo.replace(/\D/g, '')
    const filtradas = linhas.filter((l) => {
      if (estado.length && !estado.includes(l.estado)) return false
      if (responsavel.length && !responsavel.includes(l.responsavel_id ?? '')) return false
      if (canal.length && !canal.includes(l.canal?.trim() || 'Sem origem')) return false
      if (temperatura.length && !temperatura.includes(l.temperatura ?? 'Morna')) return false
      if (interesse.length && !interesse.includes(l.modalidade_interesse?.trim() || 'Sem interesse')) return false
      if (!termo) return true
      return (
        l.nome.toLowerCase().includes(termo) ||
        (l.email ?? '').toLowerCase().includes(termo) ||
        (digitos.length >= 3 && (l.telefone ?? '').replace(/\D/g, '').includes(digitos))
      )
    })
    const col = COLUNAS.find((c) => c.chave === ordem.chave)!
    return filtradas.sort((a, b) => {
      const va = col.num ? Number(a[col.chave] ?? -1) : texto(a, col)
      const vb = col.num ? Number(b[col.chave] ?? -1) : texto(b, col)
      // Vazios sempre no fim, seja qual for o sentido.
      if (va === '' && vb !== '') return 1
      if (vb === '' && va !== '') return -1
      const r = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'pt')
      return ordem.asc ? r : -r
    })
  }, [linhas, busca, estado, responsavel, canal, temperatura, interesse, ordem])

  function ordenar(chave: Chave) {
    setOrdem((o) => (o.chave === chave ? { chave, asc: !o.asc } : { chave, asc: chave === 'nome' }))
  }


  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center gap-2">
        <CampoPesquisa valor={busca} aoMudar={setBusca} placeholder="Nome, telefone ou email…" className="min-w-[200px] flex-1" />
        <div className="relative z-30 flex flex-wrap items-center gap-1.5">
          <Multi rotulo="Estado" opcoes={ESTADOS.map((e) => ({ valor: e, nome: e }))} escolhidos={estado} mudar={setEstado} />
          <Multi rotulo="Temperatura" opcoes={['Quente', 'Morna', 'Fria'].map((t) => ({ valor: t, nome: t }))} escolhidos={temperatura} mudar={setTemperatura} />
          {canais.length > 1 && <Multi rotulo="Origem" opcoes={canais} escolhidos={canal} mudar={setCanal} />}
          {interesses.length > 1 && <Multi rotulo="Interesse" opcoes={interesses} escolhidos={interesse} mudar={setInteresse} />}
          <Multi
            rotulo="Responsável"
            opcoes={[...pts.map((p) => ({ valor: p.id, nome: p.nome })), { valor: '', nome: 'Sem responsável' }]}
            escolhidos={responsavel}
            mudar={setResponsavel}
          />
          {[estado, temperatura, canal, interesse, responsavel].some((x) => x.length) && (
            <button
              type="button"
              onClick={() => {
                setEstado([])
                setTemperatura([])
                setCanal([])
                setInteresse([])
                setResponsavel([])
              }}
              className="rounded-full px-2 py-1 text-xs font-semibold text-muted hover:text-foreground"
            >
              Limpar filtros
            </button>
          )}
        </div>
        <ExportarCsvButton
          className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm font-medium hover:bg-foreground/[.05] disabled:opacity-50"
          colunas={COLUNAS.map((c) => ({ chave: c.chave, label: c.label }))}
          linhas={visiveis.map((l) => Object.fromEntries(COLUNAS.map((c) => [c.chave, texto(l, c)])))}
          nomeFicheiro={`leads-${slug}`}
        />
      </div>

      <p className="mt-2 text-xs text-muted">
        {visiveis.length === linhas.length ? `${linhas.length} leads` : `${visiveis.length} de ${linhas.length} leads`}
      </p>

      <div className="mt-2 max-h-[calc(100dvh-14rem)] overflow-auto rounded-2xl border border-border-subtle bg-surface shadow-card">
        <table className="w-full border-separate border-spacing-0 text-[13px]">
          <thead>
            <tr>
              {COLUNAS.map((c, i) => (
                <th
                  key={c.chave}
                  scope="col"
                  className={`sticky top-0 z-10 whitespace-nowrap border-b border-border-subtle bg-surface px-2.5 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-muted ${c.largura} ${
                    i === 0 ? 'left-0 z-20' : ''
                  }`}
                >
                  <button type="button" onClick={() => ordenar(c.chave)} className="inline-flex items-center gap-1 hover:text-foreground">
                    {c.label}
                    {ordem.chave === c.chave && (ordem.asc ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visiveis.map((l) => (
              <tr
                key={l.id}
                onClick={() => router.push(`/painel/${slug}/leads/${l.id}`)}
                className="group cursor-pointer odd:bg-foreground/[0.015] hover:bg-brand/[0.06]"
              >
                {COLUNAS.map((c, i) => {
                  const base = `border-b border-border-subtle/70 px-2.5 py-1.5 align-middle ${c.largura}`
                  if (i === 0)
                    return (
                      <td key={c.chave} className={`${base} sticky left-0 bg-surface font-semibold text-foreground`}>
                        <a href={`/painel/${slug}/leads/${l.id}`} onClick={(e) => e.stopPropagation()} className="block max-w-56 truncate hover:underline">
                          {l.nome}
                        </a>
                      </td>
                    )
                  if (c.chave === 'estado') {
                    const cor = ESTADOS_LEAD[l.estado]
                    return (
                      <td key={c.chave} className={base}>
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-foreground">
                          <span className="h-2 w-2 rounded-full" style={{ background: cor.tx }} />
                          {l.estado}
                        </span>
                      </td>
                    )
                  }
                  if (c.chave === 'temperatura') {
                    const t = l.temperatura ?? 'Morna'
                    return (
                      <td key={c.chave} className={base}>
                        <span className="inline-flex items-center gap-1 text-xs text-muted">
                          <span className={`h-2 w-2 rounded-full ${COR_TEMP[t]}`} />
                          {t}
                        </span>
                      </td>
                    )
                  }
                  if (c.chave === 'telefone')
                    return (
                      <td key={c.chave} className={`${base} whitespace-nowrap font-mono text-xs`}>
                        {l.telefone ? (
                          <a href={`tel:${l.telefone}`} onClick={(e) => e.stopPropagation()} className="hover:underline">
                            {l.telefone}
                          </a>
                        ) : null}
                      </td>
                    )
                  if (c.chave === 'proximo_contacto') {
                    const v = l.proximo_contacto
                    const aberta = l.estado !== 'Ganha' && l.estado !== 'Perdida'
                    const cor = !v || !aberta ? '' : v < hoje ? 'text-red-600 font-semibold' : v === hoje ? 'text-amber-700 font-semibold' : ''
                    return (
                      <td key={c.chave} className={`${base} whitespace-nowrap tabular-nums ${cor}`}>
                        {fmtData(v)}
                      </td>
                    )
                  }
                  if (c.chave === 'visita_data')
                    return (
                      <td key={c.chave} className={`${base} whitespace-nowrap tabular-nums`}>
                        {fmtData(l.visita_data)}
                        {l.visita_hora ? ` ${l.visita_hora.slice(0, 5)}` : ''}
                      </td>
                    )
                  if (c.data)
                    return (
                      <td key={c.chave} className={`${base} whitespace-nowrap tabular-nums text-muted`}>
                        {fmtData(l[c.chave] as string | null)}
                      </td>
                    )
                  if (c.chave === 'valor_potencial')
                    return (
                      <td key={c.chave} className={`${base} text-right tabular-nums`}>
                        {l.valor_potencial != null ? `${l.valor_potencial} €` : ''}
                      </td>
                    )
                  if (c.num)
                    return (
                      <td key={c.chave} className={`${base} text-right tabular-nums`}>
                        {texto(l, c)}
                      </td>
                    )
                  const t = texto(l, c)
                  return (
                    <td key={c.chave} className={`${base} text-foreground/85`} title={t.length > 30 ? t : undefined}>
                      <span className="block max-w-64 truncate">{t}</span>
                    </td>
                  )
                })}
              </tr>
            ))}
            {visiveis.length === 0 && (
              <tr>
                <td colSpan={COLUNAS.length} className="px-3 py-8 text-center text-sm text-muted">
                  Nenhuma lead com estes filtros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
