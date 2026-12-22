'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { GripVertical, X } from 'lucide-react'
import LinhaForm from './LinhaForm'
import { GRELHA, celula } from './estilos'
import SubmitButton from '@/components/SubmitButton'
import ConfirmarAcao from '@/components/ConfirmarAcao'
import { atualizarPlano, apagarPlano, reordenarPlanos } from './actions'
import type { Plano, Servico } from '@/lib/supabase/database.types'
import { TAXAS } from '@/lib/data/taxas'

// Lista arrastável (pega à esquerda de cada linha, ao estilo
// Trello/Notion) — a ordem em ecrã atualiza-se logo ao arrastar, por
// cima da lista que veio do servidor; só ao soltar é que grava a ordem
// nova, de uma vez, e volta a sincronizar com o servidor.
export default function ListaPlanos({ planos: planosIniciais, servicos }: { planos: Plano[]; servicos: Servico[] }) {
  const router = useRouter()
  const [planos, setPlanos] = useState(planosIniciais)
  const [arrastadoId, setArrastadoId] = useState<string | null>(null)

  function arrastarSobre(idAlvo: string) {
    if (!arrastadoId || arrastadoId === idAlvo) return
    setPlanos((lista) => {
      const origem = lista.findIndex((p) => p.id === arrastadoId)
      const destino = lista.findIndex((p) => p.id === idAlvo)
      if (origem === -1 || destino === -1) return lista
      const nova = [...lista]
      const [item] = nova.splice(origem, 1)
      nova.splice(destino, 0, item)
      return nova
    })
  }

  function aoLargar() {
    setArrastadoId(null)
    const ids = planos.map((p) => p.id)
    reordenarPlanos(ids).then(() => router.refresh())
  }

  return (
    <div className="mt-2 overflow-hidden rounded-2xl border border-border-subtle bg-surface">
      <div className={`${GRELHA} border-b border-border-subtle px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted max-md:hidden`}>
        <span />
        <span className="px-2">Tipo</span>
        <span className="px-2">Serviço</span>
        <span className="px-2">Nome</span>
        <span className="px-2 text-right">Valor €</span>
        <span className="px-2 text-right" title="Sessões por semana">Ses./sem</span>
        <span className="text-center">Ativo</span>
        <span />
        <span />
      </div>
      {planos.map((p) => (
        <div
          key={`${p.id}|${p.taxa}|${p.servico_id}|${p.nome}|${p.valor}|${p.sessoes_por_semana}|${p.ativo}`}
          draggable
          onDragStart={() => setArrastadoId(p.id)}
          onDragOver={(e) => {
            e.preventDefault()
            arrastarSobre(p.id)
          }}
          onDragEnd={aoLargar}
          className={`${GRELHA} border-b border-border-subtle px-2 py-px last:border-b-0 hover:bg-brand/[.04] max-md:py-2 ${
            arrastadoId === p.id ? 'opacity-40' : ''
          } ${p.ativo ? '' : 'text-muted'}`}
        >
          <span
            className="flex cursor-grab justify-center max-md:hidden text-zinc-500 dark:text-zinc-400 active:cursor-grabbing"
            title="Arrastar para reordenar"
          >
            <GripVertical className="h-4 w-4" />
          </span>
          <LinhaForm action={atualizarPlano}>
            <input type="hidden" name="id" value={p.id} />
            <select name="taxa" defaultValue={p.taxa ?? ''} aria-label="Tipo" className={celula}>
              <option value="">Mensalidade</option>
              {TAXAS.map((t) => (
                <option key={t.chave} value={t.chave}>
                  {t.nome}
                </option>
              ))}
            </select>
            <select name="servico_id" defaultValue={p.servico_id} aria-label="Serviço do plano" className={celula}>
              {servicos.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nome}
                </option>
              ))}
            </select>
            <input name="nome" defaultValue={p.nome} aria-label="Nome" className={`${celula} font-medium`} />
            <input name="valor" type="number" step="0.01" defaultValue={p.valor} aria-label="Valor em euros" className={`${celula} text-right tabular-nums`} />
            <input
              name="sessoes_por_semana"
              type="number"
              aria-label="Sessões por semana"
              title="Frequência semanal, não o total do ciclo — ex.: Express/Premium 4 → 1, 8 → 2, 12 → 3"
              defaultValue={p.sessoes_por_semana ?? ''}
              className={`${celula} text-right tabular-nums`}
            />
            <label className="flex justify-center">
              <input type="checkbox" name="ativo" defaultChecked={p.ativo} aria-label="Ativo" className="h-4 w-4 accent-[var(--brand)]" />
            </label>
          </LinhaForm>
          <ConfirmarAcao
            action={apagarPlano}
            className="flex justify-center"
            confirmacao={`Tens a certeza que queres eliminar "${p.nome}"? Esta ação não pode ser desfeita.`}
          >
            <input type="hidden" name="id" value={p.id} />
            <SubmitButton
              pendingText="…"
              aria-label="Eliminar plano"
              className="rounded-full p-1 text-zinc-500 !shadow-none hover:bg-red-500/10 hover:text-red-600 dark:text-zinc-400"
            >
              <X className="h-3.5 w-3.5" />
            </SubmitButton>
          </ConfirmarAcao>
        </div>
      ))}
      {planos.length === 0 && <div className="p-6 text-center text-sm text-muted">Ainda não há planos registados.</div>}
    </div>
  )
}
