import { createClient } from '@/lib/supabase/server'
import { hojeEmLisboa } from '@/lib/data/hoje'

// Quem já fez check-in no tablet hoje (evento da Agenda → hora de
// chegada). A Agenda aberta num ecrã pergunta isto de minuto a minuto
// para a barra verde aparecer sozinha, sem ser preciso recarregar a
// página. É de propósito uma pergunta pequena (uma só consulta, só o
// dia de hoje): recarregar a Agenda inteira a cada minuto, em todos os
// ecrãs abertos, gastava muito mais servidor. Autenticado — cada conta
// só recebe as presenças que a base de dados lhe deixa ver.
export const dynamic = 'force-dynamic'

export async function GET() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('presencas')
    .select('agenda_evento_id, checkin_em')
    .eq('origem', 'checkin')
    .not('agenda_evento_id', 'is', null)
    .eq('data', hojeEmLisboa())
  if (error) return Response.json({}, { status: 500 })
  const chegadas: Record<string, string | null> = {}
  for (const p of (data ?? []) as { agenda_evento_id: string; checkin_em: string | null }[]) chegadas[p.agenda_evento_id] = p.checkin_em
  return Response.json(chegadas)
}
