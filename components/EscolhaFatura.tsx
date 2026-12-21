'use client'

import { useState } from 'react'
import IndicadorSegmento from '@/components/IndicadorSegmento'

// A fatura pede-se sempre (decisão do dono, 14 dez 2026): quem regista o
// pagamento ou a venda só escolhe se o cliente quer contribuinte (e qual
// o NIF) ou "Sem contribuinte" (a fatura sai em consumidor final). Não emite nada — a
// fatura é emitida depois, na Faturação.
//
// Campos enviados: "fatura_tipo" ("nif" | "cf"), "nif" e, se
// pedido, "nome_fatura" (vendas a quem não é cliente).
export default function EscolhaFatura({
  nifInicial = null,
  mostrarNome = false,
  rotuloNome = 'Nome na fatura',
  className = '',
}: {
  nifInicial?: string | null
  mostrarNome?: boolean
  rotuloNome?: string
  className?: string
}) {
  const [tipo, setTipo] = useState<'nif' | 'cf'>(nifInicial ? 'nif' : 'cf')
  const labelCls = 'text-[11px] font-semibold uppercase tracking-wide text-muted'
  const inputCls =
    'rounded-md border border-border-strong bg-white px-2 py-1 text-sm outline-none focus:ring-2 focus:ring-brand/50 dark:bg-zinc-900'

  return (
    <fieldset className={`rounded-xl border border-border-subtle p-2 ${className}`}>
      <legend className={`px-1 ${labelCls}`}>Fatura</legend>
      <input type="hidden" name="fatura_tipo" value={tipo} />
      <div className="barra-segmento">
        <IndicadorSegmento />
        <button type="button" aria-pressed={tipo === 'nif'} onClick={() => setTipo('nif')} className="barra-item">
          Com contribuinte
        </button>
        <button type="button" aria-pressed={tipo === 'cf'} onClick={() => setTipo('cf')} className="barra-item">
          Sem contribuinte
        </button>
      </div>
      {tipo === 'nif' && (
        <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          <div className="flex flex-col gap-0.5">
            <label htmlFor="fatura_nif" className={labelCls}>
              NIF
            </label>
            <input
              id="fatura_nif"
              name="nif"
              inputMode="numeric"
              maxLength={11}
              required
              defaultValue={nifInicial ?? ''}
              className={inputCls}
            />
          </div>
          {mostrarNome && (
            <div className="flex flex-col gap-0.5">
              <label htmlFor="fatura_nome" className={labelCls}>
                {rotuloNome}
              </label>
              <input id="fatura_nome" name="nome_fatura" maxLength={120} className={inputCls} />
            </div>
          )}
        </div>
      )}
    </fieldset>
  )
}
