'use client'

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { comLembradoPrimeiro, lembrarQuemFez, useQuemLembrado } from './quemLembrado'

// Um botão de ação que pergunta primeiro "quem fez": ao clicar abre a
// lista da equipa (com o último nome usado neste aparelho em cima) e é
// tocar no nome que envia. Numa conta pessoal envia logo, em nome dela.
export default function BotaoQuemFez({
  action,
  ocultos,
  pessoas,
  euId,
  campo = 'quem_fez',
  pergunta = 'Quem fez?',
  className,
  title,
  alinhar = 'esquerda',
  children,
}: {
  action: (formData: FormData) => void
  // Os campos escondidos do formulário (id, estúdio…).
  ocultos: Record<string, string>
  pessoas: { id: string; nome: string }[]
  euId: string | null
  campo?: string
  pergunta?: string
  className?: string
  title?: string
  alinhar?: 'esquerda' | 'direita'
  children: React.ReactNode
}) {
  const [aberto, setAberto] = useState(false)
  const caixa = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  const lembrado = useQuemLembrado()
  // O menu vive fora do formulário (no corpo da página): os nomes ligam-se
  // a ele pelo id.
  const idForm = `quem-fez-${useId().replace(/:/g, '')}`

  // A lista abre no corpo da página, por cima de tudo (antes abria dentro
  // do cartão e o cartão cortava-a: só se via o primeiro nome). Abre por
  // baixo do botão, ou por cima se não couber.
  useLayoutEffect(() => {
    if (!aberto) return
    function colocar() {
      const b = botao.current?.getBoundingClientRect()
      if (!b) return
      const largura = 208
      const altura = menu.current?.offsetHeight ?? 0
      const left = Math.max(8, Math.min(alinhar === 'direita' ? b.right - largura : b.left, window.innerWidth - largura - 8))
      const porBaixo = b.bottom + 6 + altura <= window.innerHeight - 8
      setPos({ top: porBaixo ? b.bottom + 6 : Math.max(8, b.top - 6 - altura), left })
    }
    colocar()
    const id = requestAnimationFrame(colocar)
    window.addEventListener('resize', colocar)
    window.addEventListener('scroll', colocar, true)
    return () => {
      cancelAnimationFrame(id)
      window.removeEventListener('resize', colocar)
      window.removeEventListener('scroll', colocar, true)
    }
  }, [aberto, alinhar])

  useEffect(() => {
    if (!aberto) return
    function fora(e: MouseEvent) {
      const alvo = e.target as Node
      if (!caixa.current?.contains(alvo) && !menu.current?.contains(alvo)) setAberto(false)
    }
    function tecla(e: KeyboardEvent) {
      if (e.key === 'Escape') setAberto(false)
    }
    document.addEventListener('mousedown', fora)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('mousedown', fora)
      document.removeEventListener('keydown', tecla)
    }
  }, [aberto])

  // Sem equipa carregada não se pergunta nada (o registo fica sem nome).
  const direto = !!euId || pessoas.length === 0

  return (
    <div ref={caixa} className="relative">
      <form id={idForm} action={action}>
        {Object.entries(ocultos).map(([nome, valor]) => (
          <input key={nome} type="hidden" name={nome} value={valor} />
        ))}
        {euId && <input type="hidden" name={campo} value={euId} />}
        {direto ? (
          <button type="submit" title={title} className={className}>
            {children}
          </button>
        ) : (
          <>
            <button ref={botao} type="button" onClick={() => setAberto((v) => !v)} title={title} aria-haspopup="menu" aria-expanded={aberto} className={className}>
              {children}
            </button>
            {aberto && createPortal(
              <div
                ref={menu}
                role="menu"
                style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999, visibility: pos ? 'visible' : 'hidden' }}
                className="fixed z-[90] max-h-[60vh] w-52 overflow-y-auto rounded-xl border border-black/15 bg-white p-1.5 text-left text-zinc-900 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.55)]"
              >
                <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{pergunta}</p>
                {comLembradoPrimeiro(pessoas, lembrado).map((p) => (
                  <button
                    key={p.id}
                    type="submit"
                    name={campo}
                    value={p.id}
                    role="menuitem"
                    onClick={() => lembrarQuemFez(p.id)}
                    form={idForm}
                    className={`block w-full rounded-lg px-2 py-1.5 text-left text-sm text-zinc-900 hover:bg-black/[.06] ${p.id === lembrado ? 'bg-brand/[.10] font-bold' : 'font-medium'}`}
                  >
                    {p.nome}
                  </button>
                ))}
              </div>,
              document.body
            )}
          </>
        )}
      </form>
    </div>
  )
}
