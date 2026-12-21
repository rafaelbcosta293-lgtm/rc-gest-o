import { createClient } from '@/lib/supabase/server'
import { areaBloqueada } from '@/lib/data/gate'
import { getEstudios } from '@/lib/data/estudios'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { calendarioAnual, resumoFeriasDoAno, type EstadoFerias, type PedidoDoAno } from '@/lib/data/calendarioAnual'
import PortaSenha from '@/components/PortaSenha'
import { desbloquearAdmin } from '../actions'
import VistaFeriasEFecho from './VistaFeriasEFecho'

const ROTA = '/painel/admin/ferias'

type LinhaPedido = { perfil_id: string; estado: EstadoFerias; dias: string[]; perfil: { nome: string | null } | null }

export default async function FeriasEFechoPage({
  searchParams,
}: {
  searchParams: Promise<{ ano?: string; estudio?: string; erroSenha?: string }>
}) {
  const sp = await searchParams
  const supabase = await createClient()

  if (await areaBloqueada(supabase, 'admin')) {
    return <PortaSenha titulo="Administração — Férias e fecho" destino={ROTA} action={desbloquearAdmin} erro={sp.erroSenha} />
  }

  const hoje = hojeEmLisboa()
  const ano = /^\d{4}$/.test(sp.ano ?? '') ? Number(sp.ano) : Number(hoje.slice(0, 4))
  const estudios = await getEstudios(supabase)
  const estudio = estudios.find((e) => e.slug === sp.estudio) ?? estudios[0]
  const outro = estudios.find((e) => e.id !== estudio.id) ?? null

  const [
    { data: pedidosData, error: erroPedidos },
    { data: fechadosData, error: erroFechados },
    { data: eventosData, error: erroEventos },
  ] = await Promise.all([
    supabase
      .from('pedidos_ferias')
      .select('perfil_id, estado, dias, perfil:perfis!perfil_id(nome)')
      .eq('estudio_id', estudio.id)
      .in('estado', ['Aprovado', 'Pendente'])
      .in('ano', [ano - 1, ano, ano + 1]),
    supabase.from('dias_fechados').select('estudio_id, data, motivo').gte('data', `${ano}-01-01`).lte('data', `${ano}-12-31`),
    supabase
      .from('eventos_estudio')
      .select('data, titulo')
      .eq('estudio_id', estudio.id)
      .gte('data', `${ano}-01-01`)
      .lte('data', `${ano}-12-31`)
      .order('titulo'),
  ])
  if (erroPedidos) throw new Error(erroPedidos.message)
  if (erroFechados) throw new Error(erroFechados.message)
  if (erroEventos) throw new Error(erroEventos.message)
  const eventos: Record<string, string[]> = {}
  for (const e of eventosData ?? []) (eventos[e.data as string] ??= []).push(e.titulo as string)

  const pedidos: PedidoDoAno[] = ((pedidosData ?? []) as unknown as LinhaPedido[]).map((p) => ({
    perfil_id: p.perfil_id,
    nome: p.perfil?.nome?.trim() || '—',
    estado: p.estado,
    dias: p.dias ?? [],
  }))
  const fechados: Record<string, string> = {}
  const fechadosOutro: Record<string, string> = {}
  for (const f of fechadosData ?? []) {
    const motivo = (f.motivo as string | null) ?? 'Estúdio fechado'
    if (f.estudio_id === estudio.id) fechados[f.data as string] = motivo
    else if (outro && f.estudio_id === outro.id) fechadosOutro[f.data as string] = motivo
  }

  const meses = calendarioAnual({ ano, slug: estudio.slug, fechados, pedidos, eventos })
  const resumo = resumoFeriasDoAno(pedidos, ano, estudio.slug)

  return (
    <VistaFeriasEFecho
      ano={ano}
      hoje={hoje}
      estudios={estudios}
      estudio={estudio}
      outro={outro}
      meses={meses}
      resumo={resumo}
      fechadosOutro={fechadosOutro}
    />
  )
}
