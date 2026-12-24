import Link from 'next/link'
import Marca from '@/components/Marca'
import Navegacao from '@/components/Navegacao'
import { contaAtual, ultimoPlanoId } from '@/lib/dados'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [conta, planoId] = await Promise.all([contaAtual(), ultimoPlanoId()])
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <header className="vidro vidro-topo sticky top-0 z-30 pt-[env(safe-area-inset-top)]">
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/" aria-label="Início" className="transition-opacity active:opacity-60">
            <Marca largura={84} />
          </Link>
          <Link
            href="/eu"
            aria-label="A minha conta"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-zinc-900 text-sm font-bold text-brand transition-transform active:scale-95 dark:bg-soft"
          >
            {conta.nome.trim().charAt(0).toUpperCase() || 'C'}
          </Link>
        </div>
      </header>
      <main className="flex-1 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))]">{children}</main>
      <Navegacao comPlano={!!planoId || !!conta.aulas_virtuais} />
    </div>
  )
}
