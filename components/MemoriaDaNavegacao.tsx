'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'

// Voltar a uma lista deixa-a onde estava, como no iPhone. Antes, ao ir de
// uma lista (Clientes, Pagamentos, Leads…) para uma ficha e voltar, a lista
// recomeçava no topo e era preciso andar tudo para baixo outra vez até
// encontrar a pessoa.
//
// Como funciona: guarda-se a posição de cada página enquanto se desliza
// (só neste separador do browser, em sessionStorage) e o caminho por onde
// se andou. Quando se chega a uma página que é a anterior do caminho
// (seta "Clientes", o botão de voltar do browser ou o gesto de voltar do
// iPhone), a posição guardada volta. Ir para uma página nova começa no
// topo, como sempre.
const CHAVE_POSICOES = 'rc-posicoes'
const CHAVE_CAMINHO = 'rc-caminho'

function ler<T>(chave: string, omissao: T): T {
  try {
    const bruto = window.sessionStorage.getItem(chave)
    return bruto ? (JSON.parse(bruto) as T) : omissao
  } catch {
    return omissao
  }
}

function gravar(chave: string, valor: unknown) {
  try {
    window.sessionStorage.setItem(chave, JSON.stringify(valor))
  } catch {
    // Sem armazenamento (modo privado): a lista recomeça no topo, como antes.
  }
}

export default function MemoriaDaNavegacao() {
  const caminho = usePathname()
  const atual = useRef<string | null>(null)
  // Logo a seguir a mudar de página, o Next leva a página nova ao topo:
  // esse salto não é para guardar.
  const pausaAte = useRef(0)

  useEffect(() => {
    let pedido = 0
    const guardar = () => {
      if (!atual.current || Date.now() < pausaAte.current) return
      // Já se mudou de página mas este componente ainda não deu por isso:
      // o salto ao topo da página nova não é a posição da anterior.
      if (atual.current !== window.location.pathname) return
      const posicoes = ler<Record<string, number>>(CHAVE_POSICOES, {})
      posicoes[atual.current] = Math.round(window.scrollY)
      gravar(CHAVE_POSICOES, posicoes)
    }
    const aoDeslizar = () => {
      cancelAnimationFrame(pedido)
      pedido = requestAnimationFrame(guardar)
    }
    window.addEventListener('scroll', aoDeslizar, { passive: true })
    // Antes de um clique levar para outra página, fica a posição exata.
    document.addEventListener('click', guardar, true)
    return () => {
      cancelAnimationFrame(pedido)
      window.removeEventListener('scroll', aoDeslizar)
      document.removeEventListener('click', guardar, true)
    }
  }, [])

  useEffect(() => {
    const percurso = ler<string[]>(CHAVE_CAMINHO, [])
    let aVoltar = false
    if (percurso.length >= 2 && percurso[percurso.length - 2] === caminho) {
      percurso.pop()
      aVoltar = true
    } else if (percurso[percurso.length - 1] !== caminho) {
      percurso.push(caminho)
      if (percurso.length > 40) percurso.shift()
    }
    gravar(CHAVE_CAMINHO, percurso)
    atual.current = caminho
    pausaAte.current = Date.now() + 400
    if (!aVoltar) return

    const alvo = ler<Record<string, number>>(CHAVE_POSICOES, {})[caminho]
    if (!alvo) return
    // A lista pode demorar uns instantes a ter altura para lá chegar:
    // tenta-se em cada imagem, até 3 segundos, e pára se a pessoa mexer.
    let parar = false
    let tentativas = 0
    let feitas = 0
    let pedido = 0
    const cancelar = () => {
      parar = true
    }
    window.addEventListener('wheel', cancelar, { passive: true, once: true })
    window.addEventListener('touchstart', cancelar, { passive: true, once: true })
    window.addEventListener('keydown', cancelar, { once: true })
    const passo = () => {
      if (parar) return
      const maximo = document.documentElement.scrollHeight - window.innerHeight
      if (maximo >= alvo - 2) {
        window.scrollTo({ top: alvo, behavior: 'instant' })
        pausaAte.current = Date.now() + 150
        // Repete em mais duas imagens, por cima do salto ao topo do Next.
        if (++feitas >= 3) return
      }
      if (++tentativas < 180) pedido = requestAnimationFrame(passo)
    }
    pedido = requestAnimationFrame(passo)
    return () => {
      parar = true
      cancelAnimationFrame(pedido)
      window.removeEventListener('wheel', cancelar)
      window.removeEventListener('touchstart', cancelar)
      window.removeEventListener('keydown', cancelar)
    }
  }, [caminho])

  return null
}
