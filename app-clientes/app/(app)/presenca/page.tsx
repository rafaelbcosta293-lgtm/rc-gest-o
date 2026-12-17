import type { Metadata } from 'next'
import { contaAtual } from '@/lib/dados'
import { codigoDoQr } from '@/lib/presenca'
import PresencaPeloLink from './PresencaPeloLink'

export const metadata: Metadata = { title: 'Registar presença' }

// Aberta quando o QR do tablet é lido com a câmara normal do telemóvel
// (em vez do botão da app): regista logo a presença.
export default async function PresencaPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const [{ c }, conta] = await Promise.all([searchParams, contaAtual()])
  const codigo = codigoDoQr(c ?? '')
  return (
    <div className="pt-3">
      <h1 className="text-[1.7rem] leading-tight font-bold tracking-tight">Registar presença</h1>
      <PresencaPeloLink contaId={conta.id} codigo={codigo} />
    </div>
  )
}
