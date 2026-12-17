'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { LoaderCircle } from 'lucide-react'
import { MensagemResultado, enviarPresenca, type Resultado } from '@/components/RegistarPresenca'

export default function PresencaPeloLink({ contaId, codigo }: { contaId: string; codigo: string | null }) {
  const [resultado, setResultado] = useState<Resultado | null>(
    codigo ? null : { ok: false, texto: 'Este código não é do estúdio. Leia o código do tablet da receção.' }
  )
  const enviado = useRef(false)

  useEffect(() => {
    if (!codigo || enviado.current) return
    enviado.current = true
    void enviarPresenca(contaId, codigo).then(setResultado)
  }, [contaId, codigo])

  return (
    <div className="mt-5 rounded-3xl bg-surface p-5 shadow-sm ring-1 ring-border">
      {resultado ? (
        <MensagemResultado resultado={resultado} />
      ) : (
        <p aria-live="polite" className="flex items-center gap-2 text-[0.95rem] font-medium text-muted">
          <LoaderCircle className="h-5 w-5 animate-spin" /> A registar…
        </p>
      )}
      {resultado && (
        <Link href="/" className="mt-5 flex h-12 items-center justify-center rounded-xl bg-ink text-[0.95rem] font-semibold text-on-ink active:bg-ink-press">
          Voltar ao Hoje
        </Link>
      )}
    </div>
  )
}
