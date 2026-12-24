import Link from 'next/link'
import { SearchX } from 'lucide-react'

// Página que não existe (link antigo, ficha apagada, endereço mal escrito).
export default function NaoEncontrada() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 py-20 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-foreground/5 text-muted">
        <SearchX className="h-7 w-7" strokeWidth={1.8} />
      </span>
      <h1 className="mt-4 text-xl font-bold tracking-tight">Esta página não existe</h1>
      <p className="mt-1.5 text-sm leading-snug text-muted">O link pode estar antigo ou o registo já ter sido apagado.</p>
      <Link href="/painel" className="mt-6 inline-flex items-center rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-black hover:bg-brand-strong">
        Voltar ao início
      </Link>
    </div>
  )
}
