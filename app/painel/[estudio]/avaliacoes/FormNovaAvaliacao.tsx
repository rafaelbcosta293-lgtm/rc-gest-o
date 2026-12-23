'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import AvaliacaoForm from './AvaliacaoForm'
import { criarAvaliacao, guardarAvaliacaoNaJanela } from './actions'

type Props = Omit<React.ComponentProps<typeof AvaliacaoForm>, 'action' | 'error'> & { error?: string }

const DEMORA_MS = 20000

// A página "Nova avaliação" (vinda da lista ou da Agenda). Guarda como a
// janela: chama a ação, mostra o erro se houver, e só depois muda de
// página. Se o pedido falhar ou demorar demasiado, diz isso em vez de
// ficar parada em "A guardar…".
export default function FormNovaAvaliacao({ error, ...props }: Props) {
  const router = useRouter()
  const [erro, setErro] = useState<string | undefined>(error)
  const [aGuardar, iniciar] = useTransition()

  function aoSubmeter(e: React.FormEvent<HTMLDivElement>) {
    const form = e.target
    if (!(form instanceof HTMLFormElement)) return
    e.preventDefault()
    e.stopPropagation()
    if (aGuardar) return
    const formData = new FormData(form)
    setErro(undefined)
    iniciar(async () => {
      try {
        const r = await Promise.race([
          guardarAvaliacaoNaJanela(formData),
          new Promise<'demora'>((resolver) => setTimeout(() => resolver('demora'), DEMORA_MS)),
        ])
        if (r === 'demora') {
          setErro('Está a demorar mais do que o normal. Veja no histórico do cliente se ficou guardada antes de tentar outra vez.')
          return
        }
        if (r.erro) {
          setErro(r.erro)
          return
        }
        router.replace(r.destino ?? `/painel/${props.estudioSlug}/avaliacoes/${props.clienteId}`)
      } catch {
        setErro('Não foi possível guardar. Verifique a ligação e tente outra vez.')
      }
    })
  }

  return (
    <div onSubmitCapture={aoSubmeter}>
      <fieldset disabled={aGuardar} className={`min-w-0 ${aGuardar ? 'opacity-60' : ''}`}>
        <AvaliacaoForm {...props} action={criarAvaliacao} error={erro} />
      </fieldset>
      {aGuardar && <p className="mt-2 text-xs text-muted">A guardar…</p>}
    </div>
  )
}
