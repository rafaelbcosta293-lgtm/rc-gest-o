'use client'

import { useFormStatus } from 'react-dom'

// Botão de enviar um formulário. Enquanto envia, a rodinha aparece por
// cima do rótulo, que fica escondido mas a ocupar o mesmo lugar: o botão
// não muda de largura (antes trocava o texto por "A guardar…" e saltava).
// O "pendingText" fica para quem usa um leitor de ecrã.
export default function SubmitButton({
  children,
  pendingText = 'A processar…',
  className,
  disabled = false,
  ...rest
}: {
  children: React.ReactNode
  pendingText?: string
  className: string
  disabled?: boolean
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type' | 'className' | 'disabled'>) {
  const { pending } = useFormStatus()

  return (
    <button
      type="submit"
      disabled={pending || disabled}
      aria-busy={pending}
      className={`${className} relative inline-flex items-center justify-center ${
        pending ? 'cursor-progress' : 'disabled:cursor-not-allowed disabled:opacity-60'
      }`}
      {...rest}
    >
      <span className={`inline-flex items-center justify-center [gap:inherit] ${pending ? 'invisible' : ''}`}>{children}</span>
      {pending && (
        <>
          <span className="absolute inset-0 flex items-center justify-center" aria-hidden="true">
            <svg className="rc-gira h-4 w-4" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
            </svg>
          </span>
          <span className="sr-only">{pendingText}</span>
        </>
      )}
    </button>
  )
}
