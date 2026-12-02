'use client'

import { useMemo, useState } from 'react'
import Link from '@/components/LinkRapido'
import { normalizarTexto } from '@/lib/texto'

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
  const [filtro, setFiltro] = useState('')

  const linhasFiltradas = useMemo(() => {
    if (!filtro) return linhas
    const alvo = normalizarTexto(filtro)
    return linhas.filter((l) => normalizarTexto(l.nome).includes(alvo))
  }, [linhas, filtro])

  return (
    <>
      <input
        type="text"
        value={filtro}
        onChange={(e) => setFiltro(e.target.value)}
        placeholder="Procurar por nome…"
        className="mt-4 w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
      />

      <div className="mt-4 flex flex-col gap-2">
        {linhasFiltradas.map((l) => (
          <Link
            key={l.id}
            // Sem nenhuma avaliação, o histórico estaria vazio: abre logo a nova.
            href={`/painel/${slug}/avaliacoes/${l.id}${l.ultimaData ? '' : '/nova'}`}
            className="flex flex-col gap-2 rounded-xl border border-border-subtle bg-surface p-4 transition-colors hover:border-black/30"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-foreground">{l.nome}</span>
              <div className="flex items-center gap-2">
                {l.reavaliacaoAtrasada && (
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                    Reavaliação prevista
                  </span>
                )}
                <span className="text-xs text-muted">
                  {l.ultimaData ? `última em ${l.ultimaData}` : 'sem avaliações'}
                </span>
              </div>
            </div>
            {l.ultimaData && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                <span>{l.pesoKg != null ? `${l.pesoKg} kg` : 'sem peso'}</span>
                {l.imc != null && <span>· IMC {l.imc}</span>}
                {l.massaGordaPct != null && <span>· {l.massaGordaPct}% gordura</span>}
              </div>
            )}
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
