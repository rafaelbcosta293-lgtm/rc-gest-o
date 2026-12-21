'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Camera } from 'lucide-react'
import { avisar, confirmar } from '@/components/confirmar'
import Avatar from './Avatar'
import { definirFoto } from './actions'
import { enviarFicheiro, reduzirFoto } from './ficheiros'

export default function FotoPessoa({ perfilId, nome, foto }: { perfilId: string; nome: string; foto: string | null }) {
  const router = useRouter()
  const entrada = useRef<HTMLInputElement>(null)
  const [aEnviar, setAEnviar] = useState(false)

  async function escolher(ficheiro: File | undefined) {
    if (!ficheiro) return
    setAEnviar(true)
    try {
      let imagem: Blob
      try {
        imagem = await reduzirFoto(ficheiro)
      } catch {
        await avisar('Não foi possível abrir esta foto. Escolha uma foto JPG ou PNG.')
        return
      }
      const enviado = await enviarFicheiro(perfilId, 'foto', imagem, 'foto.jpg')
      if ('error' in enviado) {
        await avisar(enviado.error)
        return
      }
      const r = await definirFoto(perfilId, enviado.caminho)
      if ('error' in r) await avisar(r.error)
      else router.refresh()
    } finally {
      setAEnviar(false)
      if (entrada.current) entrada.current.value = ''
    }
  }

  async function tirar() {
    if (!(await confirmar(`Tirar a foto de ${nome}?`, { botao: 'Tirar foto' }))) return
    setAEnviar(true)
    const r = await definirFoto(perfilId, null)
    setAEnviar(false)
    if ('error' in r) await avisar(r.error)
    else router.refresh()
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={() => entrada.current?.click()}
        disabled={aEnviar}
        aria-label={foto ? 'Mudar a foto' : 'Pôr uma foto'}
        className="group relative rounded-full disabled:opacity-60"
      >
        <Avatar nome={nome} foto={foto} tamanho={96} />
        <span className="absolute right-0 bottom-0 grid h-8 w-8 place-items-center rounded-full border-2 border-white bg-zinc-900 text-white shadow-sm transition-transform group-active:scale-95">
          <Camera className="h-4 w-4" strokeWidth={2} />
        </span>
      </button>
      <input ref={entrada} type="file" accept="image/*" className="hidden" onChange={(e) => escolher(e.target.files?.[0])} />
      {aEnviar ? (
        <span className="text-xs text-muted">A enviar…</span>
      ) : (
        foto && (
          <button type="button" onClick={tirar} className="text-xs text-muted hover:text-foreground">
            Tirar foto
          </button>
        )
      )}
    </div>
  )
}
