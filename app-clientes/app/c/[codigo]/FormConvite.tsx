'use client'

import { useActionState } from 'react'
import { CircleAlert, CircleCheck, LoaderCircle } from 'lucide-react'
import { Campo, enviarSemLimpar } from '@/components/Formulario'
import { registarConvite } from './actions'

export default function FormConvite({ codigo, servicos }: { codigo: string; servicos: string[] }) {
  const [estado, executar, pendente] = useActionState(registarConvite, undefined)
  if (estado?.ok) {
    return (
      <div className="rc-materializa mt-8 rounded-[22px] bg-ok-fundo p-5">
        <p className="flex items-center gap-2 text-lg font-semibold text-ok-texto">
          <CircleCheck className="h-5 w-5" /> Obrigado!
        </p>
        <p className="mt-1 text-[0.95rem] leading-snug text-ok-texto/85">O estúdio vai entrar em contacto consigo em breve.</p>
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
          <span className="rotulo-campo">O que gostava de experimentar? (opcional)</span>
          <select
            name="interesse"
            defaultValue=""
            className="campo mt-1.5"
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
      <label className="cartao flex items-start gap-3 rounded-2xl px-3.5 py-3 text-sm leading-snug">
        <input type="checkbox" name="consentimento" required className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand-strong)]" />
        <span>Aceito que o RC Private Fitness Studio me contacte por telefone ou SMS sobre este convite.</span>
      </label>
      {estado?.erro && (
        <p role="alert" className="rc-abana flex items-start gap-2 rounded-2xl bg-erro-fundo px-3.5 py-3 text-sm leading-snug font-medium text-erro-texto">
          <CircleAlert className="mt-px h-[1.1rem] w-[1.1rem] shrink-0" />
          <span>{estado.erro}</span>
        </p>
      )}
      <button
        disabled={pendente}
        aria-busy={pendente}
        className="botao botao-principal w-full"
      >
        {pendente && <LoaderCircle className="h-4 w-4 animate-spin" />}
        {pendente ? 'Um momento…' : 'Pedir contacto'}
      </button>
    </form>
  )
}
