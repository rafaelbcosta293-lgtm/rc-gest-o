'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { CircleAlert, CircleCheck, LoaderCircle, QrCode } from 'lucide-react'
import Folha from './Folha'
import LeitorQR from './LeitorQR'
import { atualizar, criarPedido, estadoPedido } from '@/app/(app)/pedidosActions'
import { codigoDoQr } from '@/lib/presenca'

export type Resultado = { ok: boolean; texto: string }

// Envia a presença (pedido "checkin" com o código lido) e espera pela
// resposta da gestão, que chega em poucos segundos.
export async function enviarPresenca(contaId: string, codigo: string, vivo: () => boolean = () => true): Promise<Resultado> {
  const r = await criarPedido('checkin', contaId, codigo)
  if ('erro' in r) return { ok: false, texto: r.erro }
  const ate = Date.now() + 20_000
  while (vivo() && Date.now() < ate) {
    await new Promise((ok) => setTimeout(ok, 1000))
    const e = await estadoPedido(r.id)
    if (e && e.estado !== 'pendente') {
      const ok = e.estado === 'aceite'
      if (ok) await atualizar()
      return { ok, texto: e.resposta ?? (ok ? 'Presença registada.' : 'Presença não registada. Fale com o seu instrutor.') }
    }
  }
  return { ok: false, texto: 'O estúdio não respondeu a tempo. Use o seu nº de cliente no tablet.' }
}

type Fase = { tipo: 'a_ler'; erro?: string } | { tipo: 'a_enviar' } | { tipo: 'fim'; texto: string }

export function MensagemResultado({ resultado }: { resultado: Resultado }) {
  const Icone = resultado.ok ? CircleCheck : CircleAlert
  return (
    <p
      role={resultado.ok ? 'status' : 'alert'}
      className={`flex items-start gap-2 text-[0.95rem] leading-snug font-medium ${resultado.ok ? 'text-emerald-800 dark:text-emerald-300' : 'text-red-800 dark:text-red-300'}`}
    >
      <Icone className="mt-px h-[1.15rem] w-[1.15rem] shrink-0" />
      <span>{resultado.texto}</span>
    </p>
  )
}

// Botão do cartão da sessão (no Hoje): abre a câmara para ler o QR do
// tablet da receção. Quem não quiser usar o telemóvel continua a usar o
// nº de cliente no tablet.
export default function RegistarPresenca({ contaId, registada }: { contaId: string; registada: boolean }) {
  const router = useRouter()
  const [aberta, setAberta] = useState(false)
  const [fase, setFase] = useState<Fase>({ tipo: 'a_ler' })
  // Cada leitura falhada volta a ligar a câmara.
  const [leitura, setLeitura] = useState(0)
  const vivo = useRef(true)
  useEffect(() => {
    vivo.current = true
    return () => {
      vivo.current = false
    }
  }, [])

  const lido = useCallback(
    async (texto: string) => {
      const codigo = codigoDoQr(texto)
      if (!codigo) {
        setLeitura((n) => n + 1)
        setFase({ tipo: 'a_ler', erro: 'Este código não é do estúdio. Aponte para o código do tablet da receção.' })
        return
      }
      setFase({ tipo: 'a_enviar' })
      const r = await enviarPresenca(contaId, codigo, () => vivo.current)
      if (!vivo.current) return
      if (r.ok) {
        setFase({ tipo: 'fim', texto: r.texto })
        router.refresh()
      } else setFase({ tipo: 'a_ler', erro: r.texto })
    },
    [contaId, router]
  )

  if (registada) {
    return (
      <p className="mt-4 flex h-12 items-center justify-center gap-2 rounded-xl bg-white/10 text-[0.95rem] font-semibold text-emerald-300">
        <CircleCheck className="h-[1.1rem] w-[1.1rem]" /> Presença registada
      </p>
    )
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setFase({ tipo: 'a_ler' })
          setAberta(true)
        }}
        className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand text-[0.95rem] font-bold text-zinc-900 active:bg-brand-strong"
      >
        <QrCode className="h-[1.1rem] w-[1.1rem]" /> Registar presença
      </button>

      <Folha titulo="Registar presença" aberta={aberta} aoFechar={() => setAberta(false)}>
        {fase.tipo === 'fim' ? (
          <div aria-live="polite" className="pt-2">
            <MensagemResultado resultado={{ ok: true, texto: fase.texto }} />
            <button type="button" onClick={() => setAberta(false)} className="mt-5 h-12 w-full rounded-xl bg-ink text-[0.95rem] font-semibold text-on-ink active:bg-ink-press">
              Fechar
            </button>
          </div>
        ) : fase.tipo === 'a_enviar' ? (
          <p aria-live="polite" className="flex items-center justify-center gap-2 py-16 text-[0.95rem] font-medium text-muted">
            <LoaderCircle className="h-5 w-5 animate-spin" /> A registar…
          </p>
        ) : (
          <div className="pt-1">
            <p className="text-[0.95rem] leading-snug text-muted">Aponte para o código do tablet da receção.</p>
            <div className="mt-3">{aberta && <LeitorQR key={leitura} aoLer={(t) => void lido(t)} />}</div>
            {fase.erro && (
              <div className="mt-4">
                <MensagemResultado resultado={{ ok: false, texto: fase.erro }} />
              </div>
            )}
          </div>
        )}
      </Folha>
    </>
  )
}
