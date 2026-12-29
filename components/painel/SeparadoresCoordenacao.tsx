'use client'

import { usePathname } from 'next/navigation'
import Link from '@/components/LinkRapido'

// Páginas da Coordenação que vivem juntas, com separadores em cima
// (pontos 7 a 9 da reorganização, 23 dez 2026). Cada página guarda o seu
// endereço; o menu mostra só a primeira de cada grupo.
export const GRUPOS_COORDENACAO: { rotulo: string; href: string }[][] = [
  [
    { rotulo: 'Tarefas', href: '/painel/coordenacao/tarefas' },
    { rotulo: 'Pendências', href: '/painel/coordenacao/pendencias' },
  ],
  [
    { rotulo: 'Leads do dia', href: '/painel/coordenacao/leads-do-dia' },
    { rotulo: 'Sessões experimentais', href: '/painel/coordenacao/sessoes-experimentais' },
  ],
  [
    { rotulo: 'Horários', href: '/painel/coordenacao/horarios' },
    { rotulo: 'Horas da equipa', href: '/painel/coordenacao/horas-equipa' },
  ],
]

export default function SeparadoresCoordenacao() {
  const pathname = usePathname()
  const grupo = GRUPOS_COORDENACAO.find((g) => g.some((i) => i.href === pathname))
  if (!grupo) return null
  return (
    <div className="px-4 pt-4 print:hidden">
      <nav aria-label="Separadores" className="mx-auto flex w-fit max-w-full flex-wrap justify-center gap-1 rounded-full bg-[var(--seg-calha)] p-1 shadow-[var(--seg-calha-sombra)]">
        {grupo.map((i) => {
          const ativo = i.href === pathname
          return (
            <Link
              key={i.href}
              href={i.href}
              aria-current={ativo ? 'page' : undefined}
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                ativo ? '[background:var(--seg-ativo)] text-[color:var(--seg-ativo-texto)] shadow-[var(--seg-ativo-sombra)]' : 'text-muted hover:text-foreground'
              }`}
            >
              {i.rotulo}
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
