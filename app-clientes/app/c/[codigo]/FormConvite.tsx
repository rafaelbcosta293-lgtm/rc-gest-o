'use client'

import { useActionState } from 'react'
import { CircleAlert, CircleCheck, LoaderCircle } from 'lucide-react'
import { Campo, enviarSemLimpar } from '@/components/Formulario'
import { registarConvite } from './actions'

export default function FormConvite({ codigo, servicos }: { codigo: string; servicos: string[] }) {
  const [estado, executar, pendente] = useActionState(registarConvite, undefined)
  if (estado?.ok) {
    return (
      <div className="mt-8 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 p-5 ring-1 ring-emerald-200 dark:ring-emerald-500/30">
        <p className="flex items-center gap-2 text-lg font-semibold text-emerald-900 dark:text-emerald-300">
          <CircleCheck className="h-5 w-5" /> Obrigado!
        </p>
        <p className="mt-1 text-[0.95rem] leading-snug text-emerald-900/80 dark:text-emerald-200/80">O estúdio vai entrar em contacto consigo em breve.</p>
      </div>
    )
  }
  return (
    <form onSubmit={enviarSemLimpar(executar)} className="mt-6 space-y-4">
      <input type="hidden" name="codigo" value={codigo} />
      <Campo rotulo="O seu nome" name="nome" autoComplete="name" required minLength={2} maxLength={80} />
      <Campo rotulo="Telemóvel" name="telefone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="9xx xxx xxx" />
      {servicos.length > 0 && (
        <label className="block">
          <span className="text-sm font-medium text-label">O que gostava de experimentar? (opcional)</span>
          <select
            name="interesse"
            defaultValue=""
            className="mt-1.5 h-[3.25rem] w-full rounded-xl border border-border bg-surface px-3 text-base outline-none focus:border-brand-strong focus:ring-2 focus:ring-brand/40"
          >
            <option value="">Ainda não sei</option>
            {servicos.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="flex items-start gap-3 rounded-xl bg-soft px-3.5 py-3 text-sm leading-snug">
        <input type="checkbox" name="consentimento" required className="mt-0.5 h-5 w-5 shrink-0 accent-ink" />
        <span>Aceito que o RC Private Fitness Studio me contacte por telefone ou SMS sobre este convite.</span>
      </label>
      {estado?.erro && (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 dark:bg-red-500/15 px-3.5 py-3 text-sm leading-snug text-red-800 dark:text-red-300">
          <CircleAlert className="mt-px h-[1.1rem] w-[1.1rem] shrink-0" />
          <span>{estado.erro}</span>
        </p>
      )}
      <button
        disabled={pendente}
        aria-busy={pendente}
        className="flex h-[3.25rem] w-full items-center justify-center gap-2 rounded-xl bg-ink text-base font-semibold text-on-ink transition active:scale-[.985] active:bg-ink-press disabled:opacity-70"
      >
        {pendente && <LoaderCircle className="h-4 w-4 animate-spin" />}
        {pendente ? 'Um momento…' : 'Pedir contacto'}
      </button>
    </form>
  )
}
