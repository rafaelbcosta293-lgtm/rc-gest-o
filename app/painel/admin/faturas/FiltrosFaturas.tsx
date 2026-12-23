'use client'

import { useEffect, useRef } from 'react'
import { ChevronDown } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { FORM_SELECAO } from './EmitirSelecionadas'

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const nomeMes = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1] ?? m} ${m.slice(0, 4)}`

const CHAVES = ['metodo', 'pack', 'est', 'mes', 'nif']

type Opcao = { valor: string; nome: string }

// Um filtro com várias opções: abre uma lista com caixas; cada caixa
// muda logo a lista. Nenhuma marcada = todas.
function Multi({ chave, rotulo, opcoes }: { chave: string; rotulo: string; opcoes: Opcao[] }) {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const ref = useRef<HTMLDetailsElement>(null)
  const escolhidos = sp.getAll(chave)

  // Fecha ao tocar fora.
  useEffect(() => {
    const fora = (e: PointerEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) ref.current.open = false
    }
    document.addEventListener('pointerdown', fora)
    return () => document.removeEventListener('pointerdown', fora)
  }, [])

  const mudar = (novos: string[]) => {
    const q = new URLSearchParams(sp.toString())
    q.delete('ok')
    q.delete('error')
    q.delete(chave)
    novos.forEach((v) => q.append(chave, v))
    router.push(`${pathname}?${q.toString()}`, { scroll: false })
  }

  const nomes = opcoes.filter((o) => escolhidos.includes(o.valor)).map((o) => o.nome)
  const resumo = nomes.length === 0 ? 'todos' : nomes.length <= 2 ? nomes.join(', ') : `${nomes.length} escolhidos`

  return (
    <details ref={ref} className="relative">
      <summary
        className={`flex cursor-pointer list-none items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold [&::-webkit-details-marker]:hidden ${
          nomes.length ? 'border-brand bg-brand/15' : 'border-border-subtle bg-surface'
        }`}
      >
        <span className="text-muted">{rotulo}:</span>
        <span className="max-w-[14rem] truncate">{resumo}</span>
        <ChevronDown className="h-3.5 w-3.5 text-muted" />
      </summary>
      <div className="absolute left-0 z-30 mt-1 max-h-80 min-w-[12rem] overflow-y-auto rounded-xl border border-border-subtle bg-surface p-1.5 shadow-card">
        {opcoes.map((o) => (
          <label key={o.valor} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-black/5">
            <input
              type="checkbox"
              checked={escolhidos.includes(o.valor)}
              onChange={(e) => mudar(e.target.checked ? [...escolhidos, o.valor] : escolhidos.filter((v) => v !== o.valor))}
              className="accent-brand"
            />
            {o.nome}
          </label>
        ))}
        {nomes.length > 0 && (
          <button type="button" onClick={() => mudar([])} className="mt-1 w-full rounded-lg px-2 py-1 text-left text-xs font-semibold text-muted hover:text-foreground">
            Mostrar todos
          </button>
        )}
      </div>
    </details>
  )
}

// Filtros da lista "Por validar": mudam o endereço, a página filtra no
// servidor. "Selecionar todas" marca as caixas das faturas à vista.
export default function FiltrosFaturas({
  metodos,
  packs,
  meses,
  estudios,
  visiveis,
  total,
}: {
  metodos: string[]
  packs: string[]
  meses: string[]
  estudios: { id: number; nome: string }[]
  visiveis: number
  total: number
}) {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const filtrado = CHAVES.some((k) => sp.getAll(k).length > 0)

  return (
    <div className="mt-4 flex flex-wrap items-center gap-1.5">
      <Multi chave="metodo" rotulo="Pagamento" opcoes={metodos.map((m) => ({ valor: m, nome: m }))} />
      <Multi chave="pack" rotulo="Pack" opcoes={packs.map((p) => ({ valor: p, nome: p }))} />
      {estudios.length > 1 && <Multi chave="est" rotulo="Estúdio" opcoes={estudios.map((e) => ({ valor: String(e.id), nome: e.nome }))} />}
      <Multi chave="mes" rotulo="Mês" opcoes={meses.map((m) => ({ valor: m, nome: nomeMes(m) }))} />
      <Multi
        chave="nif"
        rotulo="Contribuinte"
        opcoes={[
          { valor: 'com', nome: 'Com contribuinte' },
          { valor: 'sem', nome: 'Sem contribuinte' },
        ]}
      />
      {filtrado && (
        <button
          type="button"
          onClick={() => {
            const q = new URLSearchParams(sp.toString())
            for (const k of [...CHAVES, 'ok', 'error']) q.delete(k)
            router.push(`${pathname}?${q.toString()}`, { scroll: false })
          }}
          className="px-2 text-xs font-semibold text-muted underline hover:text-foreground"
        >
          Limpar filtros
        </button>
      )}
      <span className="ml-auto flex items-center gap-2 text-xs text-muted">
        {filtrado ? `${visiveis} de ${total}` : `${total}`}
        {visiveis > 0 && (
          <button
            type="button"
            onClick={() => {
              document.querySelectorAll<HTMLInputElement>(`input[form="${FORM_SELECAO}"]`).forEach((c) => (c.checked = true))
              document.dispatchEvent(new Event('change'))
            }}
            className="rounded-full border border-border-subtle px-2.5 py-1 font-semibold text-foreground hover:border-brand"
          >
            Selecionar todas
          </button>
        )}
      </span>
    </div>
  )
}
