'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'

// Quando a app fica aberta em segundo plano (telemóvel bloqueado, outra
// app à frente) e se volta a ela, a página continuava com os dados de
// quando foi aberta. Ao voltar, se passaram mais de 15 segundos, pede os
// dados de novo ao servidor. O que se está a escrever não se perde.
//
// Os números do menu (A tratar, Pagamentos, pendências…) são calculados no
// layout, que o Next não volta a calcular ao mudar de página. Por isso,
// com a app à vista, pede os dados de novo a cada 2 minutos — menos
// quando se está a escrever num campo, para não interromper.
const ESPERA_MS = 15_000
const INTERVALO_MS = 120_000

function aEscrever(): boolean {
  const el = document.activeElement
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || (el as HTMLElement).isContentEditable)
}

export default function AtualizarAoVoltar() {
  const router = useRouter()
  // O teclado do check-in (tablet) fica ligado o dia todo e não precisa:
  // não se atualiza sozinho, para poupar pedidos ao servidor.
  const noCheckin = usePathname().startsWith('/checkin')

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

    const relogio = noCheckin ? undefined : setInterval(() => {
      if (document.visibilityState === 'visible' && !aEscrever()) router.refresh()
    }, INTERVALO_MS)

    document.addEventListener('visibilitychange', aoMudar)
    window.addEventListener('pageshow', aoMostrar)
    return () => {
      clearInterval(relogio)
      document.removeEventListener('visibilitychange', aoMudar)
      window.removeEventListener('pageshow', aoMostrar)
    }
  }, [router, noCheckin])

  return null
}
