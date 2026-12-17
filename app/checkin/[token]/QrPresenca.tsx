'use client'

import { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import { horaDoServidor } from './actions'
import { codigoQr, janelaQr, urlPresenca } from '@/lib/data/codigoQr'

// QR para registar a presença com a app do cliente. Muda a cada 30
// segundos (uma fotografia do QR deixa de servir logo a seguir). O código
// é calculado aqui, a partir do token do tablet; o relógio vem do servidor
// (acertado de hora a hora).
export default function QrPresenca({ token, baseApp }: { token: string; baseApp: string }) {
  const [svg, setSvg] = useState<string | null>(null)
  const desvio = useRef(0)
  const janelaAtual = useRef<number | null>(null)

  useEffect(() => {
    let vivo = true
    const acertar = async () => {
      try {
        const antes = Date.now()
        const servidor = await horaDoServidor()
        desvio.current = servidor - (antes + Date.now()) / 2
        janelaAtual.current = null // redesenha com a hora certa
      } catch {
        // sem ligação: fica o relógio do tablet
      }
    }
    const desenhar = async () => {
      const janela = janelaQr(Date.now() + desvio.current)
      if (janela === janelaAtual.current) return
      janelaAtual.current = janela
      const codigo = await codigoQr(token, janela)
      const novo = await QRCode.toString(urlPresenca(baseApp, codigo), { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#18181b', light: '#ffffff' } })
      if (vivo) setSvg(novo)
    }
    void acertar().then(desenhar)
    const relogio = setInterval(() => void desenhar(), 1000)
    const acerto = setInterval(() => void acertar(), 3600_000)
    return () => {
      vivo = false
      clearInterval(relogio)
      clearInterval(acerto)
    }
  }, [token, baseApp])

  return (
    // Tablet em pé: cartão deitado por baixo do teclado. Tablet deitado: ao lado.
    <div className="grid w-full max-w-sm grid-cols-[9rem_1fr] items-center gap-x-5 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-zinc-200 lg:max-w-[17rem] lg:grid-cols-1 lg:px-6 lg:py-6 lg:text-center">
      <p className="col-start-2 row-start-1 self-end text-lg font-bold lg:col-start-1 lg:self-auto">Com a app RC</p>
      <div className="col-start-1 row-span-2 row-start-1 aspect-square w-full lg:row-span-1 lg:row-start-2 lg:mt-4" aria-label="Código QR para registar a presença com a app">
        {svg ? <div className="h-full w-full [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} /> : <div className="h-full w-full animate-pulse rounded-xl bg-zinc-100" />}
      </div>
      <p className="col-start-2 row-start-2 mt-1 self-start text-sm leading-snug text-zinc-600 lg:col-start-1 lg:row-start-3 lg:mt-4 lg:self-auto">
        Toque em <span className="font-semibold text-zinc-900">Registar presença</span> e aponte a câmara para aqui
      </p>
    </div>
  )
}
