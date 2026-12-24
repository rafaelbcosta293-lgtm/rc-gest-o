import SubmitButton from '@/components/SubmitButton'
import { abrirAvisoHorario } from '@/app/painel/avisosHorarioActions'

// "Ver e confirmar" abre o horário dessa semana, onde se confirma ou se
// indica um erro. Não há "OK": a faixa só sai depois de confirmar.
export default function BotoesAvisoHorario({ estudioId, slug, semana }: { estudioId: number; slug: string; semana: string }) {
  return (
    <form action={abrirAvisoHorario} className="shrink-0">
      <input type="hidden" name="estudio_id" value={estudioId} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="semana" value={semana} />
      <SubmitButton pendingText="…" className="rounded-full bg-black px-3 py-1 text-xs font-bold text-white hover:bg-black/80">
        Ver e confirmar
      </SubmitButton>
    </form>
  )
}
