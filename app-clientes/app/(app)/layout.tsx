import Link from 'next/link'
import Marca from '@/components/Marca'
import Navegacao from '@/components/Navegacao'
import PuxarParaAtualizar from '@/components/PuxarParaAtualizar'
import TransicaoDePagina from '@/components/TransicaoDePagina'
import { contaAtual, ultimoPlanoId } from '@/lib/dados'
import AtualizarAoVoltar from '@/components/AtualizarAoVoltar'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [conta, planoId] = await Promise.all([contaAtual(), ultimoPlanoId()])
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <header className="vidro vidro-topo sticky top-0 z-30 pt-[env(safe-area-inset-top)]">
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/" aria-label="Início" className="flex min-h-11 items-center transition-opacity active:opacity-60">
            <Marca largura={92} />
          </Link>
          <Link
            href="/eu"
            aria-label="A minha conta"
            className="-mr-1 flex h-11 w-11 items-center justify-center rounded-full transition-transform active:scale-95"
          >
            <span className="avatar flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold">{conta.nome.trim().charAt(0).toUpperCase() || 'C'}</span>
          </Link>
        </div>
      </header>
      <main className="fim-com-barra flex-1 px-4">
        <AtualizarAoVoltar />
        <TransicaoDePagina>{children}</TransicaoDePagina>
      </main>
      <PuxarParaAtualizar />
      <Navegacao comPlano={!!planoId || !!conta.aulas_virtuais} />
    </div>
  )
}
