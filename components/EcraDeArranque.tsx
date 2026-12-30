'use client'

import { useEffect } from 'react'

// Ecrã de arranque (pedido do Rafael a 30 dez 2026): na primeira abertura
// da app, enquanto o servidor prepara o dia (agenda, clientes, números do
// menu), em vez de um ecrã parado aparece o símbolo a respirar, uma barra
// a correr e frases que vão mudando. Só aparece na primeira carga da
// página (atributo data-arranque, posto no <head>); nas navegações dentro
// da app continua o esqueleto de cada área. As animações são CSS
// (app/globals.css), para correrem antes de a app arrancar.
export default function EcraDeArranque() {
  // Quando a página a sério substitui este ecrã, o arranque acabou (a não
  // ser que o ecrã de uma área de dentro tenha tomado o lugar deste).
  useEffect(() => () => void setTimeout(acabarSeNaoHouverEcra, 0), [])
  return (
    <div className="so-no-arranque fixed inset-0 z-[150] flex flex-col items-center justify-center gap-6 bg-background px-6" role="status" aria-label="A preparar a app">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon-192.png" alt="" width={88} height={88} className="rc-arranque-logo h-[88px] w-[88px] rounded-[22px] shadow-card" />
      <div className="rc-arranque-barra h-1 w-40 rounded-full bg-foreground/10" aria-hidden />
      <p className="rc-arranque-frases text-center text-sm text-muted">
        <span>A preparar o seu dia…</span>
        <span>A buscar a agenda e os clientes…</span>
        <span>Quase pronto…</span>
      </p>
    </div>
  )
}

// No <body>: se a página chegou antes de a app arrancar (o ecrã de
// arranque nunca chegou a montar), tira já o atributo.
export function FimDoArranque() {
  useEffect(acabarSeNaoHouverEcra, [])
  return null
}

function acabarSeNaoHouverEcra() {
  if (!document.querySelector('.so-no-arranque')) document.documentElement.removeAttribute('data-arranque')
}
