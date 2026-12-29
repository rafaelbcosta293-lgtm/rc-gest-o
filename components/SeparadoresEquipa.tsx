import type { ReactNode } from 'react'
import Link from '@/components/LinkRapido'
import { ArrowLeft } from 'lucide-react'
import { Barra, BarraOpcoes } from '@/components/Barra'

// Tudo o que é da equipa numa só "página": em vez de quatro entradas no
// menu (cada uma com título e subtítulo), uma página Equipa com uma
// linha de botões em cima para escolher o que ver. Cada separador
// continua a ser a sua rota (os links antigos não se perdem), mas o
// cabeçalho é sempre o mesmo (pedido do Rafael, 22 de dezembro de 2026).

export type SeparadorEquipa = 'equipa' | 'avaliacao' | 'horas' | 'ferias'

const SEPARADORES: { chave: SeparadorEquipa; href: string; rotulo: string }[] = [
  { chave: 'equipa', href: '/painel/admin/equipa', rotulo: 'Equipa' },
  { chave: 'avaliacao', href: '/painel/admin/instrutores', rotulo: 'Avaliação' },
  { chave: 'horas', href: '/painel/admin/horas', rotulo: 'Horas' },
  { chave: 'ferias', href: '/painel/admin/ferias', rotulo: 'Férias e fecho' },
]

export const ROTAS_EQUIPA = SEPARADORES.map((s) => s.href)

export default function SeparadoresEquipa({
  ativo,
  dados,
  children,
}: {
  ativo: SeparadorEquipa
  // Uma linha curta com números (ex.: "3 pessoas · 22 dias de férias").
  dados?: ReactNode
  // Filtros do separador (ano, mês, estúdio…), na mesma linha à direita.
  children?: ReactNode
}) {
  return (
    <header>
      <Link href="/painel/admin" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Resumo
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.022em] text-foreground sm:text-[28px]">Equipa</h1>
        <Barra rotulo="O que ver" className="w-fit max-w-full">
          <BarraOpcoes
            segmentado
            opcoes={SEPARADORES.map((s) => ({ href: s.href, rotulo: s.rotulo, ativo: s.chave === ativo }))}
          />
        </Barra>
        {children && <div className="flex flex-wrap items-center gap-2 lg:ml-auto">{children}</div>}
      </div>
      {dados && <p className="mt-2 text-sm text-muted">{dados}</p>}
    </header>
  )
}
