'use client'

import { useMemo } from 'react'
import Link from '@/components/LinkRapido'
import { normalizarTexto } from '@/lib/texto'
import CampoPesquisa from '@/components/CampoPesquisa'
import { ChevronRight } from 'lucide-react'
import { usePesquisaGuardada } from '@/lib/navegacao/usePesquisaGuardada'

export type LinhaAvaliacao = {
  id: string
  nome: string
  reavaliacaoAtrasada: boolean
  ultimaData: string | null
  pesoKg: number | null
  imc: number | null
  massaGordaPct: number | null
}

export default function ListaAvaliacoes({
  linhas,
  slug,
}: {
  linhas: LinhaAvaliacao[]
  slug: string
}) {
  const [filtro, setFiltro] = usePesquisaGuardada()

  const linhasFiltradas = useMemo(() => {
    if (!filtro) return linhas
    const alvo = normalizarTexto(filtro)
    return linhas.filter((l) => normalizarTexto(l.nome).includes(alvo))
  }, [linhas, filtro])

  return (
    <>
      <CampoPesquisa valor={filtro} aoMudar={setFiltro} placeholder="Procurar por nome…" className="mt-4" />

      <div className="mt-3 flex flex-col overflow-hidden rounded-2xl border border-border-subtle">
        {linhasFiltradas.map((l, i) => (
          <Link
            key={l.id}
            // Sem nenhuma avaliação, o histórico estaria vazio: abre logo a nova.
            href={`/painel/${slug}/avaliacoes/${l.id}${l.ultimaData ? '' : '/nova'}`}
            className={`flex items-center gap-3 bg-surface px-4 py-3 text-sm ${i > 0 ? 'border-t border-border-subtle' : ''}`}
          >
            <div className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold tracking-[-0.01em] text-foreground">{l.nome}</span>
              {l.ultimaData && (
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                  <span>{l.pesoKg != null ? `${l.pesoKg} kg` : 'sem peso'}</span>
                  {l.imc != null && <span>· IMC {l.imc}</span>}
                  {l.massaGordaPct != null && <span>· {l.massaGordaPct}% gordura</span>}
                </div>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
                {l.reavaliacaoAtrasada && (
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                    Reavaliação prevista
                  </span>
                )}
                <span className="text-xs text-muted">
                  {l.ultimaData ? `última em ${l.ultimaData}` : 'sem avaliações'}
                </span>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted opacity-60" />
          </Link>
        ))}
      </div>

      {linhasFiltradas.length === 0 && (
        <div className="mt-6 rounded-xl border border-dashed border-border-subtle p-8 text-center text-sm text-muted">
          {filtro ? 'Nenhum cliente ativo com esse nome.' : 'Ainda não há clientes ativos neste estúdio.'}
        </div>
      )}
    </>
  )
}
