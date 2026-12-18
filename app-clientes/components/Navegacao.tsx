'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { CalendarDays, ClipboardList, House, Sparkles, UserRound } from 'lucide-react'

// Cada separador fica aceso também nas páginas que se abrem a partir dele.
const ITENS = [
  { href: '/', rotulo: 'Hoje', Icone: House, tambem: [] as string[] },
  { href: '/marcacoes', rotulo: 'Marcações', Icone: CalendarDays, tambem: ['/aulas', '/treinos'] },
  { href: '/plano', rotulo: 'Planos', Icone: ClipboardList, tambem: ['/videos'], soComPlano: true },
  { href: '/descobrir', rotulo: 'Descobrir', Icone: Sparkles, tambem: ['/servicos'] },
  { href: '/eu', rotulo: 'Eu', Icone: UserRound, tambem: ['/progresso', '/conta'] },
]
const COLUNAS: Record<number, string> = { 4: 'grid-cols-4', 5: 'grid-cols-5' }

// Barra de separadores ao fundo, como no iOS: vidro translúcido, o separador
// ativo na cor da marca (ícone e nome), sem "comprimido" por trás, e cada
// toque esbate logo o separador. "Planos" só aparece a quem tem plano de
// treino ou aulas em vídeo na app.
export default function Navegacao({ comPlano = false }: { comPlano?: boolean }) {
  const caminho = usePathname()
  const itens = ITENS.filter((i) => !i.soComPlano || comPlano)
  return (
    <nav aria-label="Navegação principal" className="vidro-barra fixed inset-x-0 bottom-0 z-30 border-t-[0.5px] border-border pb-[env(safe-area-inset-bottom)]">
      <ul className={`mx-auto grid max-w-lg px-1 ${COLUNAS[itens.length] ?? 'grid-cols-4'}`}>
        {itens.map(({ href, rotulo, Icone, tambem }) => {
          const ativo = href === '/' ? caminho === '/' : [href, ...tambem].some((h) => caminho === h || caminho.startsWith(`${h}/`))
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={ativo ? 'page' : undefined}
                className={`flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-[0.75rem] font-medium transition-opacity duration-150 active:opacity-50 active:duration-0 ${ativo ? 'text-brand-ink' : 'text-muted'}`}
              >
                <Icone className="h-7 w-7" strokeWidth={ativo ? 2.1 : 1.7} />
                {rotulo}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
