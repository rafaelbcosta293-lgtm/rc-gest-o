'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Paperclip, Plus, X } from 'lucide-react'
import { MOTIVOS_FALTA } from '@/lib/data/equipaRH'
import IndicadorSegmento from '@/components/IndicadorSegmento'
import { registarFalta } from './actions'
import { enviarFicheiro } from './ficheiros'

const campo =
  'mt-1 block w-full rounded-xl border border-border-subtle bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-brand'
const rotulo = 'text-xs font-medium text-muted'

export default function NovaFalta({ perfilId, hoje }: { perfilId: string; hoje: string }) {
  const router = useRouter()
  const [aberto, setAberto] = useState(false)
  const [inicio, setInicio] = useState(hoje)
  const [fim, setFim] = useState(hoje)
  const [justificada, setJustificada] = useState(true)
  const [motivo, setMotivo] = useState<string>('')
  const [nota, setNota] = useState('')
  const [ficheiro, setFicheiro] = useState<File | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [aGravar, setAGravar] = useState(false)

  function limpar() {
    setInicio(hoje)
    setFim(hoje)
    setJustificada(true)
    setMotivo('')
    setNota('')
    setFicheiro(null)
    setErro(null)
  }

  async function gravar(e: React.FormEvent) {
    e.preventDefault()
    setErro(null)
    if (justificada && !motivo) return setErro('Escolha o motivo da falta.')
    setAGravar(true)
    try {
      let documento = null
      if (ficheiro) {
        const enviado = await enviarFicheiro(perfilId, 'documentos', ficheiro, ficheiro.name)
        if ('error' in enviado) return setErro(enviado.error)
        documento = {
          nome: `Justificação ${inicio.slice(8, 10)}/${inicio.slice(5, 7)}/${inicio.slice(0, 4)}`,
          categoria: 'Justificação de falta',
          caminho: enviado.caminho,
          tamanho: enviado.tamanho,
          tipo: enviado.tipo,
        }
      }
      const r = await registarFalta(perfilId, {
        inicio,
        fim: fim < inicio ? inicio : fim,
        justificada,
        motivo: justificada ? motivo : null,
        nota: nota.trim() || null,
        documento,
      })
      if ('error' in r) return setErro(r.error)
      limpar()
      setAberto(false)
      router.refresh()
    } finally {
      setAGravar(false)
    }
  }

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-surface px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-foreground/[.05]"
      >
        <Plus className="h-3.5 w-3.5" strokeWidth={2.5} /> Registar falta
      </button>
    )
  }

  return (
    <form onSubmit={gravar} className="mt-1 w-full basis-full space-y-3 rounded-2xl border border-border-subtle bg-background/60 p-3 sm:p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-foreground">Nova falta</p>
        <button
          type="button"
          onClick={() => {
            limpar()
            setAberto(false)
          }}
          aria-label="Fechar"
          className="grid h-7 w-7 place-items-center rounded-full text-muted hover:bg-foreground/[.06]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="barra-segmento w-full" role="group" aria-label="Tipo de falta">
        <IndicadorSegmento />
        {[
          { v: true, t: 'Justificada' },
          { v: false, t: 'Injustificada' },
        ].map((o) => (
          <button
            key={o.t}
            type="button"
            aria-pressed={justificada === o.v}
            onClick={() => setJustificada(o.v)}
            className="barra-item flex-1 justify-center"
          >
            {o.t}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className={rotulo}>
          De
          <input
            type="date"
            required
            value={inicio}
            onChange={(e) => {
              setInicio(e.target.value)
              if (fim < e.target.value) setFim(e.target.value)
            }}
            className={campo}
          />
        </label>
        <label className={rotulo}>
          Até
          <input type="date" required value={fim} min={inicio} onChange={(e) => setFim(e.target.value)} className={campo} />
        </label>
      </div>

      {justificada && (
        <label className={`block ${rotulo}`}>
          Motivo
          <select value={motivo} onChange={(e) => setMotivo(e.target.value)} className={campo}>
            <option value="">Escolher…</option>
            {MOTIVOS_FALTA.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
      )}

      <label className={`block ${rotulo}`}>
        Nota (opcional)
        <input value={nota} maxLength={300} onChange={(e) => setNota(e.target.value)} className={campo} />
      </label>

      <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
        <Paperclip className="h-4 w-4 text-muted" />
        <span className="min-w-0 flex-1 truncate">{ficheiro ? ficheiro.name : 'Anexar justificação (opcional)'}</span>
        {ficheiro && (
          <button type="button" onClick={() => setFicheiro(null)} className="text-xs text-muted hover:text-foreground">
            Tirar
          </button>
        )}
        <input
          type="file"
          accept="image/*,application/pdf,.doc,.docx"
          className="hidden"
          onChange={(e) => setFicheiro(e.target.files?.[0] ?? null)}
        />
      </label>

      {erro && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p>}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={aGravar}
          className="rounded-full bg-foreground px-4 py-1.5 text-sm font-semibold text-background disabled:opacity-50"
        >
          {aGravar ? 'A gravar…' : 'Registar falta'}
        </button>
      </div>
    </form>
  )
}
