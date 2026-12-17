'use client'

import { useCallback, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'

// O texto da pesquisa de uma lista, guardado neste separador do browser
// (sessionStorage) por página: ao abrir uma ficha e voltar, a lista
// continua filtrada pela mesma pessoa, em vez de recomeçar vazia.
const ouvintes = new Set<() => void>()

function ler(chave: string): string {
  try {
    return window.sessionStorage.getItem(chave) ?? ''
  } catch {
    return ''
  }
}

export function usePesquisaGuardada(nome = 'pesquisa'): [string, (valor: string) => void] {
  const chave = `rc-pesquisa:${usePathname()}:${nome}`
  const valor = useSyncExternalStore(
    (avisar) => {
      ouvintes.add(avisar)
      return () => {
        ouvintes.delete(avisar)
      }
    },
    () => ler(chave),
    () => ''
  )
  const definir = useCallback(
    (novo: string) => {
      try {
        if (novo) window.sessionStorage.setItem(chave, novo)
        else window.sessionStorage.removeItem(chave)
      } catch {
        // Sem armazenamento: a pesquisa funciona, só não fica guardada.
      }
      ouvintes.forEach((f) => f())
    },
    [chave]
  )
  return [valor, definir]
}
