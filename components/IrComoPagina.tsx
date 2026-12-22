'use client'

import { useEffect } from 'react'

// Usado pelo painel lateral quando apanha um endereço que não é uma ficha
// (ex.: /clientes/retencao): carrega esse endereço como página normal.
export default function IrComoPagina({ href }: { href: string }) {
  useEffect(() => {
    window.location.replace(href)
  }, [href])
  return null
}
