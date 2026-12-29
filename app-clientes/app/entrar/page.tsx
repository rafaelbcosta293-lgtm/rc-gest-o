import { CircleCheck } from 'lucide-react'
import Marca from '@/components/Marca'
import Formulario, { Campo, CampoPassword } from '@/components/Formulario'
import { entrar } from './actions'

export const metadata = { title: 'Entrar' }

export default async function EntrarPage({ searchParams }: { searchParams: Promise<{ ativada?: string; depois?: string }> }) {
  const { ativada, depois } = await searchParams
  return (
    <main className="rc-cascata mx-auto flex min-h-dvh max-w-sm flex-col px-6 pt-[max(3.5rem,12vh)] pb-8">
      <div className="halo-marca rc-surge flex justify-center">
        <Marca largura={168} />
      </div>
      <h1 className="mt-12 text-[1.7rem] leading-tight font-bold tracking-tight">Entrar</h1>
      {ativada && (
        <p className="mt-5 flex items-start gap-2 rounded-2xl bg-ok-fundo px-3.5 py-3 text-sm leading-snug font-medium text-ok-texto">
          <CircleCheck className="mt-px h-[1.1rem] w-[1.1rem] shrink-0" />
          <span>Conta ativada. Já pode entrar.</span>
        </p>
      )}
      <Formulario acao={entrar} botao="Entrar">
        {depois && <input type="hidden" name="depois" value={depois} />}
        <Campo rotulo="Nº de cliente" name="numero" autoComplete="username" autoCapitalize="characters" autoCorrect="off" spellCheck={false} placeholder="Ex.: L25022" required />
        <CampoPassword rotulo="Password" name="password" autoComplete="current-password" required />
      </Formulario>
      <p className="mt-6 text-center text-sm leading-snug text-muted">
        Sem acesso ou sem password? <span className="text-label">Peça um link por SMS à equipa.</span>
      </p>
    </main>
  )
}
