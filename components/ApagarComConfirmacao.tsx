'use client'

import SubmitButton from './SubmitButton'
import { confirmarEnvio } from '@/components/confirmar'

// Form de apagar com confirmação — pede sempre antes, para um clique
// a mais não apagar nada sem querer. `action` é uma Server Action
// passada pela página (pode atravessar a fronteira servidor→cliente,
// ao contrário de uma função normal).
export default function ApagarComConfirmacao({
  action,
  confirmacao,
  campos,
  className,
  children,
  ariaLabel,
}: {
  action: (formData: FormData) => void
  confirmacao: string
  campos: Record<string, string>
  className: string
  children: React.ReactNode
  ariaLabel?: string
}) {
  return (
    <form
      action={action}
      onSubmit={(e) => confirmarEnvio(e, confirmacao, { perigo: true })}
    >
      {Object.entries(campos).map(([nome, valor]) => (
        <input key={nome} type="hidden" name={nome} value={valor} />
      ))}
      <SubmitButton pendingText="A apagar…" className={className} aria-label={ariaLabel}>
        {children}
      </SubmitButton>
    </form>
  )
}
