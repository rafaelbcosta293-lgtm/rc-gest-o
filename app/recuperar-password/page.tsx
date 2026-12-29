import Link from '@/components/LinkRapido'
import Image from 'next/image'
import { requestPasswordReset } from './actions'
import SubmitButton from '@/components/SubmitButton'
import { classeDoTema, logotipoDoTema, temaAtual } from '@/lib/tema'

export default async function RecuperarPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string }>
}) {
  const { success } = await searchParams
  const tema = await temaAtual()

  return (
    <div className={`${classeDoTema(tema)} tema-proprio flex min-h-dvh flex-1 items-center justify-center px-4`}>
      <div className="w-full max-w-sm rounded-3xl border border-border-subtle bg-surface p-6 shadow-card-hover sm:p-7">
        <Image src={logotipoDoTema(tema)} alt="RC Private Fitness Studio" width={638} height={257} className="mx-auto h-9 w-auto" />
        <h1 className="mt-6 text-[26px] leading-tight font-semibold tracking-[-0.022em] sm:text-[28px] text-foreground">
          Recuperar palavra-passe
        </h1>
        <p className="mt-1 text-sm text-muted">
          Indica o teu email e enviamos um link para repor a palavra-passe.
        </p>

        {success && (
          <p role="status" className="aviso aviso-info mt-4">
            {success}
          </p>
        )}

        <form className="mt-6 flex flex-col gap-4" action={requestPasswordReset}>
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

          <SubmitButton
            pendingText="A enviar…"
            className="botao botao-principal mt-2 w-full"
          >
            Enviar link
          </SubmitButton>
        </form>

        <p className="mt-6 text-sm text-muted">
          <Link
            href="/login"
            className="font-medium text-foreground underline decoration-border-strong underline-offset-2 hover:decoration-foreground"
          >
            Voltar ao login
          </Link>
        </p>
      </div>
    </div>
  )
}
