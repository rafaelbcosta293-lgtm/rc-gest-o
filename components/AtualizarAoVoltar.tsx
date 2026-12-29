'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

// Quando a app fica aberta em segundo plano (telemóvel bloqueado, outra
// app à frente) e se volta a ela, a página continuava com os dados de
// quando foi aberta. Ao voltar, se passaram mais de 15 segundos, pede os
// dados de novo ao servidor. O que se está a escrever não se perde.
const ESPERA_MS = 15_000

export default function AtualizarAoVoltar() {
  const router = useRouter()

  useEffect(() => {
    let escondidaDesde = document.visibilityState === 'hidden' ? Date.now() : 0

    function aoMudar() {
      if (document.visibilityState === 'hidden') {
        escondidaDesde = Date.now()
        return
      }
      if (escondidaDesde && Date.now() - escondidaDesde > ESPERA_MS) router.refresh()
      escondidaDesde = 0
    }
    // Safari no iPhone: ao voltar a uma app do ecrã principal, a página pode
    // vir da memória do browser sem passar pelo evento acima.
    function aoMostrar(e: PageTransitionEvent) {
      if (e.persisted) router.refresh()
    }

    document.addEventListener('visibilitychange', aoMudar)
    window.addEventListener('pageshow', aoMostrar)
    return () => {
      document.removeEventListener('visibilitychange', aoMudar)
      window.removeEventListener('pageshow', aoMostrar)
    }
  }, [router])

  return null
}
