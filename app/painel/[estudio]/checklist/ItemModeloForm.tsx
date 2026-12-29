'use client'

import SubmitButton from '@/components/SubmitButton'
import { confirmarEnvio } from '@/components/confirmar'

// O mesmo <form> tem dois botões (Guardar e Remover, via formAction) —
// só o de remover precisa de confirmação, por isso o onSubmit olha para
// qual dos dois foi mesmo clicado (submitter) antes de perguntar.
export default function ItemModeloForm({
  estudioSlug,
  item,
  atualizar,
  remover,
}: {
  estudioSlug: string
  item: { id: string; secao: string; item: string }
  atualizar: (formData: FormData) => void
  remover: (formData: FormData) => void
}) {
  return (
    <form
      action={atualizar}
      onSubmit={(e) => {
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
        if (submitter?.dataset.remover !== undefined) {
          confirmarEnvio(e, 'Tens a certeza que queres remover este item da checklist?', { botao: 'Remover', perigo: true })
        }
      }}
      className="flex flex-wrap items-center gap-1.5"
    >
      <input type="hidden" name="estudio_slug" value={estudioSlug} />
      <input type="hidden" name="id" value={item.id} />
      <input
        name="secao"
        defaultValue={item.secao}
        placeholder="Secção"
        className="campo campo-denso w-28"
      />
      <input
        name="item"
        defaultValue={item.item}
        className="campo campo-denso min-w-[160px] flex-1"
      />
      <SubmitButton pendingText="…" className="botao botao-secundario botao-pequeno">
        Guardar
      </SubmitButton>
      <SubmitButton
        formAction={remover}
        data-remover=""
        pendingText="…"
        aria-label="Remover item"
        className="botao-icone botao-icone-perigo text-lg"
      >
        ×
      </SubmitButton>
    </form>
  )
}
