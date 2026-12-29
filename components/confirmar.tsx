'use client'

import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'

// Confirmações da app, ao estilo do iPhone, no lugar das caixas do
// browser (window.confirm), que no telemóvel traziam o endereço do site
// como título. As perguntas são as mesmas e continuam todas (pedido do
// Rafael, 17 de dezembro de 2026: servem para não haver ações por
// engano). No telemóvel sobe do fundo, com o botão da ação e "Cancelar"
// por baixo; no computador é uma caixa ao centro. O botão de uma ação
// que apaga ou para alguma coisa fica a vermelho.
//
//   if (!(await confirmar('Apagar este evento? Não é possível desfazer.'))) return

export type OpcoesConfirmar = {
  // O texto do botão da ação (por omissão, o verbo do início da pergunta).
  botao?: string
  // Ação que apaga ou para alguma coisa: botão a vermelho.
  perigo?: boolean
  // Só um botão (avisos).
  soOk?: boolean
}

const VERBOS = [
  'Apagar', 'Eliminar', 'Remover', 'Parar', 'Substituir', 'Desmarcar', 'Cancelar', 'Anular', 'Rejeitar', 'Desativar',
  'Emitir', 'Confirmar', 'Mover', 'Enviar', 'Submeter', 'Reabrir',
]
const PERIGOSOS = new Set(['Apagar', 'Eliminar', 'Remover', 'Parar', 'Substituir', 'Desmarcar', 'Cancelar', 'Anular', 'Rejeitar', 'Desativar'])

// O verbo da pergunta, no início ("Apagar a aula…?") ou depois de "Tens a
// certeza que queres" ("…queres apagar a meta…?").
function verboDe(titulo: string): string | undefined {
  const noInicio = VERBOS.find((v) => titulo.startsWith(`${v} `))
  if (noInicio) return noInicio
  const m = titulo.match(/queres (\p{L}+)/u)
  if (!m) return undefined
  return VERBOS.find((v) => v.toLowerCase() === m[1].toLowerCase())
}

// "Apagar este evento? Não é possível desfazer." → título e explicação.
function partir(mensagem: string): { titulo: string; texto: string } {
  const [antes, ...resto] = mensagem.split('\n\n')
  if (resto.length) return { titulo: antes.trim(), texto: resto.join('\n\n').trim() }
  const i = mensagem.indexOf('? ')
  if (i > 0) return { titulo: mensagem.slice(0, i + 1), texto: mensagem.slice(i + 2).trim() }
  return { titulo: mensagem, texto: '' }
}

function Confirmacao({
  mensagem,
  opcoes,
  aoResponder,
}: {
  mensagem: string
  opcoes: OpcoesConfirmar
  aoResponder: (ok: boolean) => void
}) {
  const [aSair, setASair] = useState(false)
  const cancelar = useRef<HTMLButtonElement>(null)
  const { titulo, texto } = partir(mensagem)
  const verbo = verboDe(titulo)
  const botao = opcoes.botao ?? verbo ?? 'Confirmar'
  const perigo = opcoes.perigo ?? (verbo ? PERIGOSOS.has(verbo) : false)

  function responder(ok: boolean) {
    if (aSair) return
    setASair(true)
    aoResponder(ok)
  }

  useEffect(() => {
    // O foco vai para "Cancelar": um Enter por engano não faz a ação.
    cancelar.current?.focus({ preventScroll: true })
    function tecla(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation()
        responder(false)
      }
    }
    document.addEventListener('keydown', tecla, true)
    return () => document.removeEventListener('keydown', tecla, true)
  })

  // Ação a dourado escuro (champanhe no escuro); se apaga, a rubi. Cancelar
  // na cor do texto (era o azul do iOS, fora da paleta).
  const corBotao = perigo ? 'text-erro' : 'text-accent'
  return (
    <div
      className={`fixed inset-0 z-[100] flex items-end justify-center p-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] transition-opacity duration-200 sm:items-center sm:p-4 ${aSair ? 'pointer-events-none opacity-0' : ''}`}
      role="alertdialog"
      aria-modal="true"
      aria-label={titulo}
    >
      <button type="button" aria-label="Cancelar" tabIndex={-1} onClick={() => responder(false)} className="animate-aparecer absolute inset-0 bg-black/40" />
      <div
        className={`relative w-full max-w-sm text-center text-foreground transition-transform duration-200 ${aSair ? 'translate-y-4 sm:translate-y-0 sm:scale-95' : ''} animate-subir sm:animate-[rc-alerta-entra_0.25s_cubic-bezier(0.32,0.72,0,1)]`}
      >
        <div className="vidro-espesso overflow-hidden rounded-2xl border shadow-2xl">
          <div className="px-5 pt-4 pb-3.5">
            <p className="text-[0.95rem] leading-snug font-semibold">{titulo}</p>
            {texto && <p className="mt-1 text-[0.82rem] leading-snug whitespace-pre-line text-muted">{texto}</p>}
          </div>
          <div className="flex flex-col border-t border-border-subtle sm:flex-row-reverse">
            <button
              type="button"
              onClick={() => responder(true)}
              className={`h-14 w-full text-[1.05rem] font-semibold active:bg-foreground/[.06] sm:h-12 sm:flex-1 sm:text-[0.95rem] ${corBotao}`}
            >
              {botao}
            </button>
            {!opcoes.soOk && <button
              ref={cancelar}
              type="button"
              onClick={() => responder(false)}
              className="hidden h-12 flex-1 border-r border-border-subtle text-[0.95rem] font-medium text-foreground active:bg-foreground/[.06] sm:block"
            >
              Cancelar
            </button>}
          </div>
        </div>
        {/* No telemóvel, "Cancelar" vai à parte, por baixo, como no iPhone. */}
        {!opcoes.soOk && <button
          type="button"
          onClick={() => responder(false)}
          className="vidro-espesso mt-2 h-14 w-full rounded-2xl border text-[1.05rem] font-semibold text-foreground shadow-2xl active:bg-foreground/[.06] sm:hidden"
        >
          Cancelar
        </button>}
      </div>
    </div>
  )
}

export function confirmar(mensagem: string, opcoes: OpcoesConfirmar = {}): Promise<boolean> {
  return new Promise((resolver) => {
    const caixa = document.createElement('div')
    // A folha fica no body, fora da classe do tema: no tema escuro (Gala
    // Nogueira) leva "dark" para ter as cores escuras; no claro, as do :root.
    if (document.querySelector('.contraste')) caixa.className = 'dark'
    document.body.appendChild(caixa)
    const raiz = createRoot(caixa)
    const anterior = document.activeElement as HTMLElement | null
    raiz.render(
      <Confirmacao
        mensagem={mensagem}
        opcoes={opcoes}
        aoResponder={(ok) => {
          resolver(ok)
          setTimeout(() => {
            raiz.unmount()
            caixa.remove()
            anterior?.focus?.({ preventScroll: true })
          }, 220)
        }}
      />
    )
  })
}

// Aviso com um só botão (no lugar de window.alert).
export function avisar(mensagem: string): Promise<boolean> {
  return confirmar(mensagem, { botao: 'OK', soOk: true })
}

// Para formulários: pergunta antes de enviar e, com "sim", envia como se
// nada fosse (o mesmo botão, a mesma ação).
//   <form action={…} onSubmit={(e) => confirmarEnvio(e, 'Eliminar este treino?')}>
export function confirmarEnvio(e: React.FormEvent<HTMLFormElement>, mensagem: string, opcoes?: OpcoesConfirmar) {
  const form = e.currentTarget
  if (form.dataset.confirmado === '1') {
    delete form.dataset.confirmado
    return
  }
  e.preventDefault()
  const botao = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | HTMLInputElement | null
  confirmar(mensagem, opcoes).then((ok) => {
    if (!ok || !form.isConnected) return
    form.dataset.confirmado = '1'
    form.requestSubmit(botao && botao.form === form ? botao : undefined)
  })
}

// Para um botão de enviar que pergunta no clique.
export function confirmarClique(e: React.MouseEvent<HTMLButtonElement>, mensagem: string, opcoes?: OpcoesConfirmar) {
  const botao = e.currentTarget
  if (botao.dataset.confirmado === '1') {
    delete botao.dataset.confirmado
    return
  }
  e.preventDefault()
  confirmar(mensagem, opcoes).then((ok) => {
    if (!ok || !botao.isConnected) return
    botao.dataset.confirmado = '1'
    botao.click()
  })
}
