'use client'

import { useEffect, useState, useTransition } from 'react'
import { useVerificacaoPeriodica } from '@/components/useVerificacaoPeriodica'
import Link from '@/components/LinkRapido'
import { ChevronDown, PhoneCall } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { marcarContactoFeito } from '@/app/painel/[estudio]/leads/actions'
import { avaliarContactoAgendado } from '@/lib/data/contactosAgendados'

// Contacto que a própria lead pediu a uma hora certa (ex.: "liga-me às
// 15h", guardado em LeadForm.tsx). Fica visível aqui a partir de
// MINUTOS_ANTECEDENCIA_CONTACTO antes da hora marcada (ver
// avaliarContactoAgendado); a partir da própria hora a faixa fica
// vermelha e mantém-se enquanto não for marcado como contactado — para
// nunca se perder este tipo de compromisso. Sem som: o aviso é só visual.
//
// A lista vem com a página e a hora de mostrar cada aviso é decidida
// aqui, no browser (relógio abaixo) — ir ao servidor serve só para
// apanhar contactos marcados ou alterados entretanto, por isso basta de
// 2 em 2 minutos e só com o separador à vista (ver
// useVerificacaoPeriodica: de 20 em 20 segundos, em todos os ecrãs
// abertos, eram milhares de pedidos por dia ao servidor).
const INTERVALO_VERIFICACAO_MS = 120_000
const INTERVALO_RELOGIO_MS = 5_000

type ContactoAgendado = {
  id: string
  nome: string
  telefone: string | null
  estudioSlug: string
  estudioNome: string
  data: string
  hora: string
}

// Sem "apenasEstudio", mostra qualquer estúdio (usado em
// Administração/Coordenação, que veem os dois) — com "apenasEstudio",
// só mostra esse (usado dentro do painel de cada estúdio).
//
// Compacto (pedido do dono, 21 dez 2026: uma faixa por lead empurrava a
// página para baixo): um só resumo, "3 leads por contactar", que abre a
// lista por cima da página.
// - modo "faixa": uma linha fina no topo de todas as páginas;
// - modo "linha": um aviso na linha de avisos da Agenda, ao lado dos
//   "treinos sem instrutor". No estúdio, onde a Agenda o mostra, a faixa
//   do topo esconde-se ("semFaixaNaAgenda").
export default function AlertaContactosAgendados({
  contactosIniciais,
  apenasEstudio,
  modo = 'faixa',
  semFaixaNaAgenda = false,
}: {
  contactosIniciais: ContactoAgendado[]
  apenasEstudio?: string
  modo?: 'faixa' | 'linha'
  semFaixaNaAgenda?: boolean
}) {
  const caminho = usePathname()
  const [contactos, setContactos] = useState(contactosIniciais)
  const [agora, setAgora] = useState(() => Date.now())
  const [concluidos, setConcluidos] = useState<Set<string>>(new Set())
  const [aMarcar, iniciarMarcacao] = useTransition()
  useEffect(() => {
    const relogio = setInterval(() => setAgora(Date.now()), INTERVALO_RELOGIO_MS)
    return () => clearInterval(relogio)
  }, [])

  useVerificacaoPeriodica(async () => {
    try {
      const resposta = await fetch('/api/leads/contactos-agendados', { cache: 'no-store' })
      if (!resposta.ok) return
      setContactos(await resposta.json())
    } catch {
      // falha a verificar não é motivo para esconder a faixa a meio
    }
  }, INTERVALO_VERIFICACAO_MS)

  const visiveis = contactos
    .filter((c) => !concluidos.has(c.id))
    .filter((c) => !apenasEstudio || c.estudioSlug === apenasEstudio)
    .map((c) => ({ ...c, ...avaliarContactoAgendado(c, agora) }))
    .filter((c) => c.estado !== 'oculto')
    .sort((a, b) => a.minutosRestantes - b.minutosRestantes)

  function marcarContactado(c: ContactoAgendado) {
    setConcluidos((atual) => new Set(atual).add(c.id))
    iniciarMarcacao(async () => {
      await marcarContactoFeito({ estudioSlug: c.estudioSlug, id: c.id })
    })
  }

  const naAgenda =
    !!apenasEstudio && (caminho === `/painel/${apenasEstudio}` || caminho.startsWith(`/painel/${apenasEstudio}/agenda`))
  if (visiveis.length === 0) return null
  if (modo === 'faixa' && semFaixaNaAgenda && naAgenda) return null

  const atrasados = visiveis.filter((c) => c.estado === 'atrasado').length
  const resumo =
    visiveis.length === 1
      ? atrasados
        ? `1 lead por contactar desde as ${visiveis[0].hora.slice(0, 5)}`
        : `1 lead para contactar às ${visiveis[0].hora.slice(0, 5)}`
      : `${visiveis.length} leads por contactar`
  const ponto = (
    <span className="relative flex h-2 w-2 shrink-0">
      <span
        key={visiveis.length}
        className={`absolute inline-flex h-full w-full rounded-full bg-[#ff5f63] opacity-75 [animation-iteration-count:3] ${atrasados ? 'animate-ping' : 'animate-pulse'}`}
      />
      <span className="relative inline-flex h-2 w-2 rounded-full bg-[#ff5f63]" />
    </span>
  )

  const lista = (
    <ul className="divide-y divide-white/10">
      {visiveis.map((c) => (
        <li key={c.id} className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 px-3 py-2.5 text-xs sm:text-sm">
          <span className="min-w-0 flex-1 basis-full sm:basis-auto">
            <span className="font-semibold text-white">{c.nome}</span>
            <span className="text-[#ffa3a5]">
              {' '}
              · {c.estado === 'atrasado' ? `pediu às ${c.hora.slice(0, 5)}` : `às ${c.hora.slice(0, 5)}, dentro de ${c.minutosRestantes} min`}
              {apenasEstudio ? '' : ` · ${c.estudioNome}`}
            </span>
          </span>
          {c.telefone && (
            <a href={`tel:${c.telefone}`} className="text-[#ffa3a5] underline underline-offset-2 hover:no-underline">
              {c.telefone}
            </a>
          )}
          <Link href={`/painel/${c.estudioSlug}/leads/${c.id}`} className="text-[#ffa3a5] underline underline-offset-2 hover:no-underline">
            Ver lead
          </Link>
          <button
            type="button"
            onClick={() => marcarContactado(c)}
            disabled={aMarcar}
            className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-black hover:bg-zinc-200 disabled:opacity-60"
          >
            Marcar como contactada
          </button>
        </li>
      ))}
    </ul>
  )

  if (modo === 'linha') {
    return (
      <details className="group relative">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-red-700 select-none dark:text-red-300 [&::-webkit-details-marker]:hidden">
          {ponto}
          <PhoneCall className="h-3.5 w-3.5 shrink-0" />
          {resumo}
          <ChevronDown className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180" />
        </summary>
        <div className="absolute top-full left-0 z-40 mt-1.5 w-[min(92vw,40rem)] overflow-hidden rounded-xl bg-[#1b1110]/85 font-normal shadow-xl backdrop-blur-xl backdrop-saturate-150 ring-1 ring-white/10">
          {lista}
        </div>
      </details>
    )
  }

  return (
    // Faixa escura com texto a vermelho: avisa sem gritar (a faixa
    // vermelha cheia fica para o check-in recusado). Uma só linha.
    <details className="group relative border-b border-white/10 bg-[#1b1110]/85 text-[#ffa3a5] backdrop-blur-xl">
      <summary className="flex cursor-pointer list-none items-center justify-center gap-2 px-4 py-1.5 text-xs font-semibold select-none sm:text-sm [&::-webkit-details-marker]:hidden">
        {ponto}
        <PhoneCall className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
        {resumo}
        <ChevronDown className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="mx-auto max-w-4xl border-t border-white/10">{lista}</div>
    </details>
  )
}
