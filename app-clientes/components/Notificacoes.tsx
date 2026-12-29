'use client'

import { useEffect, useState } from 'react'
import { Bell, LoaderCircle, Share, X } from 'lucide-react'
import { apagarSubscricao, guardarSubscricao } from '@/app/(app)/eu/notificacoesActions'

// Notificações no telemóvel (decisão do Rafael, 24 dez 2026): horário
// alterado, lugar ganho na lista de espera, pedido respondido pela equipa
// e plano de treino novo. O envio é feito pela base da app (função
// "notificar"); aqui só se pede a permissão e se guarda o telemóvel.
//
// No iPhone só funcionam com a app no ecrã principal (iOS 16.4 ou mais
// recente): fora disso mostra-se como a adicionar.

type Estado = 'a_ver' | 'sem_suporte' | 'iphone_fora' | 'bloqueadas' | 'desligadas' | 'ligadas'

function base64ParaBytes(b64: string): Uint8Array<ArrayBuffer> {
  const limpo = (b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(limpo)
  const bytes = new Uint8Array(new ArrayBuffer(bin.length))
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

function ehIphone() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

function noEcraPrincipal() {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

async function registo() {
  return navigator.serviceWorker.register('/sw.js', { scope: '/' })
}

const DISPENSADO = 'rc-notificacoes-dispensado'

export default function Notificacoes({ chave, modo }: { chave: string | null; modo: 'cartao' | 'linha' }) {
  const [estado, setEstado] = useState<Estado>('a_ver')
  const [aTratar, setATratar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [dispensado, setDispensado] = useState(true)

  useEffect(() => {
    let cancelado = false
    async function ver(): Promise<Estado> {
      if (!chave) return 'sem_suporte'
      const temPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
      if (!temPush) return ehIphone() && !noEcraPrincipal() ? 'iphone_fora' : 'sem_suporte'
      if (Notification.permission === 'denied') return 'bloqueadas'
      const reg = await registo()
      const sub = await reg.pushManager.getSubscription()
      if (sub && Notification.permission === 'granted') {
        // Volta a guardar (por exemplo, depois de a base perder o telemóvel).
        const j = sub.toJSON()
        if (j.endpoint && j.keys?.p256dh && j.keys?.auth) void guardarSubscricao({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth })
        return 'ligadas'
      }
      return 'desligadas'
    }
    ver()
      .catch(() => 'sem_suporte' as Estado)
      .then((e) => {
        if (cancelado) return
        setEstado(e)
        setDispensado(localStorage.getItem(DISPENSADO) === '1')
      })
    return () => {
      cancelado = true
    }
  }, [chave])

  async function ligar() {
    if (!chave) return
    setATratar(true)
    setErro(null)
    try {
      const permissao = await Notification.requestPermission()
      if (permissao !== 'granted') {
        setEstado(permissao === 'denied' ? 'bloqueadas' : 'desligadas')
        return
      }
      const reg = await registo()
      await navigator.serviceWorker.ready
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ParaBytes(chave) }))
      const j = sub.toJSON()
      if (!j.endpoint || !j.keys?.p256dh || !j.keys?.auth) throw new Error('sem chaves')
      const r = await guardarSubscricao({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth })
      if ('erro' in r) {
        setErro(r.erro)
        return
      }
      setEstado('ligadas')
    } catch {
      setErro('Não foi possível ligar as notificações neste telemóvel.')
    } finally {
      setATratar(false)
    }
  }

  async function desligar() {
    setATratar(true)
    setErro(null)
    try {
      const reg = await registo()
      const sub = await reg.pushManager.getSubscription()
      if (sub) {
        await apagarSubscricao(sub.endpoint)
        await sub.unsubscribe()
      }
      setEstado('desligadas')
    } catch {
      setErro('Não foi possível desligar. Tente outra vez.')
    } finally {
      setATratar(false)
    }
  }

  function dispensar() {
    localStorage.setItem(DISPENSADO, '1')
    setDispensado(true)
  }

  // ------------------------------------------------------------ Hoje
  if (modo === 'cartao') {
    if (dispensado || (estado !== 'desligadas' && estado !== 'iphone_fora')) return null
    return (
      <div className="cartao relative mt-4 rounded-[18px] p-4 pr-11">
        <button type="button" onClick={dispensar} aria-label="Agora não" className="botao-icone absolute top-0.5 right-0.5 text-muted active:bg-soft">
          <X className="h-4 w-4" />
        </button>
        <p className="flex items-center gap-2 font-semibold">
          <Bell className="h-[1.1rem] w-[1.1rem] text-brand-ink" /> Receber avisos no telemóvel
        </p>
        <p className="mt-1 text-sm text-muted">Quando um horário mudar, ganhar lugar numa aula ou a equipa responder a um pedido.</p>
        {estado === 'iphone_fora' ? (
          <p className="mt-2 text-sm">
            No iPhone, adicione primeiro a app ao ecrã principal: toque em <Share className="inline h-4 w-4 align-[-2px]" /> e depois em «Adicionar ao ecrã principal».
          </p>
        ) : (
          <button
            type="button"
            onClick={ligar}
            disabled={aTratar}
            aria-busy={aTratar}
            className="botao botao-principal mt-3 min-h-11 px-4"
          >
            {aTratar ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />} Ligar notificações
          </button>
        )}
        {erro && <p className="mt-2 text-sm text-erro-texto">{erro}</p>}
      </div>
    )
  }

  // ------------------------------------------------------------ Eu
  const texto: Record<Estado, string> = {
    a_ver: '…',
    sem_suporte: 'este browser não as recebe.',
    iphone_fora: 'no iPhone, adicione primeiro a app ao ecrã principal.',
    bloqueadas: 'bloqueadas nas definições do telemóvel.',
    desligadas: 'desligadas.',
    ligadas: 'ligadas neste telemóvel.',
  }
  return (
    // Linha como nos Ajustes do iPhone: nome e estado à esquerda, interruptor
    // à direita (51 × 31, numa zona de toque de 44 px).
    <div className="flex min-h-14 items-center justify-between gap-3 px-4 py-2.5">
      <div className="min-w-0">
        <p className="font-semibold">Notificações</p>
        <p className="text-[0.8rem] leading-snug text-muted first-letter:uppercase">{texto[estado]}</p>
        {erro && <p className="mt-0.5 text-[0.8rem] text-erro-texto">{erro}</p>}
      </div>
      {(estado === 'desligadas' || estado === 'ligadas') && (
        <button
          type="button"
          role="switch"
          aria-checked={estado === 'ligadas'}
          aria-label="Notificações neste telemóvel"
          aria-busy={aTratar}
          onClick={estado === 'ligadas' ? desligar : ligar}
          disabled={aTratar}
          className="interruptor -mr-1.5 flex h-11 w-[60px] shrink-0 items-center justify-center rounded-full disabled:opacity-60"
        >
          <span aria-hidden className={`relative block h-[31px] w-[51px] rounded-full transition-colors duration-200 ${estado === 'ligadas' ? 'bg-ok' : 'bg-track'}`}>
            <span
              className={`absolute top-[2px] left-[2px] grid h-[27px] w-[27px] place-items-center rounded-full bg-white text-muted shadow-[0_2px_6px_rgba(0,0,0,0.18),0_0_0_0.5px_rgba(0,0,0,0.04)] transition-transform duration-300 ease-[var(--mola)] ${estado === 'ligadas' ? 'translate-x-5' : ''}`}
            >
              {aTratar && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
            </span>
          </span>
        </button>
      )}
    </div>
  )
}
