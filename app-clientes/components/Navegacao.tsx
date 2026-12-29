'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { CalendarDays, ClipboardList, House, Sparkles, UserRound } from 'lucide-react'
import Pastilha from './Pastilha'

// Cada separador fica aceso também nas páginas que se abrem a partir dele.
const ITENS = [
  { href: '/', rotulo: 'Hoje', Icone: House, tambem: [] as string[] },
  { href: '/marcacoes', rotulo: 'Marcações', Icone: CalendarDays, tambem: ['/aulas', '/treinos'] },
  { href: '/plano', rotulo: 'Planos', Icone: ClipboardList, tambem: ['/videos'], soComPlano: true },
  { href: '/descobrir', rotulo: 'Descobrir', Icone: Sparkles, tambem: ['/servicos'] },
  { href: '/eu', rotulo: 'Eu', Icone: UserRound, tambem: ['/progresso', '/conta'] },
]
// Separador a que pertence uma página (para a transição de página saber se
// é uma troca de separador, que não desliza).
export function separadorDe(caminho: string) {
  return ITENS.find(({ href, tambem }) => (href === '/' ? caminho === '/' : [href, ...tambem].some((h) => caminho === h || caminho.startsWith(`${h}/`))))?.href ?? caminho
}
export const RAIZES = ITENS.map((i) => i.href)
const COLUNAS: Record<number, string> = { 4: 'grid-cols-4', 5: 'grid-cols-5' }

// Barra de separadores flutuante, em vidro (Liquid Glass, 28 dez 2026):
// uma cápsula sobre o conteúdo, com uma "lente" por baixo do separador
// ativo que desliza até ao que se toca, e o ícone dá um pequeno salto.
// O ícone ativo fica dourado; os nomes ficam em cor de texto, para se
// lerem (4,5:1) mesmo com conteúdo escuro a passar por baixo do vidro. O
// conteúdo troca logo, sem deslizar (como no iOS). "Planos" só aparece a
// quem tem plano de treino ou aulas em vídeo na app.
export default function Navegacao({ comPlano = false }: { comPlano?: boolean }) {
  const caminho = usePathname()
  const itens = ITENS.filter((i) => !i.soComPlano || comPlano)

  // O salto do ícone só acontece num toque (não ao abrir a app).
  function saltar(e: React.MouseEvent<HTMLAnchorElement>, ativo: boolean) {
    if (ativo || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    e.currentTarget.querySelector('svg')?.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(.86)', offset: 0.3 }, { transform: 'scale(1.08)', offset: 0.65 }, { transform: 'scale(1)' }],
      { duration: 420, easing: 'ease-out' },
    )
  }

  return (
    <nav aria-label="Navegação principal" className="barra-flutuante vidro-flutuante fixed inset-x-4 z-30 mx-auto max-w-[30rem]">
      <ul
        className={`com-pastilha grid h-full p-1 ${COLUNAS[itens.length] ?? 'grid-cols-4'}`}
        style={{ '--pastilha-margem': '4px', '--pastilha-raio': '9999px', '--pastilha-cor': 'var(--lente)', '--pastilha-sombra': 'none', '--pastilha-ms': '380ms' } as React.CSSProperties}
      >
        <Pastilha como="li" />
        {itens.map(({ href, rotulo, Icone, tambem }) => {
          const ativo = href === '/' ? caminho === '/' : [href, ...tambem].some((h) => caminho === h || caminho.startsWith(`${h}/`))
          return (
            <li key={href} className="min-w-0">
              <Link
                href={href}
                data-pastilha-item
                data-ativo={ativo}
                aria-current={ativo ? 'page' : undefined}
                onClick={(e) => saltar(e, ativo)}
                className={`flex h-full flex-col items-center justify-center gap-0.5 rounded-full text-[0.75rem] transition-[color,opacity] duration-200 active:opacity-60 active:duration-0 ${ativo ? 'font-semibold text-foreground' : 'font-medium text-label'}`}
              >
                <Icone className={`h-[26px] w-[26px] ${ativo ? 'text-brand-ink' : ''}`} strokeWidth={ativo ? 2.1 : 1.7} />
                <span className="max-w-full truncate px-0.5">{rotulo}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
