import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug } from '@/lib/data/estudios'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { diasDaSemana, inicioDaSemana } from '@/lib/data/horarios'
import { carregarServicos } from '@/lib/data/servicos'
import { carregarClientesDoServico, carregarOcupacaoSemana, emAtraso, resumir, semAulaMarcada } from '@/lib/data/gestaoServicoGrupo'
import ConteudoAulas, { type ParamsAulas } from './ConteudoAulas'
import GestaoServico, { ResumoFaixa } from './GestaoServico'
import { estadoPlanoDoMes, inicioDoMes, type EstadoPlanoMes, type PlanoResumo } from '@/lib/data/planoDoMes'

// A página de um serviço de grupo (Treino Acompanhado ou Pilates), tudo
// isolado: números, pagamentos em atraso, quem não tem aulas marcadas,
// os clientes do serviço, e por baixo as aulas da semana e o horário só
// deste serviço.
export default async function PaginaServicoGrupo({
  slug,
  chave,
  sp,
}: {
  slug: string
  chave: string
  sp: ParamsAulas & { inativos?: string }
}) {
  const supabase = await createClient()
  const [estudio, servicos] = await Promise.all([getEstudioPorSlug(supabase, slug), carregarServicos(supabase)])
  const servico = servicos.find((s) => s.chave === chave)
  if (!estudio || !servico) notFound()

  const hoje = hojeEmLisboa()
  const dias = diasDaSemana(inicioDaSemana(hoje))
  const [clientes, ocupacao] = await Promise.all([
    carregarClientesDoServico(supabase, estudio.id, servico.id, hoje),
    carregarOcupacaoSemana(supabase, estudio.id, servico.id, dias[0], dias[6]),
  ])
  // Treino Acompanhado: o plano do mês de cada cliente na app do cliente.
  const planosDoMes: Record<string, EstadoPlanoMes> = {}
  if (chave === 'acompanhado' && clientes.length > 0) {
    const { data } = await supabase
      .from('sessoes')
      .select('id, cliente_id, data, na_app, agenda_evento_id')
      .in('cliente_id', clientes.map((c) => c.clienteId))
      .or(`na_app.eq.true,data.gte.${inicioDoMes(hoje)}`)
      .limit(5000)
    const porCliente = new Map<string, PlanoResumo[]>()
    for (const p of (data ?? []) as (PlanoResumo & { cliente_id: string })[]) porCliente.set(p.cliente_id, [...(porCliente.get(p.cliente_id) ?? []), p])
    for (const c of clientes) planosDoMes[c.clienteId] = estadoPlanoDoMes(porCliente.get(c.clienteId) ?? [], hoje)
  }
  const basePath = `/painel/${slug}/${chave}`
  const mostrarInativos = sp.inativos === '1'
  const qs = new URLSearchParams()
  if (sp.data) qs.set('data', sp.data)
  qs.set('vista', 'clientes')
  if (!mostrarInativos) qs.set('inativos', '1')
  const hrefInativos = `${basePath}${qs.toString() ? `?${qs}` : ''}`

  return (
    <ConteudoAulas
      slug={slug}
      sp={sp}
      basePath={basePath}
      titulo={servico.nome}
      servicoFixo={servico.id}
      resumo={<ResumoFaixa resumo={resumir(clientes, hoje, ocupacao)} hrefClientes={`${basePath}?vista=clientes`} />}
      alertasClientes={clientes.filter((c) => emAtraso(c) || semAulaMarcada(c, hoje)).length}
      clientes={
        <GestaoServico
          slug={slug}
          servicoNome={servico.nome}
          clientes={clientes}
          hoje={hoje}
          mostrarInativos={mostrarInativos}
          hrefInativos={hrefInativos}
          comPlano={chave === 'acompanhado'}
          planosDoMes={planosDoMes}
        />
      }
    />
  )
}
