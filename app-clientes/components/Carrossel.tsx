'use client'

import { Children, useEffect, useRef, useState } from 'react'

const INTERVALO = 5000 // tempo de cada cartão, em milissegundos
const PAUSA_TOQUE = 9000 // depois de a pessoa mexer, espera mais antes de voltar a andar

// Montra que passa sozinha de cartão em cartão (como nas apps dos bancos),
// com pontos por baixo que mostram o tempo a correr. Pára quando a pessoa
// toca, quando sai do ecrã ou quando o telemóvel pede menos movimento.
export default function Carrossel({ children, rotulo }: { children: React.ReactNode; rotulo: string }) {
  const itens = Children.toArray(children)
  const lista = useRef<HTMLUListElement>(null)
  const [ativo, setAtivo] = useState(0)
  const [aAndar, setAAndar] = useState(false)
  // Tempo até passar ao cartão seguinte; maior depois de a pessoa mexer.
  const [espera, setEspera] = useState(INTERVALO)
  const [ciclo, setCiclo] = useState(0)
  const total = itens.length

  // Qual o cartão à vista (o mais perto da esquerda).
  useEffect(() => {
    const ul = lista.current
    if (!ul) return
    let pedido = 0
    const aoDeslizar = () => {
      cancelAnimationFrame(pedido)
      pedido = requestAnimationFrame(() => {
        const filhos = Array.from(ul.children) as HTMLElement[]
        let melhor = 0
        let dist = Infinity
        filhos.forEach((f, i) => {
          const d = Math.abs(f.offsetLeft - ul.offsetLeft - ul.scrollLeft - 16)
          if (d < dist) {
            dist = d
            melhor = i
          }
        })
        setAtivo(melhor)
      })
    }
    ul.addEventListener('scroll', aoDeslizar, { passive: true })
    return () => {
      ul.removeEventListener('scroll', aoDeslizar)
      cancelAnimationFrame(pedido)
    }
  }, [])

  // Só anda sozinho se estiver à vista, a página visível e sem pedido de menos movimento.
  useEffect(() => {
    const ul = lista.current
    if (!ul || total < 2) return
    const menosMovimento = window.matchMedia('(prefers-reduced-motion: reduce)')
    let visivel = false
    const decidir = () => setAAndar(visivel && !document.hidden && !menosMovimento.matches)
    const obs = new IntersectionObserver(([e]) => {
      visivel = e.isIntersecting
      decidir()
    }, { threshold: 0.6 })
    obs.observe(ul)
    document.addEventListener('visibilitychange', decidir)
    menosMovimento.addEventListener('change', decidir)
    return () => {
      obs.disconnect()
      document.removeEventListener('visibilitychange', decidir)
      menosMovimento.removeEventListener('change', decidir)
    }
  }, [total])

  useEffect(() => {
    if (!aAndar) return
    const t = setTimeout(() => {
      setEspera(INTERVALO)
      irPara((ativo + 1) % total)
    }, espera)
    return () => clearTimeout(t)
  }, [aAndar, ativo, total, espera, ciclo])

  function irPara(i: number) {
    const ul = lista.current
    const alvo = ul?.children[i] as HTMLElement | undefined
    if (!ul || !alvo) return
    ul.scrollTo({ left: alvo.offsetLeft - ul.offsetLeft - 16, behavior: 'smooth' })
    setAtivo(i)
  }

  const tocou = () => {
    setEspera(PAUSA_TOQUE)
    setCiclo((c) => c + 1)
  }

  return (
    <div>
      <ul
        ref={lista}
        aria-label={rotulo}
        onPointerDown={tocou}
        onTouchStart={tocou}
        onFocus={tocou}
        className="sem-barra -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pt-1 pb-3"
      >
        {itens.map((filho, i) => (
          <li key={i} data-ativo={i === ativo ? '' : undefined} className="vitrine-item w-[86%] max-w-[22rem] shrink-0 snap-start">
            {filho}
          </li>
        ))}
      </ul>
      {total > 1 && (
        <div className="mt-1 flex items-center justify-center gap-1.5">
          {itens.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Ver cartão ${i + 1} de ${total}`}
              aria-current={i === ativo ? 'true' : undefined}
              onClick={() => {
                tocou()
                irPara(i)
              }}
              className="flex h-6 items-center px-0.5"
            >
              <span className={`relative block h-1.5 overflow-hidden rounded-full bg-zinc-300 transition-[width] dark:bg-zinc-700 duration-300 ${i === ativo ? 'w-6' : 'w-1.5'}`}>
                {i === ativo && (
                  <span
                    key={`${ativo}-${ciclo}-${aAndar}`}
                    className={`absolute inset-0 origin-left rounded-full bg-ink ${aAndar ? 'vitrine-progresso' : ''}`}
                    style={{ animationDuration: `${espera}ms` }}
                  />
                )}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
