'use client'

import { useMemo } from 'react'
import Link from '@/components/LinkRapido'
import { normalizarTexto } from '@/lib/texto'
import CampoPesquisa from '@/components/CampoPesquisa'
import { ChevronRight } from 'lucide-react'
import { usePesquisaGuardada } from '@/lib/navegacao/usePesquisaGuardada'

export type LinhaTreino = {
  id: string
  nome: string
  objetivo: string | null
  alertaLabel: string | null
  alertaBg: string
  alertaTx: string
  alertaDot: string
  ultimoTreinoLabel: string
}

export default function ListaTreinos({ linhas, slug }: { linhas: LinhaTreino[]; slug: string }) {
  const [filtro, setFiltro] = usePesquisaGuardada()

  const linhasFiltradas = useMemo(() => {
    if (!filtro) return linhas
    const alvo = normalizarTexto(filtro)
    return linhas.filter((l) => normalizarTexto(l.nome).includes(alvo))
  }, [linhas, filtro])

  return (
    <>
      <CampoPesquisa valor={filtro} aoMudar={setFiltro} placeholder="Procurar cliente…" className="mt-6" />

      <div className="mt-3 flex flex-col overflow-hidden rounded-2xl border border-border-subtle">
        {linhasFiltradas.map((l, i) => (
          <Link
            key={l.id}
            href={`/painel/${slug}/treinos/${l.id}`}
            className={`flex items-center gap-3 bg-surface px-4 py-3 text-sm ${i > 0 ? 'border-t border-border-subtle' : ''}`}
          >
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: l.alertaDot }} />
            <div className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold tracking-[-0.01em] text-foreground">{l.nome}</span>
              {l.objetivo && <p className="mt-0.5 truncate text-xs text-muted">{l.objetivo}</p>}
            </div>
              {l.alertaLabel && (
                <span
                  className="shrink-0 rounded-full px-2 py-0.5 text-xs font-medium"
                  style={{ background: l.alertaBg, color: l.alertaTx }}
                >
                  {l.alertaLabel}
                </span>
              )}
            <span className="shrink-0 text-xs text-muted">{l.ultimoTreinoLabel}</span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted opacity-60" />
          </Link>
        ))}
      </div>

      {linhasFiltradas.length === 0 && (
        <div className="mt-6 rounded-xl border border-dashed border-border-subtle p-8 text-center text-sm text-muted">
          {filtro ? 'Nenhum cliente com esse nome.' : 'Ainda não há clientes neste estúdio.'}
        </div>
      )}
    </>
  )
}
