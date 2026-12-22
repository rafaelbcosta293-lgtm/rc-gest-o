import { CabecalhoDefinicoes, ListaDefinicoes } from '@/components/ListaDefinicoes'
import CampoZsgo from '@/components/faturacao/CampoZsgo'
import { CHAVES_ZSGO } from '@/lib/data/configZsgo'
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
import { Plus } from 'lucide-react'
import { GRELHA, celula } from './estilos'
import Ajuda from '@/components/Ajuda'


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
    { data: zsgoData },
  ] = await Promise.all([
    supabase.from('planos').select('*').order('ordem'),
    supabase.from('produto_categorias').select('id, nome, ordem').order('ordem'),
    supabase.from('produtos').select('id, categoria_id, nome, valor, ativo').order('nome'),
    supabase.from('config').select('chave, valor').like('chave', 'zsgo_produto_%'),
  ])

  if (erroPlanos || erroCategoriasProduto || erroProdutos) {
    throw new Error((erroPlanos ?? erroCategoriasProduto ?? erroProdutos)!.message)
  }
  const categoriasProduto = (categoriasProdutoData ?? []) as CategoriaProduto[]
  const produtos = ((produtosData ?? []) as Produto[]).map((p) => ({ ...p, valor: Number(p.valor) }))

  const planos = (planosData ?? []) as Plano[]
  const servicos = await carregarServicos(supabase)
  const codigoZsgo = new Map((zsgoData ?? []).map((c) => [c.chave as string, ((c.valor as string | null) ?? '').trim()]))

  return (
    <div className="definicoes-densas mx-auto max-w-5xl px-4 py-5">
      <CabecalhoDefinicoes titulo="Serviços / Produtos" />

      {error && (
        <p className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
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
        className={`${GRELHA} mt-2 rounded-2xl border border-dashed border-border-strong px-2 py-1.5`}
      >
        <span className="flex justify-center text-muted max-md:hidden">
          <Plus className="h-4 w-4" />
        </span>
        <select name="taxa" defaultValue="" aria-label="Tipo" className={celula}>
          <option value="">Mensalidade</option>
          {TAXAS.map((t) => (
            <option key={t.chave} value={t.chave}>
              {t.nome}
            </option>
          ))}
        </select>
        <select name="servico_id" defaultValue={1} aria-label="Serviço do plano" className={celula}>
          {servicos.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nome}
            </option>
          ))}
        </select>
        <input name="nome" required placeholder="Nome do plano novo" aria-label="Nome" className={celula} />
        <input name="valor" type="number" step="0.01" required placeholder="€" aria-label="Valor em euros" className={`${celula} text-right`} />
        <input name="sessoes_por_semana" type="number" placeholder="—" aria-label="Sessões por semana" className={`${celula} text-right`} />
        <span />
        <SubmitButton
          pendingText="…"
          className="col-span-2 whitespace-nowrap rounded-full bg-brand px-3 py-1 text-xs font-bold text-black hover:bg-brand-strong md:col-span-1"
        >
          + Plano
        </SubmitButton>
      </form>
      <Ajuda titulo="Ses./sem e eliminar" className="mt-2">
        &quot;Ses./sem&quot; é a frequência semanal, não o total do ciclo — ex.: Express/Premium 4 → 1, 8 → 2, 12 → 3. É o
        número usado em Pagamentos para calcular a meta de treinos do mês. Nas taxas fica vazio. Se o plano já foi usado em
        pagamentos, desmarque &quot;Ativo&quot; em vez de eliminar. O &quot;Guardar&quot; aparece na linha quando se muda
        alguma coisa.
      </Ajuda>

      {/* O código de cada mensalidade e taxa no ZS Go, junto do que se
          vende (pedido do Rafael, 22 dez 2026; antes estava em Acessos). */}
      <section id="zsgo" className="scroll-mt-20">
        <TituloSeccao cor="roxo">Códigos nas faturas (ZS Go)</TituloSeccao>
        <Ajuda className="mt-1">
          O código de cada artigo no ZS Go, o programa das faturas: é com ele que a fatura sai com o artigo certo. Um
          código serve para todos os planos desse serviço. Copia-o da lista de artigos do ZS Go tal e qual. Enquanto um
          código estiver por preencher, as faturas desse serviço ficam com &quot;Rever&quot; e não saem em lote. Os
          códigos das formas de pagamento estão em Acessos.
        </Ajuda>
        <ListaDefinicoes className="!mt-1.5">
          {CHAVES_ZSGO.filter((c) => c.grupo === 'artigos').map((c) => (
            <CampoZsgo key={c.chave} chave={c.chave} label={c.label} valor={codigoZsgo.get(c.chave) ?? ''} destino="/painel/admin/servicos" />
          ))}
        </ListaDefinicoes>
      </section>

      <SeccaoProdutos categorias={categoriasProduto} produtos={produtos} />

    </div>
  )
}
