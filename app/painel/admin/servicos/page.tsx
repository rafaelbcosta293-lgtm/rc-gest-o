import Link from '@/components/LinkRapido'
import { createClient } from '@/lib/supabase/server'
import { areaBloqueada } from '@/lib/data/gate'
import { criarPlano } from './actions'
import { desbloquearAdmin } from '../actions'
import PortaSenha from '@/components/PortaSenha'
import SubmitButton from '@/components/SubmitButton'
import TituloSeccao from '@/components/TituloSeccao'
import ListaPlanos from './ListaPlanos'
import SeccaoProdutos, { type CategoriaProduto, type Produto } from './SeccaoProdutos'
import type { Plano } from '@/lib/supabase/database.types'
import { TAXAS } from '@/lib/data/taxas'
import { carregarServicos } from '@/lib/data/servicos'
import { ArrowLeft } from 'lucide-react'
import Ajuda from '@/components/Ajuda'

const inputCls =
  'rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-brand'

export default async function ServicosPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; erroSenha?: string }>
}) {
  const { error, erroSenha } = await searchParams

  const supabase = await createClient()

  if (await areaBloqueada(supabase, 'admin')) {
    return (
      <PortaSenha
        titulo="Administração"
        destino="/painel/admin/servicos"
        action={desbloquearAdmin}
        erro={erroSenha}
      />
    )
  }

  const [
    { data: planosData, error: erroPlanos },
    { data: categoriasProdutoData, error: erroCategoriasProduto },
    { data: produtosData, error: erroProdutos },
  ] = await Promise.all([
    supabase.from('planos').select('*').order('ordem'),
    supabase.from('produto_categorias').select('id, nome, ordem').order('ordem'),
    supabase.from('produtos').select('id, categoria_id, nome, valor, ativo').order('nome'),
  ])

  if (erroPlanos || erroCategoriasProduto || erroProdutos) {
    throw new Error((erroPlanos ?? erroCategoriasProduto ?? erroProdutos)!.message)
  }
  const categoriasProduto = (categoriasProdutoData ?? []) as CategoriaProduto[]
  const produtos = ((produtosData ?? []) as Produto[]).map((p) => ({ ...p, valor: Number(p.valor) }))

  const planos = (planosData ?? []) as Plano[]
  const servicos = await carregarServicos(supabase)

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Link href="/painel/admin" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Administração
      </Link>

      <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground">
        Serviços / Produtos
      </h1>
      

      {error && (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}

      <TituloSeccao cor="teal">Planos e mensalidades</TituloSeccao>
      <Ajuda className="mt-1">
        Cada plano pertence a um serviço — {servicos.map((s) => s.nome).join(', ')}. Os pagamentos ficam no serviço do
        plano, para as métricas de cada serviço não se misturarem. Em &quot;Tipo&quot; escolhe-se se é uma mensalidade
        ou uma taxa (inscrição, seguro, reativação): as taxas aparecem no registo do pagamento, no grupo
        &quot;Taxas&quot;, com o preço daqui. Arrasta pela pega à esquerda para mudar a ordem.
      </Ajuda>
      <ListaPlanos planos={planos} servicos={servicos} />

      <form
        action={criarPlano}
        className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-border-strong p-3"
      >
        <select name="taxa" defaultValue="" title="Tipo" className={`${inputCls} w-36 max-sm:w-full`}>
          <option value="">Mensalidade</option>
          {TAXAS.map((t) => (
            <option key={t.chave} value={t.chave}>
              {t.nome}
            </option>
          ))}
        </select>
        <select name="servico_id" defaultValue={1} title="Serviço do plano" className={`${inputCls} w-44 max-sm:w-full`}>
          {servicos.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nome}
            </option>
          ))}
        </select>
        <input name="nome" required placeholder="Nome (ex.: Seguro · Treino Personalizado)" className={`${inputCls} flex-1 basis-40`} />
        <input
          name="valor"
          type="number"
          step="0.01"
          required
          placeholder="Valor (€)"
          className={`${inputCls} w-24`}
        />
        <input
          name="sessoes_por_semana"
          type="number"
          placeholder="sessões/sem"
          className={`${inputCls} w-28`}
        />
        <SubmitButton
          pendingText="A criar…"
          className="rounded-full bg-brand px-4 py-1.5 text-xs font-bold text-black hover:bg-brand-strong"
        >
          + Plano
        </SubmitButton>
      </form>
      <Ajuda titulo="O que é “Sessões/sem”" className="mt-2">
        &quot;Sessões/sem&quot; é a frequência semanal, não o total do ciclo — ex.: Express/Premium
        4 → 1, 8 → 2, 12 → 3. É o número usado em Pagamentos para calcular a meta de treinos do
        mês. Nas taxas fica vazio.
      </Ajuda>
      <p className="mt-2 text-xs text-muted">Se o plano já foi usado em pagamentos, desmarca &quot;ativo&quot; em vez de eliminar.</p>

      <SeccaoProdutos categorias={categoriasProduto} produtos={produtos} />

    </div>
  )
}
