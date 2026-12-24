'use client'

import { useState } from 'react'
import { CalendarCheck, CircleAlert } from 'lucide-react'
import SubmitButton from '@/components/SubmitButton'
import { confirmarHorario, indicarErroHorario } from '@/app/painel/avisosHorarioActions'

// Caixa no topo dos Horários quando a coordenação lançou ou mudou a escala
// desta semana (pedido do Rafael, 24 dez 2026): o instrutor confirma que
// viu o seu horário ou diz o que está errado.
export type EstadoConfirmacao = {
  estudioId: number
  slug: string
  semana: string
  nomeEstudio: string
  confirmadoEm: string | null
  problema: string | null
}

const quando = (iso: string) =>
  new Intl.DateTimeFormat('pt-PT', { timeZone: 'Europe/Lisbon', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    .format(new Date(iso))
    .replace(',', ' às')

export default function ConfirmarHorario({ c, abrirErro = false }: { c: EstadoConfirmacao; abrirErro?: boolean }) {
  const [comErro, setComErro] = useState(abrirErro)
  const campos = (
    <>
      <input type="hidden" name="estudio_id" value={c.estudioId} />
      <input type="hidden" name="slug" value={c.slug} />
      <input type="hidden" name="semana" value={c.semana} />
    </>
  )

  if (c.confirmadoEm) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted">
        <CalendarCheck className="h-4 w-4 shrink-0 text-[#166534] dark:text-[#86efac]" />
        Confirmou o horário de {c.nomeEstudio} desta semana a {quando(c.confirmadoEm)}.
      </p>
    )
  }

  if (c.problema) {
    return (
      <div className="rounded-xl border border-red-600/40 bg-surface p-3 text-sm">
        <p className="flex items-start gap-2">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>
            Indicou um erro no horário de {c.nomeEstudio}: «{c.problema}». A coordenação foi avisada.
          </span>
        </p>
        <form action={confirmarHorario} className="mt-2">
          {campos}
          <SubmitButton pendingText="…" className="rounded-full border border-border-strong px-3 py-1.5 text-xs font-semibold hover:bg-foreground/[.06]">
            Já está certo: confirmar
          </SubmitButton>
        </form>
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-brand bg-brand/[.08] p-4">
      <p className="text-sm font-semibold text-foreground">Horário novo em {c.nomeEstudio} para esta semana</p>
      <p className="mt-0.5 text-sm text-muted">Veja o seu horário abaixo e confirme, ou diga o que está errado.</p>
      {!comErro ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <form action={confirmarHorario}>
            {campos}
            <SubmitButton pendingText="…" className="rounded-full bg-brand px-4 py-2 text-sm font-bold text-black hover:opacity-90">
              Confirmo que vi
            </SubmitButton>
          </form>
          <button
            type="button"
            onClick={() => setComErro(true)}
            className="rounded-full border border-border-strong bg-surface px-4 py-2 text-sm font-semibold hover:bg-foreground/[.06]"
          >
            Há um erro
          </button>
        </div>
      ) : (
        <form action={indicarErroHorario} className="mt-3 flex flex-col gap-2">
          {campos}
          <textarea
            name="problema"
            required
            maxLength={500}
            rows={2}
            autoFocus
            placeholder="Ex.: na quinta às 18:00 não posso, tenho consulta."
            className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
          />
          <div className="flex flex-wrap gap-2">
            <SubmitButton pendingText="A enviar…" className="rounded-full bg-foreground px-4 py-2 text-sm font-bold text-background hover:opacity-90">
              Enviar à coordenação
            </SubmitButton>
            <button type="button" onClick={() => setComErro(false)} className="rounded-full px-3 py-2 text-sm font-semibold text-muted hover:text-foreground">
              Cancelar
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
