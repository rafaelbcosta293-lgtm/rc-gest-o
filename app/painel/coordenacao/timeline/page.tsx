import { AlertCircle, ChevronDown, Flag, Plus, Trash2 } from 'lucide-react'
import CabecalhoPagina from '@/components/painel/CabecalhoPagina'
import { createClient } from '@/lib/supabase/server'
import { getEstudios } from '@/lib/data/estudios'
import { areaBloqueada } from '@/lib/data/gate'
import { desbloquearCoordenacao } from '../actions'
import { fmt } from '@/lib/data/presencas'
import { somarDias } from '@/lib/data/horarios'
import { COR } from '@/lib/data/coresGrafico'
import { criarMarco, apagarMarco } from './actions'
import ConfirmarAcao from '@/components/ConfirmarAcao'
import PortaSenha from '@/components/PortaSenha'
import GraficoFinanceiro from '@/components/GraficoFinanceiro'
import CriarMarcoForm from './CriarMarcoForm'
import type { MarcoEmpresa, KpiSnapshotDiario } from '@/lib/supabase/database.types'
import { hojeEmLisboa } from '@/lib/data/hoje'

const DIAS_HISTORICO = 60

export default async function TimelineEmpresaPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; erroSenha?: string }>
}) {
  const { error, erroSenha } = await searchParams

  const supabase = await createClient()

  if (await areaBloqueada(supabase, 'coordenacao')) {
    return (
      <PortaSenha
        titulo="Coordenação — Timeline"
        destino="/painel/coordenacao/timeline"
        action={desbloquearCoordenacao}
        erro={erroSenha}
      />
    )
  }

  const estudios = await getEstudios(supabase)
  const hoje = hojeEmLisboa()
  const inicioHistorico = somarDias(hoje, -DIAS_HISTORICO)

  const [{ data: marcosData, error: erroMarcos }, { data: snapshotsData, error: erroSnapshots }] =
    await Promise.all([
      supabase.from('marcos_empresa').select('*').order('data', { ascending: false }),
      supabase.from('kpi_snapshots_daily').select('*').gte('data', inicioHistorico).order('data', { ascending: true }),
    ])

  if (erroMarcos) throw new Error(erroMarcos.message)
  if (erroSnapshots) throw new Error(erroSnapshots.message)

  const marcos = (marcosData ?? []) as MarcoEmpresa[]
  const snapshots = (snapshotsData ?? []) as KpiSnapshotDiario[]

  const diasComDados = Array.from(new Set(snapshots.map((s) => s.data))).sort()
  const leadsNovasPorDia = diasComDados.map((d) =>
    snapshots.filter((s) => s.data === d).reduce((soma, s) => soma + (Number(s.metricas.leads_novas) || 0), 0)
  )
  const vendasPorDia = diasComDados.map((d) =>
    snapshots.filter((s) => s.data === d).reduce((soma, s) => soma + (Number(s.metricas.vendas) || 0), 0)
  )

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <CabecalhoPagina
        titulo="Timeline da empresa"
        voltar={{ href: '/painel/coordenacao', rotulo: 'Resumo' }}
        dados={estudios.map((e) => e.nome).join(' + ')}
      />

      {error && (
        <p role="alert" className="aviso aviso-erro mt-4">
          <AlertCircle aria-hidden />
          {error}
        </p>
      )}

      <section className="mt-6">
        <h2 className="rotulo-seccao">
          Leads novas e vendas por dia · últimos {DIAS_HISTORICO} dias
        </h2>
        <div className="cartao mt-3">
          {diasComDados.length === 0 ? (
            <p className="vazio">Ainda sem histórico: começa a acumular a partir de hoje.</p>
          ) : (
            <GraficoFinanceiro
              rotulos={diasComDados.map((d) => fmt(d))}
              rotulosCurtos={diasComDados.map((d) => d.slice(8, 10))}
              formato="num"
              altura={220}
              linhas={[
                { nome: 'Leads novas', cor: COR.safira, valores: leadsNovasPorDia },
                { nome: 'Vendas', cor: COR.esmeralda, valores: vendasPorDia },
              ]}
            />
          )}
        </div>
      </section>

      <details className="abre-suave group mt-8 rounded-2xl border border-dashed border-border-strong px-3.5 py-3 sm:px-4">
        <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
          <Plus className="h-4 w-4" aria-hidden /> Adicionar marco
          <ChevronDown className="ml-auto h-4 w-4 text-muted transition-transform duration-200 group-open:rotate-180" aria-hidden />
        </summary>
        <CriarMarcoForm hoje={hoje} estudios={estudios} action={criarMarco} />
      </details>

      <section className="mt-8">
        <h2 className="rotulo-seccao">Marcos ({marcos.length})</h2>
        <div className="mt-3 flex flex-col gap-2">
          {marcos.length === 0 && (
            <p className="vazio">
              <Flag aria-hidden />
              Ainda não há marcos registados.
            </p>
          )}
          {marcos.map((m) => {
            const estudio = estudios.find((e) => e.id === m.estudio_id)
            return (
              <div
                key={m.id}
                className="cartao cartao-compacto flex items-start justify-between gap-3 text-sm"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted tabular-nums">
                    <span>{fmt(m.data)}</span>
                    <span>· {m.tipo}</span>
                    <span>· {estudio ? estudio.nome : 'Ambos'}</span>
                  </div>
                  <p className="mt-1 font-medium text-foreground">{m.titulo}</p>
                  {m.descricao && <p className="mt-0.5 text-xs text-muted">{m.descricao}</p>}
                </div>
                <ConfirmarAcao
                  action={apagarMarco}
                  confirmacao={`Tens a certeza que queres apagar o marco "${m.titulo}"?`}
                >
                  <input type="hidden" name="id" value={m.id} />
                  <button type="submit" aria-label={`Apagar o marco «${m.titulo}»`} className="botao-icone botao-icone-perigo">
                    <Trash2 aria-hidden />
                  </button>
                </ConfirmarAcao>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
