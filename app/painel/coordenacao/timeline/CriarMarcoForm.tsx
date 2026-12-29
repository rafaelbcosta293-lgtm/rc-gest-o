'use client'

import SubmitButton from '@/components/SubmitButton'
import { useAvisoSairSemGuardar } from '@/hooks/useAvisoSairSemGuardar'
import type { TipoMarcoEmpresa, Estudio } from '@/lib/supabase/database.types'

const TIPOS_MARCO: TipoMarcoEmpresa[] = ['Campanha', 'Preço', 'Equipa', 'Meta', 'Outro']

export default function CriarMarcoForm({
  hoje,
  estudios,
  action,
}: {
  hoje: string
  estudios: Pick<Estudio, 'id' | 'nome'>[]
  action: (formData: FormData) => void
}) {
  const { marcarSujo } = useAvisoSairSemGuardar()

  return (
    <form
      action={action}
      onChange={marcarSujo}
      className="mt-3 flex flex-col gap-3"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input
          name="titulo"
          required
          aria-label="Título"
          placeholder="ex.: Campanha Instagram outubro"
          className="campo"
        />
        <input
          type="date"
          name="data"
          required
          defaultValue={hoje}
          aria-label="Data"
          className="campo"
        />
        <select
          name="tipo"
          defaultValue="Outro"
          aria-label="Tipo"
          className="campo"
        >
          {TIPOS_MARCO.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          name="estudio_id"
          defaultValue=""
          aria-label="Estúdio"
          className="campo"
        >
          <option value="">Ambos os estúdios</option>
          {estudios.map((e) => (
            <option key={e.id} value={e.id}>
              {e.nome}
            </option>
          ))}
        </select>
      </div>
      <textarea
        name="descricao"
        rows={2}
        placeholder="Notas (opcional)"
        aria-label="Notas"
        className="campo"
      />
      <SubmitButton pendingText="A guardar…" className="botao botao-primario self-start">
        Adicionar
      </SubmitButton>
    </form>
  )
}
