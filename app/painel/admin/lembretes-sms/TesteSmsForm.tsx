import SubmitButton from '@/components/SubmitButton'
import { enviarSmsTeste } from './actions'

export default function TesteSmsForm({
  estudioSlug,
  textoInicial,
}: {
  estudioSlug: string
  textoInicial: string
}) {
  return (
    <form action={enviarSmsTeste} className="flex flex-col gap-2">
      <input type="hidden" name="estudio_slug" value={estudioSlug} />
      <input
        name="telefone"
        required
        placeholder="Número de teste (ex: 912345678)"
        className="campo"
      />
      <textarea
        name="texto"
        defaultValue={textoInicial}
        rows={3}
        className="campo"
      />
      <SubmitButton
        pendingText="A enviar…"
        className="botao botao-secundario botao-pequeno self-start"
      >
        Enviar SMS de Teste
      </SubmitButton>
    </form>
  )
}
