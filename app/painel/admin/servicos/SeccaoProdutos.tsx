import { X } from 'lucide-react'
import SubmitButton from '@/components/SubmitButton'
import LinhaForm from './LinhaForm'
import { GRELHA_PRODUTOS, celula } from './estilos'
import ConfirmarAcao from '@/components/ConfirmarAcao'
import TituloSeccao from '@/components/TituloSeccao'
import {
  apagarCategoriaProduto,
  apagarProduto,
  atualizarProduto,
  criarCategoriaProduto,
  criarProduto,
  renomearCategoriaProduto,
} from './actions'

export type CategoriaProduto = { id: number; nome: string; ordem: number }
export type Produto = { id: string; categoria_id: number; nome: string; valor: number; ativo: boolean }


function SelectCategoria({ categorias, valor }: { categorias: CategoriaProduto[]; valor?: number }) {
  return (
    <select name="categoria_id" required defaultValue={valor ?? ''} aria-label="Categoria" className={celula}>
      {valor === undefined && <option value="">Categoria…</option>}
      {categorias.map((c) => (
        <option key={c.id} value={c.id}>
          {c.nome}
        </option>
      ))}
    </select>
  )
}

// Produtos à venda no estúdio (bar, merchandising…), numa só lista
// compacta, com a categoria como separador. Mesmo aspeto dos planos.
export default function SeccaoProdutos({ categorias, produtos }: { categorias: CategoriaProduto[]; produtos: Produto[] }) {
  return (
    <section id="produtos" className="scroll-mt-24">
      <TituloSeccao cor="laranja">Produtos</TituloSeccao>

      <div className="mt-2 overflow-hidden rounded-2xl border border-border-subtle bg-surface">
        <div className={`${GRELHA_PRODUTOS} border-b border-border-subtle px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted max-md:hidden`}>
          <span className="px-2">Nome</span>
          <span className="px-2">Categoria</span>
          <span className="px-2 text-right">Preço €</span>
          <span className="text-center">Ativo</span>
          <span />
          <span />
        </div>
        {categorias.map((c) => {
          const doGrupo = produtos.filter((p) => p.categoria_id === c.id)
          return (
            <div key={c.id}>
              <div className="flex items-center gap-2 border-b border-border-subtle bg-black/[.025] px-2 py-1 dark:bg-white/[.03]">
                <form action={renomearCategoriaProduto} className="flex flex-1 items-center gap-1">
                  <input type="hidden" name="id" value={c.id} />
                  <input
                    name="nome"
                    required
                    defaultValue={c.nome}
                    aria-label="Nome da categoria"
                    title="Escreva para mudar o nome e carregue em Enter"
                    className={`${celula} max-w-60 text-xs font-bold uppercase tracking-wide`}
                  />
                </form>
                <span className="text-xs text-muted">{doGrupo.length}</span>
                {doGrupo.length === 0 && (
                  <ConfirmarAcao action={apagarCategoriaProduto} confirmacao={`Eliminar a categoria "${c.nome}"?`}>
                    <input type="hidden" name="id" value={c.id} />
                    <button type="submit" aria-label="Eliminar categoria" className="rounded-full p-1 text-zinc-500 hover:bg-red-500/10 hover:text-red-600">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </ConfirmarAcao>
                )}
              </div>
              {doGrupo.map((p) => (
                <div
                  key={`${p.id}|${p.nome}|${p.categoria_id}|${p.valor}|${p.ativo}`}
                  className={`${GRELHA_PRODUTOS} border-b border-border-subtle px-2 py-px hover:bg-brand/[.04] max-md:py-2 ${p.ativo ? '' : 'text-muted'}`}
                >
                  <LinhaForm action={atualizarProduto}>
                    <input type="hidden" name="id" value={p.id} />
                    <input name="nome" required defaultValue={p.nome} aria-label="Nome" className={`${celula} font-medium`} />
                    <SelectCategoria categorias={categorias} valor={p.categoria_id} />
                    <input
                      name="valor"
                      inputMode="decimal"
                      required
                      defaultValue={String(p.valor).replace('.', ',')}
                      aria-label="Preço em euros"
                      className={`${celula} text-right tabular-nums`}
                    />
                    <label className="flex justify-center">
                      <input type="checkbox" name="ativo" defaultChecked={p.ativo} aria-label="Ativo" className="h-4 w-4 accent-[var(--brand)]" />
                    </label>
                  </LinhaForm>
                  <ConfirmarAcao action={apagarProduto} className="flex justify-center" confirmacao={`Eliminar o produto "${p.nome}"?`}>
                    <input type="hidden" name="id" value={p.id} />
                    <button type="submit" aria-label="Eliminar produto" className="rounded-full p-1 text-zinc-500 hover:bg-red-500/10 hover:text-red-600 dark:text-zinc-400">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </ConfirmarAcao>
                </div>
              ))}
            </div>
          )
        })}
      </div>

      <form action={criarProduto} className={`${GRELHA_PRODUTOS} mt-2 rounded-2xl border border-dashed border-border-strong px-2 py-1.5`}>
        <input name="nome" required placeholder="Nome do produto novo" aria-label="Nome" className={celula} />
        <SelectCategoria categorias={categorias} />
        <input name="valor" inputMode="decimal" required placeholder="€" aria-label="Preço em euros" className={`${celula} text-right`} />
        <span />
        <SubmitButton pendingText="…" className="whitespace-nowrap rounded-full bg-brand px-3 py-1 text-xs font-bold text-black hover:bg-brand-strong">
          + Produto
        </SubmitButton>
      </form>

      <form action={criarCategoriaProduto} className="mt-2 flex max-w-md items-center gap-2">
        <input name="nome" required placeholder="Nova categoria (ex.: Suplementos)" aria-label="Nova categoria" className={`${celula} border-border-subtle`} />
        <SubmitButton pendingText="…" className="whitespace-nowrap rounded-full border border-border-strong px-3 py-1 text-xs font-bold hover:bg-brand/[.08]">
          + Categoria
        </SubmitButton>
      </form>
    </section>
  )
}
