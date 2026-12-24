'use client'

import { useEffect, useState } from 'react'
import { Bell, BellOff, LoaderCircle, Share, X } from 'lucide-react'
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
      <div className="relative mt-4 rounded-2xl bg-surface p-4 pr-11 ring-1 ring-border">
        <button type="button" onClick={dispensar} aria-label="Agora não" className="absolute top-2 right-2 flex h-9 w-9 items-center justify-center rounded-full text-muted active:bg-soft">
          <X className="h-4 w-4" />
        </button>
        <p className="flex items-center gap-2 font-semibold">
          <Bell className="h-[1.1rem] w-[1.1rem] text-brand" /> Receber avisos no telemóvel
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
            className="mt-3 flex h-11 items-center gap-2 rounded-xl bg-zinc-900 px-4 text-[0.95rem] font-semibold text-white disabled:opacity-60 dark:bg-brand dark:text-black"
          >
            {aTratar ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />} Ligar notificações
          </button>
        )}
        {erro && <p className="mt-2 text-sm text-red-700 dark:text-red-400">{erro}</p>}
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
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <p>
        <span className="font-semibold">Notificações:</span> <span className="text-muted">{texto[estado]}</span>
        {erro && <span className="mt-1 block text-red-700 dark:text-red-400">{erro}</span>}
      </p>
      {(estado === 'desligadas' || estado === 'ligadas') && (
        <button
          type="button"
          onClick={estado === 'ligadas' ? desligar : ligar}
          disabled={aTratar}
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-soft px-3.5 text-sm font-semibold disabled:opacity-60"
        >
          {aTratar ? (
            <LoaderCircle className="h-4 w-4 animate-spin" />
          ) : estado === 'ligadas' ? (
            <BellOff className="h-4 w-4" />
          ) : (
            <Bell className="h-4 w-4" />
          )}
          {estado === 'ligadas' ? 'Desligar' : 'Ligar'}
        </button>
      )}
    </div>
  )
}
