import type { ReactNode } from 'react'
import Link from '@/components/LinkRapido'
import { ArrowLeft } from 'lucide-react'

// Cabeçalho curto das páginas (Administração, Coordenação, estúdio):
// "← Resumo", o título e, na mesma linha, os botões da página. Por baixo,
// só uma linha com números (sem frases a explicar a página). "voltar"
// muda a ligação de cima (ex.: o Resumo da Coordenação); null tira-a.
export default function CabecalhoPagina({
  titulo,
  separadores,
  dados,
  voltar = { href: '/painel/admin', rotulo: 'Resumo' },
  children,
}: {
  titulo: ReactNode
  // Botões das partes da página (ex.: Pagamentos · Vouchers), logo a
  // seguir ao título, como na Equipa.
  separadores?: ReactNode
  dados?: ReactNode
  voltar?: { href: string; rotulo: string } | null
  children?: ReactNode
}) {
  return (
    <header className="print:hidden">
      {voltar && (
        <Link href={voltar.href} className="mb-2 inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> {voltar.rotulo}
        </Link>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.022em] text-foreground sm:text-[28px]">{titulo}</h1>
        {separadores}
        {children && <div className="flex flex-wrap items-center gap-2 lg:ml-auto">{children}</div>}
      </div>
      {dados && <p className="mt-1 text-[13px] text-muted tabular-nums">{dados}</p>}
    </header>
  )
}
