import Link from 'next/link'
import Marca from '@/components/Marca'

export default function NaoEncontrada() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center px-6 text-center">
      <div className="halo-marca">
        <Marca largura={130} />
      </div>
      <h1 className="mt-8 text-xl font-bold tracking-tight">Página não encontrada</h1>
      <p className="mt-1.5 text-[0.95rem] text-muted">O endereço que abriu não existe.</p>
      <Link href="/" className="botao botao-principal mt-6 px-6">
        Voltar ao início
      </Link>
    </main>
  )
}
