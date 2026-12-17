'use client'

import Link from '@/components/LinkRapido'
import { useState, useTransition } from 'react'
import { Check, Copy } from 'lucide-react'
import type { ItemLeadsDoDia } from '@/lib/data/leadsDoDia'
import {
  darLeadComoPerdida,
  passarAInstrutor,
  registarContactoDoDia,
  registarExperimental,
  type ComoFoi,
} from '@/app/painel/coordenacao/leads-do-dia/actions'
import { confirmar } from '@/components/confirmar'

type Pessoa = { id: string; nome: string }

const btn =
  'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border-strong bg-surface px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-foreground/[.05] disabled:opacity-50'
const btnForte = 'inline-flex items-center whitespace-nowrap rounded-full bg-brand px-3 py-1.5 text-xs font-bold text-black hover:bg-brand-strong disabled:opacity-50'

// Um grupo de ações: mostra as primeiras e recolhe o resto em "Ver mais".
export function GrupoLeads({
  itens,
  equipaPorEstudio,
  tituloAcao,
  mostrar = 3,
}: {
  itens: ItemLeadsDoDia[]
  equipaPorEstudio: Record<number, Pessoa[]>
  tituloAcao: string
  mostrar?: number
}) {
  const [aberto, setAberto] = useState(false)
  const visiveis = aberto ? itens : itens.slice(0, mostrar)
  const resto = itens.length - visiveis.length
  return (
    <>
      <ul className="divide-y divide-border-subtle">
        {visiveis.map((item, i) => (
          <LinhaLead key={item.leadId} item={item} equipa={equipaPorEstudio[item.estudioId] ?? []} tituloAcao={tituloAcao} mensagemAberta={i === 0} />
        ))}
      </ul>
      {resto > 0 && (
        <button type="button" onClick={() => setAberto(true)} className="w-full border-t border-border-subtle px-4 py-2.5 text-left text-sm font-semibold text-muted hover:text-foreground">
          Ver mais {resto} ▾
          <span className="font-normal">
            {' '}
            ({itens
              .slice(mostrar, mostrar + 3)
              .map((x) => x.nome)
              .join(', ')}
            {resto > 3 ? '…' : ''})
          </span>
        </button>
      )}
    </>
  )
}

function LinhaLead({ item, equipa, tituloAcao, mensagemAberta }: { item: ItemLeadsDoDia; equipa: Pessoa[]; tituloAcao: string; mensagemAberta: boolean }) {
  const [aGravar, iniciar] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  const [copiada, setCopiada] = useState(false)
  const [verMensagem, setVerMensagem] = useState(mensagemAberta)

  const correr = (f: () => Promise<{ ok: true } | { error: string }>) =>
    iniciar(async () => {
      const r = await f()
      setErro('error' in r ? r.error : null)
    })

  async function copiar() {
    if (!item.mensagem) return
    try {
      await navigator.clipboard.writeText(item.mensagem)
      setCopiada(true)
      setTimeout(() => setCopiada(false), 2000)
    } catch {
      setVerMensagem(true)
      setErro('Não deu para copiar: selecione o texto da mensagem.')
    }
  }

  const fichaHref = `/painel/${item.estudioSlug}/leads/${item.leadId}`

  return (
    <li className={`px-4 py-3 ${aGravar ? 'opacity-60' : ''}`}>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-56">
          <p className="flex flex-wrap items-center gap-2 font-semibold text-foreground">
            <Link href={fichaHref} className="hover:underline">
              {item.nome}
            </Link>
            {item.temperatura === 'Quente' && <span className="rounded-md bg-brand/30 px-1.5 py-0.5 text-xs font-semibold text-foreground">Quente</span>}
          </p>
          <p className="text-sm text-muted">
            {item.estudioNome} · {item.motivo}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {item.passadaA ? (
            <span className="rounded-full bg-foreground/[.06] px-3 py-1.5 text-xs text-muted">
              {item.passadaA.feita ? '✓ Feito por ' : 'Passado a '}
              {item.passadaA.nome} · {item.passadaA.hora}
            </span>
          ) : item.acao === 'registar' ? (
            <>
              <button type="button" disabled={aGravar} className={btn} onClick={() => correr(() => registarExperimental({ leadId: item.leadId, estudioSlug: item.estudioSlug, veio: true }))}>
                Veio
              </button>
              <button
                type="button"
                disabled={aGravar}
                className={btn}
                onClick={() => {
                  confirmar(`${item.nome} faltou à experimental? As sessões que ficaram marcadas são desmarcadas na Agenda.`, { botao: 'Faltou' }).then(
                    (ok) => ok && correr(() => registarExperimental({ leadId: item.leadId, estudioSlug: item.estudioSlug, veio: false }))
                  )
                }}
              >
                Faltou
              </button>
              <Link href={fichaHref} className={btn}>
                Abrir a lead
              </Link>
            </>
          ) : (
            <>
              {item.mensagem && (
                <button type="button" onClick={copiar} className={btn}>
                  {copiada ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiada ? 'Copiada' : 'Copiar mensagem'}
                </button>
              )}
              {item.acao === 'ultima' ? (
                <button
                  type="button"
                  disabled={aGravar}
                  className={btn}
                  onClick={() => {
                    confirmar(`Dar ${item.nome} como perdida? Sai das listas de leads a tratar.`, { botao: 'Dar como perdida', perigo: true }).then(
                      (ok) => ok && correr(() => darLeadComoPerdida({ leadId: item.leadId, estudioSlug: item.estudioSlug }))
                    )
                  }}
                >
                  Dar como perdida
                </button>
              ) : (
                <select
                  aria-label={`Passar ${item.nome} a um instrutor`}
                  disabled={aGravar || equipa.length === 0}
                  value=""
                  onChange={async (e) => {
                    const pessoa = equipa.find((p) => p.id === e.target.value)
                    if (!pessoa) return
                    if (!(await confirmar(`Passar ${item.nome} a ${pessoa.nome}? Fica como tarefa dele para hoje, com a mensagem pronta.`, { botao: 'Passar' }))) return
                    correr(() =>
                      passarAInstrutor({
                        leadId: item.leadId,
                        estudioId: item.estudioId,
                        estudioSlug: item.estudioSlug,
                        nome: item.nome,
                        acao: tituloAcao,
                        motivo: `${item.estudioNome} · ${item.motivo}`,
                        mensagem: item.mensagem,
                        responsavelId: pessoa.id,
                      })
                    )
                  }}
                  className={`${btn} w-auto appearance-none pr-3`}
                >
                  <option value="">Passar a… ▾</option>
                  {equipa.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome}
                    </option>
                  ))}
                </select>
              )}
              <select
                aria-label={`Registar o contacto com ${item.nome}`}
                disabled={aGravar}
                value=""
                onChange={(e) => {
                  const como = e.target.value as ComoFoi
                  if (como) correr(() => registarContactoDoDia({ leadId: item.leadId, estudioSlug: item.estudioSlug, como }))
                }}
                className={`${btnForte} w-auto appearance-none`}
              >
                <option value="">Feito ▾</option>
                <option value="mensagem">Mensagem enviada</option>
                <option value="atendeu">Liguei e falámos</option>
                <option value="nao_atendeu">Liguei e não atendeu</option>
              </select>
            </>
          )}
        </div>
      </div>

      {item.mensagem && !item.passadaA && (
        verMensagem ? (
          <p className="mt-2 select-all rounded-xl border border-border-subtle bg-foreground/[.03] px-3 py-2 text-sm text-foreground/85">{item.mensagem}</p>
        ) : (
          <button type="button" onClick={() => setVerMensagem(true)} className="mt-1 text-xs text-muted hover:text-foreground">
            Ver a mensagem
          </button>
        )
      )}
      {erro && <p className="mt-1 text-xs text-red-600">{erro}</p>}
    </li>
  )
}
