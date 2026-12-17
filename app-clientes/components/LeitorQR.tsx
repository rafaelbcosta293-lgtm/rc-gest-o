'use client'

import { useEffect, useRef, useState } from 'react'
import { CameraOff } from 'lucide-react'

type Detetor = { detect: (fonte: HTMLVideoElement) => Promise<{ rawValue: string }[]> }
type ComDetetor = typeof globalThis & { BarcodeDetector?: new (o: { formats: string[] }) => Detetor }

// Câmara traseira a ler códigos QR. Usa o leitor do próprio telemóvel
// quando existe (Android) e, no iPhone, a biblioteca jsQR (carregada só
// quando a câmara abre). Desliga a câmara ao fechar.
export default function LeitorQR({ aoLer }: { aoLer: (texto: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const ultimo = useRef(aoLer)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    ultimo.current = aoLer
  }, [aoLer])

  useEffect(() => {
    let vivo = true
    let fluxo: MediaStream | null = null
    let temporizador: ReturnType<typeof setTimeout> | null = null

    const parar = () => {
      vivo = false
      if (temporizador) clearTimeout(temporizador)
      fluxo?.getTracks().forEach((t) => t.stop())
    }

    const comecar = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setErro('Este telemóvel não deixa usar a câmara aqui. Use o seu nº de cliente no tablet.')
        return
      }
      try {
        fluxo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      } catch (e) {
        const nome = e instanceof DOMException ? e.name : ''
        setErro(
          nome === 'NotAllowedError'
            ? 'Sem acesso à câmara. Autorize a câmara para esta app nas definições do telemóvel.'
            : 'Não foi possível abrir a câmara. Use o seu nº de cliente no tablet.'
        )
        return
      }
      const v = video.current
      if (!vivo || !v) {
        parar()
        return
      }
      v.srcObject = fluxo
      await v.play().catch(() => {})

      const Nativo = (globalThis as ComDetetor).BarcodeDetector
      let detetor: Detetor | null = null
      if (Nativo) {
        try {
          detetor = new Nativo({ formats: ['qr_code'] })
        } catch {
          detetor = null
        }
      }
      const jsQR = detetor ? null : (await import('jsqr')).default
      const tela = document.createElement('canvas')
      const ctx = tela.getContext('2d', { willReadFrequently: true })

      const ler = async () => {
        if (!vivo) return
        let texto: string | null = null
        if (v.readyState >= 2 && v.videoWidth > 0) {
          if (detetor) {
            const r = await detetor.detect(v).catch(() => [])
            texto = r[0]?.rawValue ?? null
          } else if (jsQR && ctx) {
            // Imagem reduzida: chega para um QR a um palmo e poupa a bateria.
            const escala = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight))
            tela.width = Math.round(v.videoWidth * escala)
            tela.height = Math.round(v.videoHeight * escala)
            ctx.drawImage(v, 0, 0, tela.width, tela.height)
            const img = ctx.getImageData(0, 0, tela.width, tela.height)
            texto = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })?.data ?? null
          }
        }
        if (!vivo) return
        if (texto) {
          ultimo.current(texto)
          return
        }
        temporizador = setTimeout(() => void ler(), 180)
      }
      void ler()
    }

    void comecar()
    return parar
  }, [])

  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-zinc-900">
      {erro ? (
        <div role="alert" className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-zinc-200">
          <CameraOff className="h-8 w-8 text-zinc-400" />
          <p className="text-[0.95rem] leading-snug">{erro}</p>
        </div>
      ) : (
        <>
          <video ref={video} playsInline muted className="h-full w-full object-cover" />
          {/* Moldura para apontar */}
          <div aria-hidden className="pointer-events-none absolute inset-[18%]">
            <span className="absolute top-0 left-0 h-8 w-8 rounded-tl-xl border-t-4 border-l-4 border-white/90" />
            <span className="absolute top-0 right-0 h-8 w-8 rounded-tr-xl border-t-4 border-r-4 border-white/90" />
            <span className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-xl border-b-4 border-l-4 border-white/90" />
            <span className="absolute right-0 bottom-0 h-8 w-8 rounded-br-xl border-r-4 border-b-4 border-white/90" />
          </div>
        </>
      )}
    </div>
  )
}
