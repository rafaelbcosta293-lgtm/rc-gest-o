'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

// Diz ao servidor se o aparelho está em modo claro ou escuro (cookie
// "rc_sistema"), para a gestão seguir o sistema como a app do cliente.
// Quem escolheu um tema no botão do sol/lua (cookie "rc_tema") fica com a
// escolha dele. Só refaz a página quando o modo do sistema muda.
const tem = (nome: string) => new RegExp(`(?:^|;\\s*)${nome}=`).test(document.cookie)
const valor = (nome: string) => document.cookie.match(new RegExp(`(?:^|;\\s*)${nome}=([^;]+)`))?.[1]

export default function TemaDoSistema() {
  const router = useRouter()
  useEffect(() => {
    const consulta = window.matchMedia('(prefers-color-scheme: dark)')
    function aplicar() {
      if (tem('rc_tema')) return
      const sistema = consulta.matches ? 'escuro' : 'claro'
      if ((valor('rc_sistema') ?? 'claro') === sistema) return
      document.cookie = `rc_sistema=${sistema}; path=/; max-age=31536000; samesite=lax`
      router.refresh()
    }
    aplicar()
    consulta.addEventListener('change', aplicar)
    return () => consulta.removeEventListener('change', aplicar)
  }, [router])
  return null
}
