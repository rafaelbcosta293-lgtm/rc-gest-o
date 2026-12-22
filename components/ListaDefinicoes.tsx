import type { ReactNode } from 'react'
import Link from '@/components/LinkRapido'
import { ArrowLeft } from 'lucide-react'

// Peças comuns das páginas das Definições (Serviços / Produtos, Acessos
// e faturação, Lembretes SMS, Contas, Auditoria). É uma área técnica,
// para guardar e editar, não para análise: tudo em listas compactas,
// uma linha por definição, com o rótulo à esquerda e o campo à direita
// (pedido do Rafael, 22 de dezembro de 2026).

export const campoCompacto =
  'min-w-0 rounded-lg border border-border-subtle bg-surface px-2 py-0.5 text-[13px] outline-none focus:border-brand'
export const botaoCompacto =
  'rounded-full border border-border-strong px-2.5 py-0.5 text-xs font-semibold text-foreground hover:bg-brand/[.08]'

export function CabecalhoDefinicoes({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <>
      <Link href="/painel/admin" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Administração
      </Link>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold tracking-tight text-foreground">{titulo}</h1>
        {children}
      </div>
    </>
  )
}

export function ListaDefinicoes({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`mt-2 divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface ${className}`}>
      {children}
    </div>
  )
}

export function LinhaDefinicao({
  rotulo,
  detalhe,
  children,
}: {
  rotulo: ReactNode
  detalhe?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1">
      <p className="min-w-0 flex-1 basis-48 text-[13px] font-medium leading-5 text-foreground">
        {rotulo}
        {detalhe && <span className="ml-2 text-[11px] font-normal text-muted">{detalhe}</span>}
      </p>
      {children && <div className="flex flex-wrap items-center gap-2 max-sm:w-full">{children}</div>}
    </div>
  )
}
