'use client'

import SubmitButton from '@/components/SubmitButton'
import { useAvisoSairSemGuardar } from '@/hooks/useAvisoSairSemGuardar'
import { guardarTemplateLembrete } from './actions'

export default function TemplateForm({
  valorInicial,
  tipo = 'diario',
  placeholder,
}: {
  valorInicial: string
  tipo?: 'diario' | 'sabado'
  placeholder?: string
}) {
  const { marcarSujo } = useAvisoSairSemGuardar()

  return (
    <form action={guardarTemplateLembrete} onChange={marcarSujo} className="flex flex-col gap-2">
      <input type="hidden" name="tipo" value={tipo} />
      <textarea
        name="valor"
        placeholder={placeholder}
        defaultValue={valorInicial}
        rows={4}
        className="campo min-h-24 [field-sizing:content]"
      />
      <SubmitButton
        pendingText="…"
        className="botao botao-primario botao-pequeno self-start"
      >
        Guardar modelo
      </SubmitButton>
    </form>
  )
}
