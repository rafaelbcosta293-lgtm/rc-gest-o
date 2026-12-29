'use client'

import { useState, type ReactNode } from 'react'
import SubmitButton from '@/components/SubmitButton'

// Linha de uma lista editável: o formulário ocupa as colunas da grelha
// (display: contents) e o "Guardar" só aparece quando se mexe na linha —
// assim a lista fica limpa e vê-se logo o que está por gravar. Quem a
// usa dá-lhe uma `key` feita dos valores gravados: depois de guardar, a
// linha volta a montar e o botão esconde-se.
export default function LinhaForm({
  action,
  children,
}: {
  action: (formData: FormData) => void | Promise<void>
  children: ReactNode
}) {
  const [alterada, setAlterada] = useState(false)
  return (
    <form
      action={action}
      onChange={() => setAlterada(true)}
      className="contents"
    >
      {children}
      <SubmitButton
        pendingText="…"
        className={`botao botao-primario botao-pequeno ${
          alterada ? '' : 'invisible'
        }`}
      >
        Guardar
      </SubmitButton>
    </form>
  )
}
