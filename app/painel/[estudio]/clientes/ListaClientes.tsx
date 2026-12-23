'use client'

import { useMemo, useState } from 'react'
import Link from '@/components/LinkRapido'
import { ChevronRight, Search } from 'lucide-react'
import { normalizarTexto } from '@/lib/texto'
import EditarClienteModal, { type ClienteEdicao } from './EditarClienteModal'
import type { EstadoCliente, GeneroCliente } from '@/lib/supabase/database.types'
import { usePesquisaGuardada } from '@/lib/navegacao/usePesquisaGuardada'
import { Multi, opcoesDe, passaFiltro, type ValoresFiltro } from '@/components/filtros/FiltrosEscolha'

// Valores de cada cliente para os filtros de escolha múltipla.
function valoresDoCliente(l: LinhaCliente) {
  return {
    estado: l.estadoLabel,
    pagamento: l.pagamentoEmDia === null ? 'Sem pagamentos' : l.pagamentoEmDia ? 'Em dia' : 'Em atraso',
    frequencia: l.frequenciaSemanal ? `${l.frequenciaSemanal}× por semana` : 'Sem frequência',
    genero: l.genero ?? 'Sem género',
    nif: l.nif?.trim() ? 'Com contribuinte' : 'Sem contribuinte',
  }
}

export type LinhaCliente = {
  id: string
  numeroSocio: string | null
  nome: string
  nomePreferido: string | null
  telefone: string | null
  email: string | null
  nif: string | null
  nascimento: string | null
  frequenciaSemanal: number | null
  estado: EstadoCliente
  genero: GeneroCliente | null
  estadoLabel: string
  estadoBg: string
  estadoTx: string
  alertaDot: string
  inscricaoLabel: string
  idadeLabel: string | null
  pagamentoLabel: string
  pagamentoEmDia: boolean | null
  treinosLabel: string
  aniversarioLabel: string | null
  // Campos da ficha que estão por preencher (rótulos).
  emFalta: string[]
  emFaltaTexto: string
}

export default function ListaClientes({
  linhas,
  slug,
  mostrarEmFalta = false,
  linhaDeCima,
  filtros,
}: {
  linhas: LinhaCliente[]
  slug: string
  // A barra de cima da lista: uma linha opcional por cima (os serviços)
  // e, a seguir à pesquisa, os filtros — vêm prontos da página.
  linhaDeCima?: React.ReactNode
  filtros?: React.ReactNode
  // Com o filtro "Dados incompletos" ativo, cada linha diz o que falta.
  mostrarEmFalta?: boolean
}) {
  const [filtro, setFiltro] = usePesquisaGuardada()
  const [editando, setEditando] = useState<ClienteEdicao | null>(null)
  const [escolhas, setEscolhas] = useState<ValoresFiltro>({})
  const grupos = useMemo(() => {
    const v = linhas.map(valoresDoCliente)
    return [
      { chave: 'estado', rotulo: 'Estado', opcoes: opcoesDe(v.map((x) => x.estado)) },
      { chave: 'pagamento', rotulo: 'Pagamento', opcoes: opcoesDe(v.map((x) => x.pagamento)) },
      { chave: 'frequencia', rotulo: 'Frequência', opcoes: opcoesDe(v.map((x) => x.frequencia)) },
      { chave: 'genero', rotulo: 'Género', opcoes: opcoesDe(v.map((x) => x.genero)) },
      { chave: 'nif', rotulo: 'Contribuinte', opcoes: opcoesDe(v.map((x) => x.nif)) },
    ].filter((g) => g.opcoes.length > 1)
  }, [linhas])
  const comEscolhas = Object.values(escolhas).some((x) => x.length > 0)

  const linhasFiltradas = useMemo(() => {
    const base = linhas.filter((l) => passaFiltro(escolhas, [], valoresDoCliente(l), ''))
    if (!filtro) return base
    const alvo = normalizarTexto(filtro)
    return base.filter(
      (l) =>
        normalizarTexto(l.nome).includes(alvo) ||
        (l.numeroSocio && normalizarTexto(l.numeroSocio).includes(alvo))
    )
  }, [linhas, filtro, escolhas])

  return (
    <>
      <div role="toolbar" aria-label="Procurar e filtrar" className="barra em-linhas mt-5">
        {linhaDeCima}
        <div className="barra-linha">
          <div className="relative min-w-[12rem] flex-1 max-sm:w-full max-sm:flex-none sm:max-w-[13rem]">
            <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-muted">
              <Search className="h-4 w-4" />
            </span>
            <input
              type="text"
              value={filtro}
              onChange={(e) => setFiltro(e.target.value)}
              placeholder="Procurar por nome ou nº…"
              aria-label="Procurar por nome ou nº de sócio"
              className="barra-campo w-full pl-8"
            />
          </div>
          {filtros}
        </div>
        {grupos.length > 0 && (
          <div className="barra-linha relative z-30 flex flex-wrap items-center gap-1.5">
            {grupos.map((g) => (
              <Multi
                key={g.chave}
                rotulo={g.rotulo}
                opcoes={g.opcoes}
                escolhidos={escolhas[g.chave] ?? []}
                mudar={(n) => setEscolhas((a) => ({ ...a, [g.chave]: n }))}
              />
            ))}
            {comEscolhas && (
              <button type="button" onClick={() => setEscolhas({})} className="rounded-full px-2 py-1 text-xs font-semibold text-muted hover:text-foreground">
                Limpar filtros
              </button>
            )}
            <span className="ml-auto text-xs tabular-nums text-muted">
              {linhasFiltradas.length} de {linhas.length}
            </span>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-col overflow-hidden rounded-2xl border border-border-subtle shadow-card">
        {linhasFiltradas.map((l, i) => (
          // Linha de lista como no iPhone/iPad: o nome em destaque, os
          // detalhes por baixo a cinzento e uma seta à direita — a linha
          // inteira abre a ficha (botão direito: editar sem sair daqui).
          <Link
            key={l.id}
            href={`/painel/${slug}/clientes/${l.id}`}
            title="Abrir a ficha · botão direito para editar"
            onContextMenu={(e) => {
              e.preventDefault()
              setEditando({
                id: l.id,
                nome: l.nome,
                nomePreferido: l.nomePreferido,
                numeroSocio: l.numeroSocio,
                telefone: l.telefone,
                email: l.email,
                nif: l.nif,
                nascimento: l.nascimento,
                frequenciaSemanal: l.frequenciaSemanal,
                estado: l.estado,
                genero: l.genero,
              })
            }}
            className={`flex items-center gap-3 bg-surface px-4 py-3 text-sm transition-colors ${i > 0 ? 'border-t border-border-subtle' : ''}`}
          >
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: l.alertaDot }} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="truncate text-[15px] font-semibold tracking-[-0.01em] text-foreground">{l.nome}</span>
                <span className="font-mono text-[11px] text-muted">{l.numeroSocio ?? '—'}</span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted sm:gap-x-4">
                {/* No computador ficam em colunas alinhadas; no telemóvel
                    correm seguidos, para a linha não crescer em altura. */}
                <span className="sm:w-44 sm:shrink-0">{l.inscricaoLabel}</span>
                <span className="sm:w-16 sm:shrink-0">{l.idadeLabel ?? '—'}</span>
                <span className="sm:w-36 sm:shrink-0">
                  {l.pagamentoEmDia === null ? (
                    l.pagamentoLabel
                  ) : (
                    <span className={l.pagamentoEmDia ? '' : 'font-medium text-red-600'}>{l.pagamentoLabel}</span>
                  )}
                </span>
                <span className="sm:w-32 sm:shrink-0">{l.treinosLabel}</span>
                <span className="max-sm:hidden sm:w-40 sm:shrink-0">{l.aniversarioLabel}</span>
                <span className="sm:hidden">{l.telefone ?? 'sem contacto'}</span>
              </div>
              {mostrarEmFalta && l.emFalta.length > 0 && (
                <div className="mt-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">Falta: {l.emFalta.join(' · ')}</div>
              )}
            </div>
            <span className="w-28 shrink-0 text-right text-xs text-muted max-sm:hidden">{l.telefone ?? 'sem contacto'}</span>
            <span
              className="shrink-0 rounded-full px-2.5 py-0.5 text-center text-[11px] font-medium"
              style={{ background: l.estadoBg, color: l.estadoTx }}
            >
              {l.estadoLabel}
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted opacity-60" />
          </Link>
        ))}
      </div>

      {linhasFiltradas.length === 0 && (
        <div className="mt-6 rounded-xl border border-dashed border-border-subtle p-8 text-center text-sm text-muted">
          {filtro ? 'Nenhum cliente com esse nome.' : 'Ainda não há clientes com este filtro.'}
        </div>
      )}

      {editando && (
        <EditarClienteModal slug={slug} cliente={editando} onFechar={() => setEditando(null)} />
      )}
    </>
  )
}
