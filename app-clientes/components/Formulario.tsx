'use client'

import { startTransition, useActionState, useState } from 'react'
import { CircleAlert, Eye, EyeOff, LoaderCircle } from 'lucide-react'
import type { EstadoFormulario } from '@/app/entrar/actions'

// Envia sem limpar os campos: com <form action> o React apaga o que se
// escreveu a cada envio, e um erro obrigava a escrever tudo de novo.
export function enviarSemLimpar(executar: (fd: FormData) => void) {
  return (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    startTransition(() => executar(fd))
  }
}

// Formulário de entrada/ativação com mensagem de erro e botão a "pensar".
export default function Formulario({
  acao,
  botao,
  children,
}: {
  acao: (estado: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>
  botao: string
  children: React.ReactNode
}) {
  const [estado, executar, pendente] = useActionState(acao, undefined)
  return (
    <form onSubmit={enviarSemLimpar(executar)} className="mt-6 space-y-3.5">
      {children}
      {estado?.erro && (
        <p role="alert" className="rc-abana flex items-start gap-2 rounded-2xl bg-erro-fundo px-3.5 py-3 text-sm leading-snug text-erro-texto">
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
        {pendente ? 'Um momento…' : botao}
      </button>
    </form>
  )
}

// Campos leves (.campo em app/globals.css): 48 px, sem moldura escura.
const CAIXA = 'campo'

export function Campo({ rotulo, ajuda, ...props }: { rotulo: string; ajuda?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="rotulo-campo">{rotulo}</span>
      <input {...props} className={`mt-1.5 ${CAIXA}`} />
      {ajuda && <span className="mt-1.5 block text-xs leading-snug text-muted">{ajuda}</span>}
    </label>
  )
}

// Campo de password com botão para a ver enquanto se escreve.
export function CampoPassword({ rotulo, ajuda, ...props }: { rotulo: string; ajuda?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const [visivel, setVisivel] = useState(false)
  return (
    <div>
      <label className="block">
        <span className="rotulo-campo">{rotulo}</span>
        <span className="relative mt-1.5 block">
          <input {...props} type={visivel ? 'text' : 'password'} className={`${CAIXA} pr-12`} />
          <button
            type="button"
            onClick={() => setVisivel((v) => !v)}
            aria-label={visivel ? 'Esconder a password' : 'Mostrar a password'}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-muted transition-opacity active:opacity-50"
          >
            {visivel ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </span>
      </label>
      {ajuda && <p className="mt-1.5 text-xs leading-snug text-muted">{ajuda}</p>}
    </div>
  )
}
