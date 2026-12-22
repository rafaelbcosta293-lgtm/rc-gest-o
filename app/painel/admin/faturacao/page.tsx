import { createClient } from '@/lib/supabase/server'
import { areaBloqueada } from '@/lib/data/gate'
import PortaSenha from '@/components/PortaSenha'
import Faturacao, { type ParametrosFaturacao } from '@/components/faturacao/Faturacao'
import { desbloquearAdmin } from '../actions'
import SeparadoresFinancas from '@/components/painel/SeparadoresFinancas'

// A emissão em lote (ação deste ecrã) fala com o ZS Go: dá-lhe margem.
export const maxDuration = 60

// O mesmo ecrã da Coordenação, com os totais do mês (só o dono os vê).
export default async function AdminFaturacaoPage({
  searchParams,
}: {
  searchParams: Promise<ParametrosFaturacao & { erroSenha?: string }>
}) {
  const sp = await searchParams
  const supabase = await createClient()
  if (await areaBloqueada(supabase, 'admin')) {
    return <PortaSenha titulo="Administração — Faturação" destino="/painel/admin/faturacao" action={desbloquearAdmin} erro={sp.erroSenha} />
  }
  return (
    <Faturacao
      supabase={supabase}
      base="/painel/admin/faturacao"
      voltar={{ href: '/painel/admin', rotulo: 'Resumo' }}
      sp={sp}
      mostrarTotais
      ehAdmin
      separadores={<SeparadoresFinancas grupo="faturacao" ativo="mes" estudio={sp.estudio} />}
    />
  )
}
