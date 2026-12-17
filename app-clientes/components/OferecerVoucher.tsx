'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CircleAlert, CircleCheck, Gift, LoaderCircle } from 'lucide-react'
import Folha from './Folha'
import { atualizar, criarPedido, estadoPedido } from '@/app/(app)/pedidosActions'

const SUGESTAO = 'Sugestão da equipa'
const PAGAMENTOS = ['No estúdio', 'MB Way'] as const

const campo =
  'mt-1.5 w-full rounded-xl border border-border bg-surface px-3.5 py-3 text-base outline-none focus:border-brand-strong focus:ring-2 focus:ring-brand/40'
const rotulo = 'text-sm font-medium text-label'

function Escolha({ ativo, children, onClick }: { ativo: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      onClick={onClick}
      className={`h-10 rounded-full px-4 text-[0.9rem] font-semibold transition active:scale-[.97] ${
        ativo ? 'bg-ink text-on-ink' : 'bg-soft text-foreground ring-1 ring-border'
      }`}
    >
      {children}
    </button>
  )
}

type Fase = { tipo: 'parado'; erro?: string } | { tipo: 'a_enviar' } | { tipo: 'fim'; texto: string }

// Oferecer um voucher a alguém: o cliente escolhe o serviço, para quem é,
// uma mensagem para o cartão e como prefere pagar. O pedido chega à
// equipa (faixa violeta da gestão), que combina o valor, regista a venda
// e o código aparece aqui nos pedidos.
export default function OferecerVoucher({
  servicos,
  contaId,
  variante = 'cartao',
}: {
  servicos: string[]
  contaId: string
  variante?: 'cartao' | 'montra'
}) {
  const router = useRouter()
  const [aberta, setAberta] = useState(false)
  const [servico, setServico] = useState('')
  const [para, setPara] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [pagamento, setPagamento] = useState<(typeof PAGAMENTOS)[number]>('No estúdio')
  const [fase, setFase] = useState<Fase>({ tipo: 'parado' })
  const vivo = useRef(true)
  useEffect(() => {
    vivo.current = true
    return () => {
      vivo.current = false
    }
  }, [])

  const opcoes = [...servicos.filter((s) => s !== 'Aulas Virtuais'), SUGESTAO]
  const pronto = servico !== '' && para.trim().length >= 2

  function abrir() {
    if (fase.tipo === 'fim') {
      setServico('')
      setPara('')
      setMensagem('')
      setPagamento('No estúdio')
      setFase({ tipo: 'parado' })
    }
    setAberta(true)
  }

  async function enviar() {
    if (!pronto) return
    setFase({ tipo: 'a_enviar' })
    const nota = JSON.stringify({ s: servico, p: para.trim().slice(0, 60), m: mensagem.trim().slice(0, 150) || undefined, pg: pagamento })
    const r = await criarPedido('voucher', contaId, nota)
    if ('erro' in r) {
      setFase({ tipo: 'parado', erro: r.erro })
      return
    }
    // O estúdio responde em segundos; se não, a resposta aparece nos pedidos.
    const ate = Date.now() + 20_000
    while (vivo.current && Date.now() < ate) {
      await new Promise((ok) => setTimeout(ok, 1200))
      const e = await estadoPedido(r.id)
      if (e && e.estado !== 'pendente') {
        if (e.estado === 'recusado') {
          setFase({ tipo: 'parado', erro: e.resposta ?? 'Não foi possível. Fale com a equipa do estúdio.' })
          return
        }
        setFase({ tipo: 'fim', texto: e.resposta ?? 'Pedido recebido.' })
        await atualizar()
        router.refresh()
        return
      }
    }
    if (vivo.current) {
      setFase({ tipo: 'fim', texto: 'Pedido enviado. A resposta aparece nos seus pedidos, no Hoje.' })
      router.refresh()
    }
  }

  const botao =
    variante === 'montra'
      ? 'flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white text-[0.95rem] font-semibold text-zinc-900 shadow-sm active:bg-zinc-100'
      : 'flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-ink text-[0.95rem] font-semibold text-on-ink active:bg-ink-press'

  return (
    <>
      <button type="button" onClick={abrir} className={botao}>
        <Gift className="h-[1.1rem] w-[1.1rem]" /> Oferecer um voucher
      </button>

      <Folha titulo="Oferecer um voucher" aberta={aberta} aoFechar={() => setAberta(false)}>
        {fase.tipo === 'fim' ? (
          <div aria-live="polite" className="pt-2">
            <p className="flex items-start gap-2 text-[0.95rem] leading-snug font-medium text-emerald-800 dark:text-emerald-300">
              <CircleCheck className="mt-px h-[1.15rem] w-[1.15rem] shrink-0" />
              <span>{fase.texto}</span>
            </p>
            <button type="button" onClick={() => setAberta(false)} className="mt-5 h-12 w-full rounded-xl bg-ink text-[0.95rem] font-semibold text-on-ink active:bg-ink-press">
              Fechar
            </button>
          </div>
        ) : (
          <div className="pt-1">
            <p className="text-[0.95rem] leading-snug text-muted">A equipa fala consigo para combinar o valor e o pagamento.</p>

            <fieldset className="mt-4">
              <legend className={rotulo}>O que quer oferecer</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {opcoes.map((s) => (
                  <Escolha key={s} ativo={servico === s} onClick={() => setServico(s)}>
                    {s === SUGESTAO ? 'Não sei, a equipa sugere' : s}
                  </Escolha>
                ))}
              </div>
            </fieldset>

            <label className="mt-4 block">
              <span className={rotulo}>Para quem é</span>
              <input value={para} onChange={(e) => setPara(e.target.value)} maxLength={60} autoComplete="off" placeholder="Nome de quem vai receber" className={campo} />
            </label>

            <label className="mt-4 block">
              <span className={rotulo}>Mensagem para o cartão (opcional)</span>
              <textarea value={mensagem} onChange={(e) => setMensagem(e.target.value)} maxLength={150} rows={2} placeholder="Ex.: Feliz aniversário!" className={`${campo} resize-none`} />
            </label>

            <fieldset className="mt-4">
              <legend className={rotulo}>Como prefere pagar</legend>
              <div className="mt-2 grid grid-cols-2 gap-1 rounded-xl bg-track p-1">
                {PAGAMENTOS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={pagamento === p}
                    onClick={() => setPagamento(p)}
                    className={`h-10 rounded-lg text-[0.9rem] font-semibold transition ${pagamento === p ? 'bg-surface text-foreground shadow-sm dark:bg-zinc-600' : 'text-label'}`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </fieldset>

            {fase.tipo === 'parado' && fase.erro && (
              <p role="alert" className="mt-4 flex items-start gap-2 text-sm leading-snug text-red-800 dark:text-red-300">
                <CircleAlert className="mt-px h-[1.1rem] w-[1.1rem] shrink-0" />
                <span>{fase.erro}</span>
              </p>
            )}

            <button
              type="button"
              onClick={() => void enviar()}
              disabled={!pronto || fase.tipo === 'a_enviar'}
              className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-ink text-[0.95rem] font-semibold text-on-ink active:bg-ink-press disabled:opacity-40"
            >
              {fase.tipo === 'a_enviar' && <LoaderCircle className="h-4 w-4 animate-spin" />}
              {fase.tipo === 'a_enviar' ? 'A enviar…' : 'Pedir o voucher'}
            </button>
          </div>
        )}
      </Folha>
    </>
  )
}
