import { createClient } from '@/lib/supabase/server'
import { areaBloqueada } from '@/lib/data/gate'
import { getEstudios, filtrarPorEstudio } from '@/lib/data/estudios'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { carregarRecomendacoes } from '@/lib/data/recomendacoes'
import PortaSenha from '@/components/PortaSenha'
import EcraRecomendacoes from '@/components/recomendacoes/EcraRecomendacoes'
import { desbloquearCoordenacao } from '../actions'

const CAMINHO = '/painel/coordenacao/recomendacoes'

export default async function RecomendacoesPage({ searchParams }: { searchParams: Promise<{ estudio?: string; erroSenha?: string }> }) {
  const sp = await searchParams
  const supabase = await createClient()
  if (await areaBloqueada(supabase, 'coordenacao')) {
    return <PortaSenha titulo="Coordenação — Recomendações" destino={CAMINHO} action={desbloquearCoordenacao} erro={sp.erroSenha} />
  }
  const todos = await getEstudios(supabase)
  const estudios = filtrarPorEstudio(todos, sp.estudio)
  const dados = await carregarRecomendacoes(supabase, estudios.map((e) => ({ id: e.id, slug: e.slug, nome: e.nome })), hojeEmLisboa())
  return (
    <EcraRecomendacoes
      dados={dados}
      opcoes={[
        ...todos.map((e) => ({ href: `${CAMINHO}?estudio=${e.slug}`, rotulo: e.nome, ativo: sp.estudio === e.slug })),
        { href: CAMINHO, rotulo: 'Os dois', ativo: !sp.estudio },
      ]}
    />
  )
}
