'use client'

import { usePathname } from 'next/navigation'
import Link from '@/components/LinkRapido'

// Páginas do estúdio que vivem juntas, com separadores em cima (pedido do
// Rafael, 23 dez 2026: menos entradas no menu, sem informação repetida).
// Cada página continua com o seu endereço e o seu acesso: só aparecem os
// separadores que a conta pode abrir (a mesma regra do menu e do proxy:
// a primeira parte do caminho é o módulo).
export const GRUPOS_ESTUDIO: Record<string, { caminho: string; rotulo: string }[]> = {
  'a-tratar': [
    { caminho: 'alertas', rotulo: 'Alertas' },
    { caminho: 'tarefas', rotulo: 'Tarefas' },
    { caminho: 'mensagens', rotulo: 'Mensagens' },
  ],
  aulas: [
    { caminho: 'aulas', rotulo: 'Resumo' },
    { caminho: 'acompanhado', rotulo: 'Treino Acompanhado' },
    { caminho: 'pilates', rotulo: 'Pilates' },
  ],
  resultados: [
    { caminho: 'objetivos', rotulo: 'Objetivos' },
    { caminho: 'relatorio', rotulo: 'Relatório' },
    { caminho: 'clientes/retencao', rotulo: 'Retenção' },
    { caminho: 'leads/comercial', rotulo: 'Comercial' },
  ],
}

// O grupo (e o separador) da página aberta.
export function grupoDoCaminho(resto: string): { grupo: string; ativo: string } | null {
  let melhor: { grupo: string; ativo: string } | null = null
  for (const [grupo, itens] of Object.entries(GRUPOS_ESTUDIO)) {
    for (const i of itens) {
      if (resto === i.caminho || resto.startsWith(`${i.caminho}/`)) {
        // O caminho mais comprido ganha (clientes/retencao antes de clientes).
        if (!melhor || i.caminho.length > melhor.ativo.length) melhor = { grupo, ativo: i.caminho }
      }
    }
  }
  return melhor
}

export default function SeparadoresEstudio({ slug, acessiveis }: { slug: string; acessiveis: string[] }) {
  const pathname = usePathname()
  const base = `/painel/${slug}/`
  if (!pathname.startsWith(base)) return null
  const resto = pathname.slice(base.length)
  const g = grupoDoCaminho(resto)
  if (!g) return null
  // Páginas de detalhe (ex.: uma ficha dentro de Retenção) não levam
  // separadores: só a própria página do grupo.
  if (resto !== g.ativo) return null
  const itens = GRUPOS_ESTUDIO[g.grupo].filter((i) => acessiveis.includes(i.caminho.split('/')[0]))
  if (itens.length < 2) return null

  return (
    <nav aria-label="Separadores" className="mx-auto flex w-fit max-w-full flex-wrap justify-center gap-1 rounded-full bg-[var(--seg-calha)] p-1 shadow-[var(--seg-calha-sombra)] px-1 print:hidden">
      {itens.map((i) => {
        const ativo = i.caminho === g.ativo
        return (
          <Link
            key={i.caminho}
            href={`${base}${i.caminho}`}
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
  )
}
