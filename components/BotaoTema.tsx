'use client'

import { Moon, Sun } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'

// Troca entre o tema claro e o escuro NESTE aparelho (a escolha fica num
// cookie do browser — ver lib/tema.ts). Escolher o mesmo que o sistema
// apaga a escolha: a gestão volta a seguir o modo claro/escuro do aparelho.
// Mostra o ícone do tema para onde se vai: a lua quando está claro, o sol quando está escuro.
export default function BotaoTema({ tema, className = '' }: { tema: 'claro' | 'escuro'; className?: string }) {
  const router = useRouter()
  const [aTrocar, iniciar] = useTransition()
  const proximo = tema === 'escuro' ? 'claro' : 'escuro'
  const rotulo = proximo === 'escuro' ? 'Mudar para o tema escuro' : 'Mudar para o tema claro'
  return (
    <button
      type="button"
      title={rotulo}
      aria-label={rotulo}
      disabled={aTrocar}
      onClick={() => {
        const sistema = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'escuro' : 'claro'
        document.cookie =
          proximo === sistema
            ? 'rc_tema=; path=/; max-age=0; samesite=lax'
            : `rc_tema=${proximo}; path=/; max-age=31536000; samesite=lax`
        document.cookie = `rc_sistema=${sistema}; path=/; max-age=31536000; samesite=lax`
        const trocar = () => iniciar(() => router.refresh())
        // Troca de tema num fundido curto (Liquid Glass, 28 dez 2026), em
        // vez de um salto de brilho: o browser guarda a imagem do ecrã,
        // espera que o tema novo chegue (no máximo 0,8 s) e funde as duas.
        const doc = document as Document & { startViewTransition?: (f: () => Promise<void>) => unknown }
        if (!doc.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          trocar()
          return
        }
        const escuroAgora = () => !!document.querySelector('.contraste')
        const querEscuro = proximo === 'escuro'
        doc.startViewTransition(
          () =>
            new Promise<void>((pronto) => {
              let feito = false
              const acabar = () => {
                if (feito) return
                feito = true
                observador.disconnect()
                clearTimeout(limite)
                pronto()
              }
              const observador = new MutationObserver(() => {
                if (escuroAgora() === querEscuro) acabar()
              })
              observador.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true })
              const limite = setTimeout(acabar, 800)
              trocar()
            })
        )
      }}
      className={className}
    >
      {proximo === 'escuro' ? <Moon className="h-[18px] w-[18px]" strokeWidth={2.25} /> : <Sun className="h-[18px] w-[18px]" strokeWidth={2.25} />}
    </button>
  )
}
