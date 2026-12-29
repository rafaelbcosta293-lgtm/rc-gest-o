import Link from '@/components/LinkRapido'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { login } from './actions'
import SubmitButton from '@/components/SubmitButton'
import { classeDoTema, logotipoDoTema, temaAtual } from '@/lib/tema'
import PasswordInput from '@/components/PasswordInput'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; info?: string }>
}) {
  const supabase = await createClient()
  const { data } = await supabase.auth.getUser()
  if (data.user) {
    redirect('/')
  }

  const { error, info } = await searchParams
  const tema = await temaAtual()

  return (
    <div className={`${classeDoTema(tema)} tema-proprio flex min-h-dvh flex-1 items-center justify-center px-4`}>
      <div className="w-full max-w-sm rounded-3xl border border-border-subtle bg-surface p-6 shadow-card-hover sm:p-7">
        <Image src={logotipoDoTema(tema)} alt="RC Private Fitness Studio" width={638} height={257} className="mx-auto h-9 w-auto" />
        <h1 className="mt-6 text-[26px] leading-tight font-semibold tracking-[-0.022em] sm:text-[28px] text-foreground">
          Iniciar sessão
        </h1>
        <p className="mt-1 text-sm text-muted">
          Entra com o teu email e palavra-passe.
        </p>

        {info && (
          <p role="status" className="aviso aviso-info mt-4">
            {info}
          </p>
        )}

        {error && (
          <p role="alert" className="aviso aviso-erro mt-4">
            {error}
          </p>
        )}

        <form className="mt-6 flex flex-col gap-4" action={login}>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="email"
              className="text-sm font-medium text-foreground/80"
            >
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="campo"
            />
          </div>

          <PasswordInput
            id="password"
            name="password"
            label="Palavra-passe"
            autoComplete="current-password"
          />

          <SubmitButton
            pendingText="A entrar…"
            className="botao botao-principal mt-2 w-full"
          >
            Entrar
          </SubmitButton>
        </form>

        <p className="mt-5 text-sm text-muted">
          <Link
            href="/recuperar-password"
            className="font-medium text-foreground underline decoration-border-strong underline-offset-2 hover:decoration-foreground"
          >
            Esqueceste-te da palavra-passe?
          </Link>
        </p>
      </div>
    </div>
  )
}
