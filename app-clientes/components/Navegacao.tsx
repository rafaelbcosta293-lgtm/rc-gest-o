'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { CalendarDays, ClipboardList, House, UserRound } from 'lucide-react'

// Cada separador fica aceso também nas páginas que se abrem a partir dele.
const ITENS = [
  { href: '/', rotulo: 'Hoje', Icone: House, tambem: [] as string[] },
  { href: '/marcacoes', rotulo: 'Marcações', Icone: CalendarDays, tambem: ['/aulas', '/treinos'] },
  { href: '/plano', rotulo: 'Plano', Icone: ClipboardList, tambem: [], soComPlano: true },
  { href: '/eu', rotulo: 'Eu', Icone: UserRound, tambem: ['/progresso', '/conta', '/videos'] },
]

// Barra de navegação fixa ao fundo, ao alcance do polegar. "Plano" só
// aparece a quem tem um plano de treino na app.
export default function Navegacao({ comPlano = false }: { comPlano?: boolean }) {
  const caminho = usePathname()
  const itens = ITENS.filter((i) => !i.soComPlano || comPlano)
  return (
    <nav aria-label="Navegação principal" className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
      <ul className={`mx-auto grid max-w-lg px-2 ${itens.length === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
        {itens.map(({ href, rotulo, Icone, tambem }) => {
          const ativo = href === '/' ? caminho === '/' : [href, ...tambem].some((h) => caminho === h || caminho.startsWith(`${h}/`))
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={ativo ? 'page' : undefined}
                className={`flex flex-col items-center gap-1 pt-2 pb-2 text-[0.75rem] font-semibold transition-colors ${ativo ? 'text-foreground' : 'text-zinc-500'}`}
              >
                <span className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${ativo ? 'bg-zinc-900 text-brand' : ''}`}>
                  <Icone className="h-[1.35rem] w-[1.35rem]" strokeWidth={ativo ? 2.2 : 1.9} />
                </span>
                {rotulo}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
