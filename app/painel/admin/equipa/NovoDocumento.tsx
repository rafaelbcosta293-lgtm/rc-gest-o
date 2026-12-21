'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Upload } from 'lucide-react'
import { CATEGORIAS_DOCUMENTO } from '@/lib/data/equipaRH'
import { registarDocumento } from './actions'
import { enviarFicheiro } from './ficheiros'

const campo =
  'mt-1 block w-full rounded-xl border border-border-subtle bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-brand'
const rotulo = 'text-xs font-medium text-muted'

const semExtensao = (n: string) => n.replace(/\.[^.]+$/, '')

export default function NovoDocumento({ perfilId }: { perfilId: string }) {
  const router = useRouter()
  const entrada = useRef<HTMLInputElement>(null)
  const [ficheiro, setFicheiro] = useState<File | null>(null)
  const [nome, setNome] = useState('')
  const [categoria, setCategoria] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [aEnviar, setAEnviar] = useState(false)

  function cancelar() {
    setFicheiro(null)
    setNome('')
    setCategoria('')
    setErro(null)
    if (entrada.current) entrada.current.value = ''
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    if (!ficheiro) return
    setErro(null)
    if (!categoria) return setErro('Escolha o tipo de documento.')
    if (!nome.trim()) return setErro('Dê um nome ao documento.')
    setAEnviar(true)
    try {
      const enviado = await enviarFicheiro(perfilId, 'documentos', ficheiro, ficheiro.name)
      if ('error' in enviado) return setErro(enviado.error)
      const r = await registarDocumento(perfilId, { nome, categoria, caminho: enviado.caminho, tamanho: enviado.tamanho, tipo: enviado.tipo })
      if ('error' in r) return setErro(r.error)
      cancelar()
      router.refresh()
    } finally {
      setAEnviar(false)
    }
  }

  return (
    <div className={ficheiro ? 'w-full basis-full' : undefined}>
      <input
        ref={entrada}
        type="file"
        accept="image/*,application/pdf,.doc,.docx"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null
          setFicheiro(f)
          if (f) setNome(semExtensao(f.name).slice(0, 120))
        }}
      />
      {!ficheiro ? (
        <button
          type="button"
          onClick={() => entrada.current?.click()}
          className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-surface px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-foreground/[.05]"
        >
          <Upload className="h-3.5 w-3.5" strokeWidth={2.5} /> Juntar documento
        </button>
      ) : (
        <form onSubmit={guardar} className="mt-1 space-y-3 rounded-2xl border border-border-subtle bg-background/60 p-3 sm:p-4">
          <p className="truncate text-sm font-semibold text-foreground">{ficheiro.name}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={rotulo}>
              Tipo
              <select value={categoria} onChange={(e) => setCategoria(e.target.value)} className={campo}>
                <option value="">Escolher…</option>
                {CATEGORIAS_DOCUMENTO.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className={rotulo}>
              Nome
              <input value={nome} maxLength={120} onChange={(e) => setNome(e.target.value)} className={campo} />
            </label>
          </div>
          {erro && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={cancelar} className="rounded-full px-3 py-1.5 text-sm font-semibold text-muted hover:text-foreground">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={aEnviar}
              className="rounded-full bg-foreground px-4 py-1.5 text-sm font-semibold text-background disabled:opacity-50"
            >
              {aEnviar ? 'A enviar…' : 'Guardar'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
