'use client'

import { useState, useTransition } from 'react'
import { Check } from 'lucide-react'
import {
  confirmarRecebimentos,
  emitirFaturasEmLote,
  pedirFaturaDaLinha,
  type Origem,
} from '@/app/painel/coordenacao/faturacao/actions'
import { confirmar } from '@/components/confirmar'

// Caixa "Recebido" de uma linha: marca ou desmarca.
export function CaixaRecebido({ linha, confirmado }: { linha: Origem; confirmado: boolean }) {
  const [aGravar, iniciar] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={confirmado}
      aria-label={confirmado ? 'Recebido (tocar para desmarcar)' : 'Marcar como recebido'}
      disabled={aGravar}
      title={erro ?? undefined}
      onClick={() =>
        iniciar(async () => {
          const r = await confirmarRecebimentos([linha], !confirmado)
          setErro('error' in r ? r.error : null)
        })
      }
      className={`inline-flex h-6 w-6 items-center justify-center rounded-md border-2 transition-colors disabled:opacity-50 ${
        confirmado ? 'border-foreground bg-foreground text-background' : erro ? 'border-red-500' : 'border-zinc-300 dark:border-zinc-600'
      }`}
    >
      {confirmado && <Check className="h-4 w-4" strokeWidth={3} />}
    </button>
  )
}

// Total de um método num dia: um toque confirma todas as linhas desse
// método nesse dia (ex.: o total do TPA bate com o talão do terminal).
export function ChipMetodo({
  metodo,
  total,
  linhas,
  todasConfirmadas,
}: {
  metodo: string
  total: string
  linhas: Origem[]
  todasConfirmadas: boolean
}) {
  const [aGravar, iniciar] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  // Na paleta da app o vermelho é só para alertas: por confirmar fica
  // com contorno (é um botão), confirmado fica cinzento com o visto.
  const cls = todasConfirmadas
    ? 'bg-foreground/[.06] text-foreground/70'
    : 'border border-border-strong bg-surface text-foreground hover:bg-foreground/[.05]'
  return (
    <button
      type="button"
      disabled={todasConfirmadas || aGravar}
      title={erro ?? (todasConfirmadas ? 'Tudo confirmado' : `Confirmar todos os pagamentos de ${metodo} deste dia`)}
      onClick={async () => {
        if (!(await confirmar(`Confirmar como recebidos todos os pagamentos de ${metodo} deste dia (${total})?`))) return
        iniciar(async () => {
          const r = await confirmarRecebimentos(linhas, true)
          setErro('error' in r ? r.error : null)
        })
      }}
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums disabled:cursor-default ${cls} ${aGravar ? 'opacity-60' : ''}`}
    >
      {metodo} {total}
      {todasConfirmadas ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : <span className="font-medium">· confirmar</span>}
    </button>
  )
}

export function PedirFatura({ linha }: { linha: Origem }) {
  const [aGravar, iniciar] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  return (
    <span className="inline-flex items-center gap-1">
      <button
        type="button"
        disabled={aGravar}
        onClick={() =>
          iniciar(async () => {
            const r = await pedirFaturaDaLinha(linha)
            setErro('error' in r ? r.error : null)
          })
        }
        className="rounded-full border border-border-subtle px-2.5 py-0.5 text-xs font-semibold text-foreground hover:bg-foreground/[.05] disabled:opacity-50"
      >
        {aGravar ? 'A pedir…' : 'Pedir fatura'}
      </button>
      {erro && <span className="text-xs text-red-600">{erro}</span>}
    </span>
  )
}

const BLOCO = 5

// Emite no ZS Go as faturas indicadas, aos poucos, mostrando o progresso.
export function EmitirFaturas({ ids, rotulo, discreto = false }: { ids: string[]; rotulo: string; discreto?: boolean }) {
  const [estado, setEstado] = useState<{ feitas: number; emitidas: number; erros: { id: string; erro: string }[] } | null>(null)
  const [aEmitir, setAEmitir] = useState(false)

  async function emitir() {
    if (
      !(await confirmar(
        `Emitir ${ids.length} ${ids.length === 1 ? 'fatura' : 'faturas'} no ZS Go?\n\nAs faturas seguem para as Finanças e não se podem desfazer aqui.`
      ))
    )
      return
    setAEmitir(true)
    const erros: { id: string; erro: string }[] = []
    let emitidas = 0
    for (let i = 0; i < ids.length; i += BLOCO) {
      const bloco = ids.slice(i, i + BLOCO)
      try {
        const r = await emitirFaturasEmLote(bloco)
        if ('error' in r) {
          erros.push(...bloco.map((id) => ({ id, erro: r.error })))
        } else {
          for (const x of r) {
            if (x.ok) emitidas++
            else erros.push({ id: x.id, erro: x.erro ?? 'Erro desconhecido.' })
          }
        }
      } catch (e) {
        erros.push(...bloco.map((id) => ({ id, erro: e instanceof Error ? e.message : 'Erro de ligação.' })))
      }
      setEstado({ feitas: Math.min(i + BLOCO, ids.length), emitidas, erros: [...erros] })
    }
    setAEmitir(false)
  }

  if (ids.length === 0 && !estado) return null
  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={emitir}
        disabled={aEmitir || ids.length === 0}
        className={
          discreto
            ? 'rounded-full border border-border-subtle bg-surface px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-foreground/[.05] disabled:opacity-50'
            : 'rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-black shadow-pop hover:bg-brand-strong disabled:opacity-60'
        }
      >
        {aEmitir && estado ? `A emitir… ${estado.feitas} de ${ids.length}` : aEmitir ? 'A emitir…' : rotulo}
      </button>
      {estado && !aEmitir && (
        <p className="text-right text-xs text-muted">
          {estado.emitidas} {estado.emitidas === 1 ? 'emitida' : 'emitidas'}
          {estado.erros.length > 0 && (
            <span className="text-red-600">
              {' '}
              · {estado.erros.length} com erro: {[...new Set(estado.erros.map((e) => e.erro))].slice(0, 2).join(' · ')}
            </span>
          )}
        </p>
      )}
    </div>
  )
}
