import Link from 'next/link'
import { SearchX } from 'lucide-react'
import { classeDoTema, temaAtual } from '@/lib/tema'

// Página que não existe (link antigo, ficha apagada, endereço mal escrito).
export default async function NaoEncontrada() {
  const tema = await temaAtual()
  return (
    <div className={`${classeDoTema(tema)} tema-proprio flex min-h-dvh flex-1 flex-col`}>
    <div className="mx-auto flex min-h-[60vh] w-full max-w-md flex-1 flex-col items-center justify-center px-6 py-20 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-foreground/5 text-muted">
        <SearchX className="h-7 w-7" strokeWidth={1.8} />
      </span>
      <h1 className="mt-4 text-xl font-semibold tracking-[-0.02em] text-foreground">Esta página não existe</h1>
      <p className="mt-1.5 text-sm leading-snug text-muted">O link pode estar antigo ou o registo já ter sido apagado.</p>
      <Link href="/painel" className="botao botao-principal mt-6">
        Voltar ao início
      </Link>
    </div>
    </div>
  )
}
