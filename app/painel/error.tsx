'use client'

import { RotateCw, WifiOff } from 'lucide-react'
import Link from '@/components/LinkRapido'

// Quando uma página da gestão não consegue carregar (falha de ligação à
// base de dados, por exemplo): uma mensagem em português e o botão para
// tentar outra vez, em vez do ecrã de erro do Next em inglês. O menu
// continua lá em cima (este ecrã fica dentro do layout).
export default function ErroPainel({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center px-6 py-20 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-foreground/5 text-muted">
        <WifiOff className="h-7 w-7" strokeWidth={1.8} />
      </span>
      <h1 className="mt-4 text-xl font-bold tracking-tight">Não foi possível carregar</h1>
      <p className="mt-1.5 text-sm leading-snug text-muted">Verifique a ligação à internet e tente outra vez. Se continuar, fale com a gestão.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-black hover:bg-brand-strong"
        >
          <RotateCw className="h-4 w-4" /> Tentar outra vez
        </button>
        <Link href="/painel" className="inline-flex items-center rounded-full border border-border px-5 py-2.5 text-sm font-semibold hover:bg-foreground/5">
          Início
        </Link>
      </div>
    </div>
  )
}
