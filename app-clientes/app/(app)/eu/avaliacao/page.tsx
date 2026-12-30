import { Suspense } from 'react'
import Progresso from '@/components/Progresso'
import { TituloPagina, Voltar } from '@/components/ui'

export const metadata = { title: 'Avaliação física' }

// A avaliação física num botão à parte, a partir da página Eu (30 dez 2026).
export default function AvaliacaoPage() {
  return (
    <div className="rc-cascata">
      <Voltar href="/eu">Eu</Voltar>
      <TituloPagina titulo="Avaliação física" />
      <Suspense fallback={<div aria-busy="true" aria-label="A carregar" className="esqueleto mt-6 h-64 rounded-[18px]" />}>
        <Progresso parte="avaliacao" />
      </Suspense>
    </div>
  )
}
