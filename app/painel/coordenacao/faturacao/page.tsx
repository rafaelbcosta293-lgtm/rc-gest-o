import { createClient } from '@/lib/supabase/server'
import { areaBloqueada } from '@/lib/data/gate'
import { getSessaoAtual } from '@/lib/data/sessao'
import { podeAcederAdmin } from '@/lib/data/acessos'
import PortaSenha from '@/components/PortaSenha'
import Faturacao, { type ParametrosFaturacao } from '@/components/faturacao/Faturacao'
import { desbloquearCoordenacao } from '../actions'

// A emissão em lote (ação deste ecrã) fala com o ZS Go: dá-lhe margem.
export const maxDuration = 60

export default async function CoordenacaoFaturacaoPage({
  searchParams,
}: {
  searchParams: Promise<ParametrosFaturacao & { erroSenha?: string }>
}) {
  const sp = await searchParams
  const supabase = await createClient()
  if (await areaBloqueada(supabase, 'coordenacao')) {
    return (
      <PortaSenha titulo="Coordenação — Faturação" destino="/painel/coordenacao/faturacao" action={desbloquearCoordenacao} erro={sp.erroSenha} />
    )
  }
  const sessao = await getSessaoAtual()
  return (
    <Faturacao
      supabase={supabase}
      base="/painel/coordenacao/faturacao"
      voltar={{ href: '/painel/coordenacao', rotulo: 'Resumo' }}
      sp={sp}
      mostrarTotais={false}
      podeEmitir={false}
      ehAdmin={podeAcederAdmin(sessao.email)}
    />
  )
}
