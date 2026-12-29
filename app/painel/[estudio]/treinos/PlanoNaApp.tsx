'use client'

import { useState, useTransition } from 'react'
import { Smartphone } from 'lucide-react'
import { definirPlanoNaApp } from './[clienteId]/treino/actions'

// "Mostrar na app do cliente": liga ou desliga, e guarda-se sozinho. É o
// que põe o plano individual (ex.: de quem faz Treino Acompanhado) no
// telemóvel do cliente, para o seguir durante a sessão.
export default function PlanoNaApp({
  estudioSlug,
  clienteId,
  sessaoId,
  inicial,
  temContaNaApp,
}: {
  estudioSlug: string
  clienteId: string
  sessaoId: string
  inicial: boolean
  // O cliente já tem acesso à app (convite enviado e conta ativa)?
  temContaNaApp: boolean
}) {
  const [naApp, setNaApp] = useState(inicial)
  const [erro, setErro] = useState<string | null>(null)
  const [aPendente, iniciarTransicao] = useTransition()

  function mudar(valor: boolean) {
    if (valor === naApp || aPendente) return
    setErro(null)
    setNaApp(valor)
    iniciarTransicao(async () => {
      const r = await definirPlanoNaApp({ estudioSlug, clienteId, id: sessaoId, naApp: valor })
      if ('error' in r) {
        setNaApp(!valor)
        setErro(r.error)
      }
    })
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-border-subtle px-3 py-2 text-sm text-foreground">
      <span className="inline-flex items-center gap-1.5 font-medium">
        <Smartphone className="h-4 w-4 shrink-0" />
        Mostrar na app do cliente
      </span>
      <div className="segmentos grid w-36 grid-cols-2">
        <button type="button" aria-pressed={naApp} onClick={() => mudar(true)}>
          Sim
        </button>
        <button type="button" aria-pressed={!naApp} onClick={() => mudar(false)}>
          Não
        </button>
      </div>
      <span className="min-w-0 flex-1 text-xs text-muted">
        {erro ? (
          <span role="alert" className="text-erro">{erro}</span>
        ) : naApp ? (
          temContaNaApp ? (
            'O cliente vê os exercícios deste plano no telemóvel (aparece até um minuto depois de cada alteração).'
          ) : (
            'O cliente ainda não tem acesso à app: envie-lhe o convite na ficha, em “App do cliente”.'
          )
        ) : (
          'Só a equipa vê este plano.'
        )}
      </span>
    </div>
  )
}
