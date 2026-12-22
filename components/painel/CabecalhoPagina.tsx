import type { ReactNode } from 'react'
import Link from '@/components/LinkRapido'
import { ArrowLeft } from 'lucide-react'

// Cabeçalho curto das páginas da Administração, igual ao da Equipa e da
// Análise: "← Resumo", o título e, na mesma linha, os botões da página.
// Por baixo, só uma linha com números (sem frases a explicar a página).
export default function CabecalhoPagina({
  titulo,
  separadores,
  dados,
  children,
}: {
  titulo: ReactNode
  // Botões das partes da página (ex.: Pagamentos · Vouchers), logo a
  // seguir ao título, como na Equipa.
  separadores?: ReactNode
  dados?: ReactNode
  children?: ReactNode
}) {
  return (
    <header className="print:hidden">
      <Link href="/painel/admin" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Resumo
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">{titulo}</h1>
        {separadores}
        {children && <div className="flex flex-wrap items-center gap-2 lg:ml-auto">{children}</div>}
      </div>
      {dados && <p className="mt-1 text-sm text-muted">{dados}</p>}
    </header>
  )
}
