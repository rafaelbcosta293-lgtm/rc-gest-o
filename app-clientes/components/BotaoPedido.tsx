'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CircleAlert, LoaderCircle } from 'lucide-react'
import { marcarConfirmado } from './AoConfirmar'
import Folha from './Folha'
import { Visto } from './ui'
import { atualizar, criarPedido, type TipoPedido } from '@/app/(app)/pedidosActions'
import { esperarResposta } from '@/lib/esperarResposta'

type Fase = { tipo: 'parado'; erro?: string } | { tipo: 'a_enviar' } | { tipo: 'a_confirmar' } | { tipo: 'fim'; ok: boolean; texto: string }

// Botões da app (classes .botao-* em app/globals.css): cápsula, encolhe ao
// toque e volta com uma mola pequena. "perigo" para o que desfaz (cancelar,
// desmarcar, sair da lista); "marca" para a ação dourada de destaque.
const ESTILOS = {
  principal: 'botao-principal',
  marca: 'botao-marca',
  secundario: 'botao-secundario',
  perigo: 'botao-perigo',
  discreto: 'botao-discreto',
  claro: 'botao-claro',
} as const

// Envia um pedido (reservar, cancelar, desmarcar) e espera pela resposta
// do estúdio — em regra poucos segundos, no máximo um minuto. Com `confirmar`, pergunta antes
// numa folha ao fundo do ecrã; com `comNota`, deixa escrever um motivo.
export default function BotaoPedido({
  tipo,
  alvo,
  rotulo,
  variante = 'principal',
  largo = false,
  confirmar,
  comNota = false,
  icone,
  avisoAnterior,
  notaFixa,
  depois,
  sobreEscuro = false,
  voltarApos,
  compacto = false,
  perigoTexto = false,
}: {
  tipo: TipoPedido
  alvo: string
  rotulo: string
  variante?: keyof typeof ESTILOS
  largo?: boolean
  // `perigo`: o botão da folha fica a vermelho (ações que desfazem algo).
  confirmar?: { titulo: string; texto: string; botao: string; perigo?: boolean }
  comNota?: boolean
  icone?: React.ReactNode
  // Resposta a um pedido anterior recusado (para não se perder ao voltar ao ecrã).
  avisoAnterior?: string | null
  // Valor que segue sempre com o pedido (ex.: a resposta a um aviso).
  notaFixa?: string
  // O que mostrar por baixo da confirmação (ex.: "Escolher outra aula").
  depois?: React.ReactNode
  // Em cima de um fundo escuro (montra de serviços): textos de resposta em claro.
  sobreEscuro?: boolean
  // Depois de uma resposta positiva, o botão volta ao início ao fim deste tempo (ms),
  // para se poder pedir outra vez (ex.: "Quero saber mais").
  voltarApos?: number
  // Botão pequeno (36 px de desenho, 44 de toque), para ações dentro de linhas.
  compacto?: boolean
  // Botão discreto de algo que desfaz (Cancelar, Sair): texto a vermelho.
  perigoTexto?: boolean
}) {
  const router = useRouter()
  const [fase, setFase] = useState<Fase>({ tipo: 'parado' })
  const [aberta, setAberta] = useState(false)
  const [nota, setNota] = useState('')
  const vivo = useRef(true)
  const botao = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    vivo.current = true
    return () => {
      vivo.current = false
    }
  }, [])

  useEffect(() => {
    if (!voltarApos || fase.tipo !== 'fim' || !fase.ok) return
    const t = setTimeout(() => setFase({ tipo: 'parado' }), voltarApos)
    return () => clearTimeout(t)
  }, [fase, voltarApos])

  // Pedido recusado ou falhado: o botão abana um pouco (só com movimento).
  // Depende da fase inteira, para abanar também se o mesmo erro se repetir.
  useEffect(() => {
    if (fase.tipo !== 'parado' || !fase.erro || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    botao.current?.animate(
      [{ transform: 'none' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }],
      { duration: 300, easing: 'ease-in-out' },
    )
  }, [fase])

  async function enviar() {
    setAberta(false)
    setFase({ tipo: 'a_enviar' })
    const r = await criarPedido(tipo, alvo, notaFixa ?? (comNota ? nota : undefined))
    if ('erro' in r) {
      setFase({ tipo: 'parado', erro: r.erro })
      return
    }
    setFase({ tipo: 'a_confirmar' })
    const e = await esperarResposta(r.id, 90_000, () => vivo.current)
    if (e) {
      // Recusado: o botão volta, com o motivo por baixo (pode tentar de novo).
      if (e.estado === 'recusado') setFase({ tipo: 'parado', erro: e.resposta ?? 'Não foi possível. Fale com a equipa do estúdio.' })
      else {
        marcarConfirmado(`${tipo}:${alvo}`)
        setFase({ tipo: 'fim', ok: true, texto: e.resposta ?? 'Feito.' })
      }
      // A ação volta já com a página atualizada (não é preciso refresh).
      await atualizar()
      return
    }
    if (vivo.current) {
      setFase({ tipo: 'fim', ok: true, texto: 'Pedido enviado. A confirmação aparece aqui dentro de momentos.' })
      router.refresh()
    }
  }

  const ocupado = fase.tipo !== 'parado'
  const tamanho = compacto || variante === 'discreto' ? 'botao-compacto' : ''
  const base = `botao ${ESTILOS[variante]} ${tamanho} ${largo ? 'w-full' : ''} ${perigoTexto ? 'text-[var(--perigo)]' : ''}`

  // A resposta fica no lugar do botão, com a mesma forma e altura (sem
  // saltos): ✓ que se desenha e o texto do estúdio, em salva.
  if (fase.tipo === 'fim') {
    return (
      <div aria-live="polite">
        <p
          className={`botao ${tamanho} ${largo ? 'flex w-full' : ''} cursor-default py-2 text-sm leading-snug font-semibold ${
            sobreEscuro ? 'bg-white/12 text-white' : fase.ok ? 'bg-ok-fundo text-ok-texto' : 'bg-erro-fundo text-erro-texto'
          }`}
        >
          {fase.ok ? <Visto className="h-[1.1rem] w-[1.1rem] shrink-0" /> : <CircleAlert className="h-[1.1rem] w-[1.1rem] shrink-0" />}
          <span className="rc-troca">{fase.texto}</span>
        </p>
        {fase.ok && depois}
      </div>
    )
  }

  const texto = fase.tipo === 'a_enviar' ? 'A enviar…' : fase.tipo === 'a_confirmar' ? 'A confirmar…' : rotulo

  return (
    <>
      <button
        ref={botao}
        type="button"
        disabled={ocupado}
        aria-busy={ocupado}
        className={base}
        onClick={() => (confirmar || comNota ? setAberta(true) : void enviar())}
      >
        {ocupado ? <LoaderCircle className="h-4 w-4 animate-spin" /> : icone}
        <span key={texto} className={ocupado ? 'rc-troca' : ''}>
          {texto}
        </span>
      </button>
      {fase.tipo === 'parado' && (fase.erro || avisoAnterior) && (
        <p role={fase.erro ? 'alert' : undefined} className={`col-span-full basis-full mt-2.5 flex items-start gap-2 text-sm leading-snug ${sobreEscuro ? 'rounded-lg bg-black/25 px-2.5 py-2 text-white' : 'text-erro-texto'}`}>
          <CircleAlert className="mt-px h-[1.1rem] w-[1.1rem] shrink-0" />
          <span>{fase.erro ?? avisoAnterior}</span>
        </p>
      )}

      <Folha titulo={confirmar?.titulo ?? rotulo} aberta={aberta} aoFechar={() => setAberta(false)}>
        {confirmar?.texto && <p className="mt-1.5 text-[0.95rem] leading-snug text-muted">{confirmar.texto}</p>}
        {comNota && (
          <label className="mt-4 block">
            <span className="rotulo-campo">Motivo (opcional)</span>
            <textarea
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              maxLength={300}
              rows={3}
              placeholder="Ex.: estou doente, imprevisto no trabalho…"
              className="campo mt-1.5 resize-none"
            />
          </label>
        )}
        <div className="mt-5 grid gap-2.5">
          <button type="button" onClick={enviar} className={`botao ${confirmar?.perigo ? 'botao-perigo' : 'botao-principal'}`}>
            {confirmar?.botao ?? 'Enviar pedido'}
          </button>
          <button type="button" onClick={() => setAberta(false)} className="botao botao-secundario">
            Voltar
          </button>
        </div>
      </Folha>
    </>
  )
}
