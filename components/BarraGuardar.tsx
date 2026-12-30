'use client'

import { useEffect, useState } from 'react'
import SubmitButton from '@/components/SubmitButton'

// Aparece só quando há linhas mudadas na lista (quantidade ou "avisar com"),
// com o botão para gravar tudo de uma vez. Os campos pertencem ao formulário
// `formId` (atributo form=), por isso a lista pode ter outros formulários
// dentro (editar, apagar) sem os misturar.
export default function BarraGuardar({ formId }: { formId: string }) {
  const [mudadas, setMudadas] = useState(0)

  useEffect(() => {
    const form = document.getElementById(formId) as HTMLFormElement | null
    if (!form) return
    const contar = () => {
      const linhas = new Set<string>()
      for (const el of Array.from(form.elements)) {
        if (el instanceof HTMLInputElement && el.value.trim() !== el.defaultValue) {
          linhas.add(el.name.slice(2))
          el.dataset.mudou = '1'
        } else if (el instanceof HTMLInputElement) {
          delete el.dataset.mudou
        }
      }
      setMudadas(linhas.size)
    }
    // Os campos estão fora do <form> (atributo form=): ouvir no documento.
    const aoMudar = (e: Event) => {
      const alvo = e.target as HTMLInputElement | null
      if (alvo?.form === form) contar()
    }
    document.addEventListener('input', aoMudar)
    form.addEventListener('reset', () => setTimeout(contar))
    return () => document.removeEventListener('input', aoMudar)
  }, [formId])

  if (mudadas === 0) return null
  return (
    <div className="sticky bottom-24 z-10 mt-3 flex items-center justify-end gap-2 md:bottom-4">
      <div className="flex items-center gap-2 rounded-full border border-border-subtle bg-surface/90 p-1.5 pl-4 shadow-pop backdrop-blur">
        <span className="text-sm text-muted tabular-nums">{mudadas === 1 ? '1 linha mudada' : `${mudadas} linhas mudadas`}</span>
        <button type="reset" form={formId} className="botao botao-fantasma botao-pequeno">
          Desfazer
        </button>
        <SubmitButton form={formId} className="botao botao-primario botao-pequeno" pendingText="A guardar…">
          Guardar
        </SubmitButton>
      </div>
    </div>
  )
}
