'use client'

import Link from '@/components/LinkRapido'
import { useState, useTransition } from 'react'
import { MessageCircle, UserPlus } from 'lucide-react'
import type { ItemRecomendacao } from '@/lib/data/recomendacoes'
import { registarAmigo, registarPedido } from '@/app/painel/coordenacao/recomendacoes/actions'
import { confirmar } from '@/components/confirmar'

const btn =
  'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border-strong bg-surface px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-foreground/[.05] disabled:opacity-50'
const btnForte = 'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-brand px-3 py-1.5 text-xs font-bold text-black hover:bg-brand-strong disabled:opacity-50'
const campo = 'min-w-0 flex-1 basis-40 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-brand'

export function GrupoRecomendacoes({ itens, mostrar = 5 }: { itens: ItemRecomendacao[]; mostrar?: number }) {
  const [aberto, setAberto] = useState(false)
  const visiveis = aberto ? itens : itens.slice(0, mostrar)
  const resto = itens.length - visiveis.length
  return (
    <>
      <ul className="divide-y divide-border-subtle">
        {visiveis.map((i) => (
          <Linha key={i.clienteId} item={i} />
        ))}
      </ul>
      {resto > 0 && (
        <button type="button" onClick={() => setAberto(true)} className="w-full border-t border-border-subtle px-4 py-2.5 text-left text-sm font-semibold text-muted hover:text-foreground">
          Ver mais {resto} ▾
        </button>
      )}
    </>
  )
}

function Linha({ item }: { item: ItemRecomendacao }) {
  const [aGravar, iniciar] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  const [aberto, setAberto] = useState<'mensagem' | 'amigo' | null>(null)
  const [mensagem, setMensagem] = useState(item.mensagem)
  const [guardado, setGuardado] = useState<string | null>(null)

  const pedir = (recomendacao: 'pedida' | 'nao_pedir') =>
    iniciar(async () => {
      const r = await registarPedido({ clienteId: item.clienteId, recomendacao })
      setErro('error' in r ? r.error : null)
    })

  function guardarAmigo(form: HTMLFormElement) {
    const f = new FormData(form)
    const nome = String(f.get('nome') ?? '')
    iniciar(async () => {
      const r = await registarAmigo({ clienteId: item.clienteId, nome, telefone: String(f.get('telefone') ?? ''), sabe: f.get('sabe') === 'on' })
      if ('error' in r) return setErro(r.error)
      setErro(null)
      setGuardado(nome.trim())
      setAberto(null)
    })
  }

  return (
    <li className={`px-4 py-3 ${aGravar ? 'opacity-60' : ''}`}>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-56">
          <Link href={`/painel/${item.estudioSlug}/clientes/${item.clienteId}`} className="font-semibold text-foreground hover:underline">
            {item.nome}
          </Link>
          <p className="text-sm text-muted">
            {item.estudioNome} · {item.pedidaEm ? `último pedido a ${item.pedidaEm.slice(8)}/${item.pedidaEm.slice(5, 7)}` : item.motivo}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" className={btn} aria-expanded={aberto === 'mensagem'} onClick={() => setAberto(aberto === 'mensagem' ? null : 'mensagem')}>
            <MessageCircle className="h-3.5 w-3.5" /> Mensagem
          </button>
          <button type="button" className={btn} aria-expanded={aberto === 'amigo'} onClick={() => setAberto(aberto === 'amigo' ? null : 'amigo')}>
            <UserPlus className="h-3.5 w-3.5" /> Deu um contacto
          </button>
          <button type="button" disabled={aGravar} className={btnForte} onClick={() => pedir('pedida')}>
            {item.pedidaEm ? 'Pedi outra vez' : 'Já pedi'}
          </button>
        </div>
      </div>

      {aberto === 'mensagem' && (
        <div className="mt-2 flex flex-col gap-2">
          <textarea aria-label={`Mensagem para ${item.nome}`} rows={4} value={mensagem} onChange={(e) => setMensagem(e.target.value)} className={`${campo} w-full basis-auto`} />
          <div className="flex flex-wrap items-center gap-1.5">
            {item.whatsapp && (
              <a className={btn} target="_blank" rel="noopener noreferrer" href={`https://wa.me/${item.whatsapp}?text=${encodeURIComponent(mensagem)}`}>
                Abrir no WhatsApp
              </a>
            )}
            <button
              type="button"
              disabled={aGravar}
              className="px-2 py-1.5 text-xs text-muted hover:text-foreground"
              onClick={() =>
                confirmar(`Não pedir recomendações a ${item.nome}? Deixa de aparecer nesta lista.`, { botao: 'Não pedir' }).then((ok) => ok && pedir('nao_pedir'))
              }
            >
              Não pedir a esta pessoa
            </button>
          </div>
        </div>
      )}

      {aberto === 'amigo' && (
        <form
          className="mt-2 flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            guardarAmigo(e.currentTarget)
          }}
        >
          <div className="flex flex-wrap gap-2">
            <input name="nome" required aria-label="Nome do amigo" placeholder="Nome do amigo" className={campo} />
            <input name="telefone" required type="tel" inputMode="tel" aria-label="Telemóvel do amigo" placeholder="Telemóvel" className={campo} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" name="sabe" required className="h-4 w-4" /> A pessoa sabe que a vamos contactar
            </label>
            <button type="submit" disabled={aGravar} className={btnForte}>
              Guardar nas leads
            </button>
          </div>
        </form>
      )}
      {guardado && <p role="status" className="mt-1 text-xs text-muted">✓ {guardado} já está nas leads, para contactar hoje.</p>}
      {erro && <p role="alert" className="mt-1 text-xs text-red-600">{erro}</p>}
    </li>
  )
}
