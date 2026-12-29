import { createClient } from '@/lib/supabase/server'
import { getEstudios } from '@/lib/data/estudios'
import { fmt, MESES, DIAS_SEMANA, diasDoMes, offsetPrimeiroDia } from '@/lib/data/presencas'
import { somarDias, inicioDaSemana } from '@/lib/data/horarios'
import { areaBloqueada } from '@/lib/data/gate'
import { corEstudio } from '@/lib/data/constantes'
import { desbloquearCoordenacao } from '../actions'
import { metricasNoIntervalo, METRICAS_MARKETING, type LeadMarketing, type MetricasMarketing } from '@/lib/data/marketing'
import PortaSenha from '@/components/PortaSenha'
import type { Estudio } from '@/lib/supabase/database.types'
import CabecalhoPagina from '@/components/painel/CabecalhoPagina'
import NumeroBaixo from '@/components/painel/NumeroBaixo'
import { Barra, BarraOpcoes, BarraPeriodo, BarraSeparador } from '@/components/Barra'
import BarraEscolha from '@/components/BarraEscolha'

const VISTAS = ['dia', 'semana', 'mes', 'ano'] as const
type Vista = (typeof VISTAS)[number]
const LABEL_VISTA: Record<Vista, string> = { dia: 'Dia', semana: 'Semana', mes: 'Mês', ano: 'Ano' }

function ehVista(v: string | undefined): v is Vista {
  return VISTAS.includes(v as Vista)
}

function ehMetrica(v: string | undefined): v is keyof MetricasMarketing {
  return METRICAS_MARKETING.some((m) => m.chave === v)
}

function TituloEstudio({ estudio }: { estudio: Pick<Estudio, 'slug' | 'nome'> }) {
  return (
    <h3 className="mt-6 flex items-center gap-2 text-[17px] font-semibold tracking-tight text-foreground">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: corEstudio(estudio.slug).cor }} />
      {estudio.nome}
    </h3>
  )
}

function TabelaMetricas({ metricas }: { metricas: MetricasMarketing }) {
  return (
    <div className="mt-2 grid grid-cols-4 gap-2 text-center">
      {METRICAS_MARKETING.map((m) => (
        <div key={m.chave}>
          <strong className={`block text-sm tabular-nums ${m.chave === 'totalFechos' ? 'text-sucesso' : 'text-foreground'}`}>
            {metricas[m.chave]}
          </strong>
          <span className="text-[10px] text-muted">{m.label}</span>
        </div>
      ))}
    </div>
  )
}

function CalendarioDia({
  leads,
  anoMes,
  mesMes,
  metricaAtual,
  hoje,
}: {
  leads: LeadMarketing[]
  anoMes: number
  mesMes: number
  metricaAtual: keyof MetricasMarketing
  hoje: string
}) {
  const dias = diasDoMes(anoMes, mesMes)
  const offset = offsetPrimeiroDia(anoMes, mesMes)
  const metricasPorDia = new Map(dias.map((d) => [d, metricasNoIntervalo(leads, d, somarDias(d, 1))]))
  const maxValor = Math.max(1, ...dias.map((d) => metricasPorDia.get(d)![metricaAtual]))

  return (
    <div className="cartao mt-3">
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-muted">
        {DIAS_SEMANA.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: offset }).map((_, i) => (
          <div key={`pad-${i}`} />
        ))}
        {dias.map((dia) => {
          const m = metricasPorDia.get(dia)!
          const valor = m[metricaAtual]
          const intensidade = valor === 0 ? 0 : 0.15 + Math.min(1, valor / maxValor) * 0.55
          const numero = Number(dia.slice(8, 10))
          const tooltip = METRICAS_MARKETING.map((mm) => `${mm.label}: ${m[mm.chave]}`).join(' · ')
          return (
            <div
              key={dia}
              title={tooltip}
              className={`flex aspect-square flex-col items-center justify-center gap-0.5 rounded-lg ${
                dia === hoje ? 'ring-2 ring-brand' : ''
              }`}
              style={{ background: intensidade === 0 ? 'var(--calha)' : `color-mix(in srgb, var(--serie-1) ${Math.round(intensidade * 100)}%, transparent)` }}
            >
              <span className="text-[10px] text-muted">{numero}</span>
              <strong className="text-sm tabular-nums text-foreground">{valor}</strong>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ListaSemanas({ leads, anoMes, mesMes }: { leads: LeadMarketing[]; anoMes: number; mesMes: number }) {
  const dias = diasDoMes(anoMes, mesMes)
  const primeiroDia = dias[0]
  const ultimoDia = dias[dias.length - 1]
  const semanas: string[] = []
  for (let cursor = inicioDaSemana(primeiroDia); cursor <= ultimoDia; cursor = somarDias(cursor, 7)) {
    semanas.push(cursor)
  }
  return (
    <div className="mt-3 flex flex-col gap-2">
      {semanas.map((inicioSemana) => {
        const fimSemana = somarDias(inicioSemana, 6)
        const metricas = metricasNoIntervalo(leads, inicioSemana, somarDias(inicioSemana, 7))
        return (
          <div key={inicioSemana} className="cartao cartao-compacto">
            <p className="text-xs font-medium text-muted">
              {fmt(inicioSemana)} – {fmt(fimSemana)}
            </p>
            <TabelaMetricas metricas={metricas} />
          </div>
        )
      })}
    </div>
  )
}

function ListaMeses({ leads, anoSelecionado }: { leads: LeadMarketing[]; anoSelecionado: number }) {
  return (
    <div className="mt-3 flex flex-col gap-2">
      {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
        const inicio = `${anoSelecionado}-${String(m).padStart(2, '0')}-01`
        const fimExclusivo =
          m === 12 ? `${anoSelecionado + 1}-01-01` : `${anoSelecionado}-${String(m + 1).padStart(2, '0')}-01`
        const metricas = metricasNoIntervalo(leads, inicio, fimExclusivo)
        return (
          <div key={m} className="cartao cartao-compacto">
            <p className="text-xs font-medium text-muted">{MESES[m - 1]}</p>
            <TabelaMetricas metricas={metricas} />
          </div>
        )
      })}
    </div>
  )
}

function ResumoAno({ leads, anoSelecionado }: { leads: LeadMarketing[]; anoSelecionado: number }) {
  const inicio = `${anoSelecionado}-01-01`
  const fimExclusivo = `${anoSelecionado + 1}-01-01`
  const metricas = metricasNoIntervalo(leads, inicio, fimExclusivo)
  return (
    <div className="mt-3 grid grid-cols-2 gap-3">
      {METRICAS_MARKETING.map((m) => (
        <NumeroBaixo key={m.chave} label={m.label} valor={metricas[m.chave]} tom={m.chave === 'totalFechos' ? 'bom' : undefined} />
      ))}
    </div>
  )
}

export default async function MarketingPage({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string; mes?: string; ano?: string; metrica?: string; erroSenha?: string }>
}) {
  const { vista: vistaParam, mes: mesParam, ano: anoParam, metrica: metricaParam, erroSenha } = await searchParams
  const vista: Vista = ehVista(vistaParam) ? vistaParam : 'dia'
  const metricaAtual = ehMetrica(metricaParam) ? metricaParam : 'totalFechos'

  const agora = new Date()
  const hoje = agora.toISOString().slice(0, 10)
  const anoAgora = agora.getFullYear()
  const mesAgora = agora.getMonth() + 1

  // Dia e Semana navegam por mês; Mês e Ano navegam por ano. Os dois
  // estúdios partilham a mesma navegação, para comparar o mesmo período.
  const anoMes = mesParam ? Number(mesParam.slice(0, 4)) : anoAgora
  const mesMes = mesParam ? Number(mesParam.slice(5, 7)) : mesAgora
  const mesAtualParam = `${anoMes}-${String(mesMes).padStart(2, '0')}`
  const mesAnteriorAno = mesMes === 1 ? anoMes - 1 : anoMes
  const mesAnteriorMes = mesMes === 1 ? 12 : mesMes - 1
  const mesSeguinteAno = mesMes === 12 ? anoMes + 1 : anoMes
  const mesSeguinteMes = mesMes === 12 ? 1 : mesMes + 1
  const mesAnteriorParam = `${mesAnteriorAno}-${String(mesAnteriorMes).padStart(2, '0')}`
  const mesSeguinteParam = `${mesSeguinteAno}-${String(mesSeguinteMes).padStart(2, '0')}`

  const anoSelecionado = anoParam ? Number(anoParam) : anoAgora

  const supabase = await createClient()

  if (await areaBloqueada(supabase, 'coordenacao')) {
    return (
      <PortaSenha
        titulo="Coordenação"
        destino="/painel/coordenacao/marketing"
        action={desbloquearCoordenacao}
        erro={erroSenha}
      />
    )
  }

  const estudios = await getEstudios(supabase)
  const leadsPorEstudio = await Promise.all(
    estudios.map(async (estudio) => {
      const { data, error } = await supabase
        .from('leads')
        .select('estado, entrada, visita_data, visita_marcada_em, walk_in')
        .eq('estudio_id', estudio.id)
      if (error) {
        throw new Error(error.message)
      }
      return { estudio, leads: (data ?? []) as LeadMarketing[] }
    })
  )

  // Vistas, período e (na vista por dia) o que o calendário mostra: tudo
  // na mesma barra.
  const base = '/painel/coordenacao/marketing'
  const periodoDaVista = {
    dia: { anterior: `${base}?vista=dia&mes=${mesAnteriorParam}&metrica=${metricaAtual}`, seguinte: `${base}?vista=dia&mes=${mesSeguinteParam}&metrica=${metricaAtual}`, titulo: `${MESES[mesMes - 1]} ${anoMes}` },
    semana: { anterior: `${base}?vista=semana&mes=${mesAnteriorParam}`, seguinte: `${base}?vista=semana&mes=${mesSeguinteParam}`, titulo: `${MESES[mesMes - 1]} ${anoMes}` },
    mes: { anterior: `${base}?vista=mes&ano=${anoSelecionado - 1}`, seguinte: `${base}?vista=mes&ano=${anoSelecionado + 1}`, titulo: String(anoSelecionado) },
    ano: { anterior: `${base}?vista=ano&ano=${anoSelecionado - 1}`, seguinte: `${base}?vista=ano&ano=${anoSelecionado + 1}`, titulo: String(anoSelecionado) },
  }[vista]
  const toggleVista = (
    <Barra rotulo="Vista e período" className="mt-4 w-fit max-w-full">
      <BarraOpcoes opcoes={VISTAS.map((v) => ({ href: `${base}?vista=${v}`, rotulo: LABEL_VISTA[v], ativo: vista === v }))} />
      <BarraSeparador />
      <BarraPeriodo
        className="max-sm:w-full"
        anterior={periodoDaVista.anterior}
        seguinte={periodoDaVista.seguinte}
        titulo={periodoDaVista.titulo}
        largura="15ch"
      />
      {vista === 'dia' && (
        <>
          <BarraSeparador />
          <BarraEscolha
            rotulo="O que o calendário mostra"
            valor={metricaAtual}
            className="max-sm:w-full"
            opcoes={METRICAS_MARKETING.map((m) => ({ id: m.chave, nome: `Ver: ${m.label.toLowerCase()}`, href: `${base}?vista=dia&mes=${mesAtualParam}&metrica=${m.chave}` }))}
          />
        </>
      )}
    </Barra>
  )

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <CabecalhoPagina titulo="Marketing" voltar={{ href: '/painel/coordenacao', rotulo: 'Resumo' }} dados={estudios.map((e) => e.nome).join(' e ')} />

      {toggleVista}

      {vista === 'dia' && (
        <>
          <div className="grid grid-cols-1 gap-x-6 lg:grid-cols-2">
            {leadsPorEstudio.map(({ estudio, leads }) => (
              <div key={estudio.id}>
                <TituloEstudio estudio={estudio} />
                <CalendarioDia leads={leads} anoMes={anoMes} mesMes={mesMes} metricaAtual={metricaAtual} hoje={hoje} />
              </div>
            ))}
          </div>
        </>
      )}

      {vista === 'semana' && (
        <>
          <div className="grid grid-cols-1 gap-x-6 lg:grid-cols-2">
            {leadsPorEstudio.map(({ estudio, leads }) => (
              <div key={estudio.id}>
                <TituloEstudio estudio={estudio} />
                <ListaSemanas leads={leads} anoMes={anoMes} mesMes={mesMes} />
              </div>
            ))}
          </div>
        </>
      )}

      {vista === 'mes' && (
        <>
          <div className="grid grid-cols-1 gap-x-6 lg:grid-cols-2">
            {leadsPorEstudio.map(({ estudio, leads }) => (
              <div key={estudio.id}>
                <TituloEstudio estudio={estudio} />
                <ListaMeses leads={leads} anoSelecionado={anoSelecionado} />
              </div>
            ))}
          </div>
        </>
      )}

      {vista === 'ano' && (
        <>
          <div className="grid grid-cols-1 gap-x-6 lg:grid-cols-2">
            {leadsPorEstudio.map(({ estudio, leads }) => (
              <div key={estudio.id}>
                <TituloEstudio estudio={estudio} />
                <ResumoAno leads={leads} anoSelecionado={anoSelecionado} />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
