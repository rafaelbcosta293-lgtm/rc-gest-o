'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { FORM_SELECAO } from './EmitirSelecionadas'

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const nomeMes = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1] ?? m} ${m.slice(0, 4)}`

const campo =
  'rounded-full border border-border-subtle bg-surface px-3 py-1 text-xs font-semibold outline-none focus:border-brand data-[ativo=true]:border-brand data-[ativo=true]:bg-brand/15'

// Filtros da lista "Por validar": mudam o endereço (?metodo=…), a página
// filtra no servidor. "Selecionar todas" marca as caixas das que se veem.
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
  estudios: { slug: string; nome: string }[]
  visiveis: number
  total: number
}) {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()

  const mudar = (chave: string, valor: string) => {
    const q = new URLSearchParams(sp.toString())
    q.delete('ok')
    q.delete('error')
    if (valor) q.set(chave, valor)
    else q.delete(chave)
    router.push(`${pathname}?${q.toString()}`, { scroll: false })
  }
  const filtrado = ['metodo', 'pack', 'mes', 'estudio', 'semnif'].some((k) => sp.get(k))

  const seletor = (chave: string, rotulo: string, opcoes: { valor: string; nome: string }[]) => (
    <select
      aria-label={rotulo}
      value={sp.get(chave) ?? ''}
      data-ativo={!!sp.get(chave)}
      onChange={(e) => mudar(chave, e.target.value)}
      className={campo}
    >
      <option value="">{rotulo}</option>
      {opcoes.map((o) => (
        <option key={o.valor} value={o.valor}>
          {o.nome}
        </option>
      ))}
    </select>
  )

  return (
    <div className="mt-4 flex flex-wrap items-center gap-1.5">
      {seletor('metodo', 'Pagamento: todos', metodos.map((m) => ({ valor: m, nome: m })))}
      {seletor('pack', 'Pack: todos', packs.map((p) => ({ valor: p, nome: p })))}
      {estudios.length > 1 && seletor('estudio', 'Estúdio: todos', estudios.map((e) => ({ valor: e.slug, nome: e.nome })))}
      {seletor('mes', 'Mês: todos', meses.map((m) => ({ valor: m, nome: nomeMes(m) })))}
      <label className={`${campo} inline-flex cursor-pointer items-center gap-1.5`} data-ativo={!!sp.get('semnif')}>
        <input type="checkbox" checked={!!sp.get('semnif')} onChange={(e) => mudar('semnif', e.target.checked ? '1' : '')} className="accent-brand" />
        Sem contribuinte
      </label>
      {filtrado && (
        <button
          type="button"
          onClick={() => {
            const q = new URLSearchParams(sp.toString())
            for (const k of ['metodo', 'pack', 'mes', 'estudio', 'semnif', 'ok', 'error']) q.delete(k)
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
