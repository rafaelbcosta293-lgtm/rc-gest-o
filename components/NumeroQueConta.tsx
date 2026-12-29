'use client'

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'

// Um número que conta de 0 até ao valor quando aparece (guia visual do
// dono, 21 dez 2026: "os KPIs contam de 0 até ao valor"). Recebe o texto
// já formatado ("8 420,50 €", "66", "85%") e anima só o primeiro número
// que lá estiver, mantendo o resto e o formato (espaços dos milhares,
// casas decimais com vírgula).
//
// Não conta:
// - na primeira abertura da página (o número já está no ecrã, vindo do
//   servidor; pô-lo a 0 e voltar a subir parecia um erro) — só quando se
//   chega à página dentro da app ou o valor muda;
// - com "Reduzir movimento" ligado no aparelho.
const nada = () => () => {}

type Numero = { inicio: number; fim: number; valor: number; decimais: number; milhares: string }

// Exportado para os testes.
export function lerNumero(texto: string): Numero | null {
  const m = /\d{1,3}(?:[ \u00a0\u202f.]\d{3})+(?:,\d+)?|\d+(?:,\d+)?/.exec(texto)
  if (!m) return null
  const bruto = m[0]
  const sep = /\d([ \u00a0\u202f.])\d{3}/.exec(bruto)?.[1] ?? ' '
  const [inteiro, dec = ''] = bruto.split(',')
  const valor = Number(inteiro.replace(/[ \u00a0\u202f.]/g, '') + (dec ? '.' + dec : ''))
  if (!Number.isFinite(valor)) return null
  // Só um número no texto: "21/12", "10:30" ou "3 de 5" ficam quietos.
  if (/\d/.test(texto.slice(0, m.index) + texto.slice(m.index + bruto.length))) return null
  return { inicio: m.index, fim: m.index + bruto.length, valor, decimais: dec.length, milhares: sep }
}

export function escreverNumero(n: Numero, v: number): string {
  const fixo = v.toFixed(n.decimais)
  const [inteiro, dec] = fixo.split('.')
  const comMilhares = inteiro.length > 3 ? inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, n.milhares) : inteiro
  return dec ? `${comMilhares},${dec}` : comMilhares
}

function Conta({ texto, duracao, de: valorAnterior }: { texto: string; duracao: number; de?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  // Verdadeiro quando este número veio já desenhado do servidor (primeira
  // abertura da página); falso quando nasce no browser (navegação).
  const veioDoServidor = useSyncExternalStore(nada, () => false, () => true)
  const primeiro = useRef(veioDoServidor)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || primeiro.current) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const n = lerNumero(texto)
    if (!n || n.valor === 0) return
    const de = valorAnterior ?? 0
    if (de === n.valor) return
    const antes = texto.slice(0, n.inicio)
    const depois = texto.slice(n.fim)
    const t0 = performance.now()
    let pedido = 0
    const passo = (t: number) => {
      const p = Math.min(1, (t - t0) / duracao)
      const suave = 1 - Math.pow(1 - p, 4)
      el.textContent = antes + escreverNumero(n, de + (n.valor - de) * suave) + depois
      if (p < 1) pedido = requestAnimationFrame(passo)
    }
    el.textContent = antes + escreverNumero(n, de) + depois
    pedido = requestAnimationFrame(passo)
    return () => {
      cancelAnimationFrame(pedido)
      el.textContent = texto
    }
  }, [texto, duracao, valorAnterior])

  return <span ref={ref}>{texto}</span>
}

export default function NumeroQueConta({ valor, duracao = 800 }: { valor: string | number; duracao?: number }) {
  const texto = String(valor)
  // O valor anterior deste número (Liquid Glass, 28 dez 2026): ao mudar
  // de período, conta do anterior para o novo (600 ms); ao chegar à
  // página, este componente nasce de novo e conta de 0, como antes.
  const [visto, setVisto] = useState(texto)
  const [de, setDe] = useState<number | undefined>(undefined)
  if (visto !== texto) {
    setDe(lerNumero(visto)?.valor)
    setVisto(texto)
  }
  // Uma "key" com o texto: se o valor mudar (outro estúdio, outro mês),
  // o número volta a contar e o React nunca escreve por cima do que a
  // animação lá deixou.
  return <Conta key={texto} texto={texto} duracao={de === undefined ? duracao : Math.min(duracao, 600)} de={de} />
}
