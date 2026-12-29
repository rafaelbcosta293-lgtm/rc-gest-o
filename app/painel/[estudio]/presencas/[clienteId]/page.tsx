import AtalhosDoCliente from '@/components/AtalhosDoCliente'
import Link from '@/components/LinkRapido'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug } from '@/lib/data/estudios'
import { PRESENCAS } from '@/lib/data/constantes'
import { intervaloMes, MESES, fmt, diasDoMes, offsetPrimeiroDia, DIAS_SEMANA } from '@/lib/data/presencas'
import { hojeEmLisboa } from '@/lib/data/hoje'
import {
  PRIMEIRO_MES_COM_REGISTOS,
  SERVICOS_COM_TREINOS,
  mesAnterior,
  porReporHoje,
  resumoDoMes,
  type Falta,
  type PagamentoResumo,
  type PresencaResumo,
  type ResumoMes,
  type TreinoResumo,
} from '@/lib/data/resumoTreinos'
import { marcarPresenca, apagarPresenca } from '../actions'
import SubmitButton from '@/components/SubmitButton'
import ApagarComConfirmacao from '@/components/ApagarComConfirmacao'
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react'

// Meses na tabela "Por mês" (o atual e os anteriores).
const MESES_NA_TABELA = 6

type PresencaComPt = PresencaResumo & {
  nota: string | null
  checkin_em?: string | null
  origem: string
  pt: { nome: string } | null
}

function textoSaldo(r: ResumoMes, atual: boolean) {
  if (r.saldo == null) return { texto: '—', classe: 'text-muted' }
  if (r.saldo > 0) return { texto: `${r.saldo} por ${atual ? 'repor/marcar' : 'repor'}`, classe: 'font-semibold text-atencao' }
  if (r.saldo < 0) return { texto: `${-r.saldo} a mais`, classe: 'text-muted' }
  return { texto: 'certo', classe: 'text-muted' }
}

export default async function PresencasClientePage({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string; clienteId: string }>
  searchParams: Promise<{ ano?: string; mes?: string; error?: string }>
}) {
  const { estudio: slug, clienteId } = await params
  const hoje = hojeEmLisboa()
  const anoHoje = Number(hoje.slice(0, 4))
  const mesHoje = Number(hoje.slice(5, 7))
  const { ano: anoParam, mes: mesParam, error } = await searchParams
  // Um endereço mal escrito (ex.: mes=2026-11) volta ao mês de hoje.
  const anoLido = Number(anoParam)
  const mesLido = Number(mesParam)
  const valido = Number.isInteger(anoLido) && anoLido >= 2000 && anoLido <= 2100 && Number.isInteger(mesLido) && mesLido >= 1 && mesLido <= 12
  const ano = anoParam && mesParam && valido ? anoLido : anoHoje
  const mes = anoParam && mesParam && valido ? mesLido : mesHoje

  // Meses da tabela: do atual para trás.
  const mesesTabela: { ano: number; mes: number }[] = []
  let m = { ano: anoHoje, mes: mesHoje }
  for (let i = 0; i < MESES_NA_TABELA; i++) {
    mesesTabela.push(m)
    m = mesAnterior(m.ano, m.mes)
    if (`${m.ano}-${String(m.mes).padStart(2, '0')}` < PRIMEIRO_MES_COM_REGISTOS) break
  }
  const maisAntigo = mesesTabela[mesesTabela.length - 1]
  const selecionado = intervaloMes(ano, mes)
  const inicioTabela = intervaloMes(maisAntigo.ano, maisAntigo.mes).inicio
  const fimTabela = intervaloMes(anoHoje, mesHoje).fimExclusivo
  const inicio = selecionado.inicio < inicioTabela ? selecionado.inicio : inicioTabela
  const fimExclusivo = selecionado.fimExclusivo > fimTabela ? selecionado.fimExclusivo : fimTabela

  const supabase = await createClient()
  const [
    estudio,
    { data: cliente },
    { data: presencasData, error: erroPresencas },
    { data: treinosData, error: erroTreinos },
    { data: pagamentosData },
    { data: marcadosData },
  ] =
    await Promise.all([
      getEstudioPorSlug(supabase, slug),
      supabase.from('clientes').select('id, nome, frequencia_semanal, estudio_id').eq('id', clienteId).maybeSingle(),
      supabase
        .from('presencas')
        .select('id, data, estado, nota, origem, checkin_em, agenda_evento_id, pt:perfis!pt_id(nome)')
        .eq('cliente_id', clienteId)
        .gte('data', inicio)
        .lt('data', fimExclusivo)
        .order('data', { ascending: false }),
      supabase
        .from('agenda_eventos')
        .select('id, data, estado, motivo_cancelamento, foi_remarcado')
        .eq('cliente_id', clienteId)
        .eq('tipo', 'Treino')
        .gte('data', inicio)
        .lt('data', fimExclusivo),
      supabase
        .from('pagamentos')
        .select('data_pagamento, valido_ate, servico_id, plano:planos(servico_id, sessoes_por_semana)')
        .eq('cliente_id', clienteId)
        .eq('mensalidade', true)
        .is('anulado_em', null)
        .lt('data_pagamento', fimExclusivo),
      // Treinos já marcados na Agenda, de hoje em diante (para o calendário
      // e para a lista dos próximos): saber se o cliente tem treino sem ir
      // à Agenda procurar pelo nome.
      supabase
        .from('agenda_eventos')
        .select('data, hora_inicio, pt:perfis!pt_id(nome)')
        .eq('cliente_id', clienteId)
        .eq('tipo', 'Treino')
        .eq('estado', 'Agendado')
        .gte('data', hoje)
        .order('data')
        .order('hora_inicio')
        .limit(120),
    ])

  if (!estudio || !cliente || cliente.estudio_id !== estudio.id) {
    notFound()
  }
  if (erroPresencas) throw new Error(erroPresencas.message)
  if (erroTreinos) throw new Error(erroTreinos.message)

  const presencas = (presencasData ?? []) as unknown as PresencaComPt[]
  const treinos = (treinosData ?? []) as TreinoResumo[]
  const pagamentos: PagamentoResumo[] = (
    (pagamentosData ?? []) as unknown as {
      data_pagamento: string
      valido_ate: string | null
      servico_id: number | null
      plano: { servico_id: number | null; sessoes_por_semana: number | null } | null
    }[]
  )
    .map((p) => ({
      data_pagamento: p.data_pagamento,
      valido_ate: p.valido_ate,
      servico_id: p.servico_id ?? p.plano?.servico_id ?? null,
      sessoes_por_semana: p.plano?.sessoes_por_semana ?? null,
    }))
    .filter((p) => p.servico_id != null && SERVICOS_COM_TREINOS.includes(p.servico_id))

  const dados = { presencas, treinos, pagamentos, frequenciaSemanal: cliente.frequencia_semanal, hoje }
  const resumo = resumoDoMes(ano, mes, dados)
  const tabela = mesesTabela.map((x) => resumoDoMes(x.ano, x.mes, dados))
  const ant = mesAnterior(anoHoje, mesHoje)
  const repor = porReporHoje(resumoDoMes(ant.ano, ant.mes, dados), tabela[0])

  // Calendário do mês: presença do dia, ou a falta desse dia.
  const chave = `${ano}-${String(mes).padStart(2, '0')}`
  const presencasMes = presencas.filter((p) => p.data.slice(0, 7) === chave)
  const idsCancelados = new Set(treinos.filter((t) => t.estado === 'Cancelado').map((t) => t.id))
  const presenteNoDia = new Map(
    presencasMes
      .filter((p) => !(p.agenda_evento_id && idsCancelados.has(p.agenda_evento_id)))
      .map((p) => [p.data, p.estado])
  )
  const faltaNoDia = new Map<string, Falta>()
  for (const f of [...resumo.faltas].reverse()) faltaNoDia.set(f.data, f)
  const dias = diasDoMes(ano, mes)
  const offset = offsetPrimeiroDia(ano, mes)

  // Treinos marcados: "10:00 com Ana" por dia (pode haver mais de um).
  const marcados = ((marcadosData ?? []) as unknown as { data: string; hora_inicio: string | null; pt: { nome: string } | null }[]).map(
    (t) => ({
      data: t.data,
      texto: `${t.hora_inicio ? String(t.hora_inicio).slice(0, 5) : 'sem hora'}${t.pt?.nome ? ` com ${t.pt.nome.split(' ')[0]}` : ''}`,
    })
  )
  const marcadoNoDia = new Map<string, string[]>()
  for (const t of marcados) marcadoNoDia.set(t.data, [...(marcadoNoDia.get(t.data) ?? []), t.texto])
  const diaCurto = (iso: string) =>
    new Intl.DateTimeFormat('pt-PT', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
      .format(new Date(`${iso}T00:00:00Z`))
      .replace(/\./g, '')

  // Registos do mês: presenças (que se podem apagar aqui) e faltas da
  // Agenda (mudam-se na Agenda).
  type Linha =
    | { tipo: 'presenca'; data: string; p: PresencaComPt }
    | { tipo: 'falta'; data: string; f: Falta }
  const linhas: Linha[] = [
    ...presencasMes
      .filter((p) => !(p.agenda_evento_id && idsCancelados.has(p.agenda_evento_id)) && p.estado !== 'Faltou' && p.estado !== 'Faltou (avisou)')
      .map((p) => ({ tipo: 'presenca' as const, data: p.data, p })),
    ...resumo.faltas.map((f) => ({ tipo: 'falta' as const, data: f.data, f })),
  ].sort((a, b) => b.data.localeCompare(a.data))
  const presencaDaFicha = new Map(presencasMes.filter((p) => p.estado === 'Faltou' || p.estado === 'Faltou (avisou)').map((p) => [p.data, p]))

  const mesAnt = mesAnterior(ano, mes)
  const mesSeg = mes === 12 ? { ano: ano + 1, mes: 1 } : { ano, mes: mes + 1 }
  const linkMes = (x: { ano: number; mes: number }) => `/painel/${slug}/presencas/${clienteId}?ano=${x.ano}&mes=${x.mes}`

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8">
      <Link
        href={`/painel/${slug}/presencas?ano=${ano}&mes=${mes}`}
        className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Presenças
      </Link>
      <AtalhosDoCliente slug={slug} clienteId={clienteId} atual="presencas" />

      <h1 className="mt-3 text-[26px] leading-tight font-semibold tracking-[-0.022em] sm:text-[28px] text-foreground">{cliente.nome}</h1>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
        <span>
          {resumo.porSemana
            ? `${resumo.porSemana} ${resumo.porSemana === 1 ? 'treino' : 'treinos'} por semana`
            : 'frequência não definida'}
        </span>
        <span className="inline-flex items-center gap-0.5">
          <Link href={linkMes(mesAnt)} aria-label="Mês anterior" className="rounded-full p-1 hover:bg-foreground/5">
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <span className="min-w-[8.5rem] text-center font-medium text-foreground">
            {MESES[mes - 1]} {ano}
          </span>
          <Link href={linkMes(mesSeg)} aria-label="Mês seguinte" className="rounded-full p-1 hover:bg-foreground/5">
            <ChevronRight className="h-4 w-4" />
          </Link>
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {/* Mesmas cores do calendário: verde = presente, vermelho = falta. */}
        <div className="rounded-lg p-3" style={{ background: PRESENCAS.Presente.bg, color: PRESENCAS.Presente.tx }}>
          <strong className="block text-lg font-semibold tabular-nums">{resumo.realizados}</strong>
          <span className="text-xs opacity-80">treinos realizados</span>
        </div>
        <div className="rounded-lg bg-foreground/[.04] p-3">
          <strong className="block text-lg font-semibold tabular-nums text-foreground">{resumo.previstos ?? '—'}</strong>
          <span className="text-xs text-muted">previstos no mês</span>
        </div>
        <div className="rounded-lg p-3" style={{ background: PRESENCAS.Faltou.bg, color: PRESENCAS.Faltou.tx }}>
          <strong className="block text-lg font-semibold tabular-nums">{resumo.faltas.length}</strong>
          <span className="text-xs opacity-80">
            {resumo.faltas.length === 1 ? 'falta' : 'faltas'}
            {resumo.faltasQueContam > 0 && ` · ${resumo.faltasQueContam} conta${resumo.faltasQueContam === 1 ? '' : 'm'} como feito`}
          </span>
        </div>
        <div className={`rounded-lg p-3 ${repor && repor.total > 0 ? 'bg-atencao-fundo' : 'bg-foreground/[.04]'}`}>
          <strong className={`block text-lg font-semibold tabular-nums ${repor && repor.total > 0 ? 'text-atencao' : 'text-foreground'}`}>
            {repor ? repor.total : '—'}
          </strong>
          <span className="text-xs text-muted">
            por repor hoje
            {repor && repor.doAnterior > 0 && ` · ${repor.doAnterior} de ${MESES[ant.mes - 1].toLowerCase()}`}
          </span>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-border-subtle bg-surface shadow-card p-4">
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-muted">
          {DIAS_SEMANA.map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {Array.from({ length: offset }).map((_, i) => (
            <div key={`pad-${i}`} />
          ))}
          {dias.map((iso) => {
            const presente = presenteNoDia.get(iso)
            const falta = faltaNoDia.get(iso)
            const estado = presente === 'Presente' ? 'Presente' : (falta?.estado ?? presente)
            const st = estado ? (PRESENCAS[estado as keyof typeof PRESENCAS] ?? null) : null
            const marcado = !st ? marcadoNoDia.get(iso) : undefined
            const titulo = estado
              ? `${estado}${falta?.motivo && estado !== 'Presente' ? ' · ' + falta.motivo : ''}${falta?.contaComoFeito && estado !== 'Presente' ? ' · conta como feito' : ''}`
              : marcado
                ? `Treino marcado: ${marcado.join(' · ')}`
                : undefined
            return (
              <div
                key={iso}
                title={titulo}
                className={`flex h-9 items-center justify-center rounded-lg text-[13px] font-medium tabular-nums sm:h-10 ${iso === hoje ? 'ring-2 ring-brand' : ''} ${
                  marcado ? 'border border-dashed border-brand bg-brand/10 text-foreground' : ''
                }`}
                style={st ? { background: st.bg, color: st.tx } : undefined}
              >
                <span className={!st && !marcado ? 'text-muted' : undefined}>{Number(iso.slice(8, 10))}</span>
              </div>
            )
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
          {Object.entries(PRESENCAS).map(([k, v]) => (
            <span key={k} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: v.tx }} />
              {k}
            </span>
          ))}
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-dashed border-brand bg-brand/10" />
            Treino marcado
          </span>
        </div>
      </div>

      <h2 className="mt-8 text-xs font-semibold uppercase tracking-wider text-muted">Próximos treinos marcados</h2>
      {marcados.length === 0 ? (
        <p className="mt-2 text-sm text-muted">Sem treinos marcados na Agenda.</p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {marcados.slice(0, 8).map((t, i) => (
            <li key={`${t.data}-${i}`}>
              <Link
                href={`/painel/${slug}/agenda?data=${t.data}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-foreground/[.06] px-3 py-1 text-sm text-foreground hover:bg-foreground/[.1]"
              >
                <span className="font-medium">{diaCurto(t.data)}</span>
                <span className="text-muted">{t.texto}</span>
              </Link>
            </li>
          ))}
          {marcados.length > 8 && <li className="self-center text-sm text-muted">e mais {marcados.length - 8}</li>}
        </ul>
      )}

      <h2 className="mt-8 text-xs font-semibold uppercase tracking-wider text-muted">Por mês</h2>
      <div className="mt-3 overflow-x-auto rounded-2xl border border-border-subtle bg-surface shadow-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border-subtle text-left text-xs text-muted">
              <th className="px-2.5 py-2 font-medium sm:px-3">Mês</th>
              <th className="px-1.5 py-2 text-right font-medium sm:px-2">Feitos</th>
              <th className="px-1.5 py-2 text-right font-medium sm:px-2">Faltas</th>
              <th className="px-1.5 py-2 text-right font-medium sm:px-2">Previstos</th>
              <th className="px-2.5 py-2 text-right font-medium sm:px-3">Saldo</th>
            </tr>
          </thead>
          <tbody>
            {tabela.map((r, i) => {
              const s = textoSaldo(r, i === 0)
              const ativo = r.ano === ano && r.mes === mes
              return (
                <tr key={`${r.ano}-${r.mes}`} className={`border-b border-border-subtle last:border-0 ${ativo ? 'bg-foreground/[.03]' : ''}`}>
                  <td className="px-2.5 py-2 sm:px-3">
                    <Link href={linkMes(r)} className="font-medium text-foreground hover:underline">
                      {MESES[r.mes - 1]}
                      {r.ano !== anoHoje ? ` ${r.ano}` : ''}
                    </Link>
                    {i === 0 && r.marcados > 0 && <span className="block text-xs text-muted">{r.marcados} marcados</span>}
                  </td>
                  <td className="px-1.5 py-2 text-right tabular-nums sm:px-2" style={r.realizados > 0 ? { color: PRESENCAS.Presente.tx } : undefined}>
                    {r.realizados}
                  </td>
                  <td className="px-1.5 py-2 text-right tabular-nums sm:px-2" style={r.faltas.length > 0 ? { color: PRESENCAS.Faltou.tx } : undefined}>
                    {r.faltas.length}
                  </td>
                  <td className="px-1.5 py-2 text-right tabular-nums sm:px-2">{r.previstos ?? '—'}</td>
                  <td className={`px-2.5 py-2 text-right sm:px-3 ${s.classe}`}>{s.texto}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {error && (
        <p role="alert" className="aviso aviso-erro mt-6">{error}</p>
      )}

      <h2 className="mt-8 text-xs font-semibold uppercase tracking-wider text-muted">Marcar presença</h2>
      <form className="mt-2 flex flex-wrap items-end gap-3" action={marcarPresenca}>
        <input type="hidden" name="estudio_slug" value={slug} />
        <input type="hidden" name="cliente_id" value={clienteId} />
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-foreground/80">Dia</label>
          <input
            type="date"
            name="data"
            defaultValue={hoje}
            className="campo w-auto"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-foreground/80">Estado</label>
          <select
            name="estado"
            defaultValue="Presente"
            className="campo w-auto"
          >
            {Object.keys(PRESENCAS).map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </div>
        <div className="flex min-w-[12rem] flex-1 flex-col gap-1.5">
          <label className="text-xs font-medium text-foreground/80">Nota (opcional)</label>
          <input
            name="nota"
            placeholder="ex.: avisou de manhã"
            className="campo"
          />
        </div>
        <SubmitButton
          pendingText="A registar…"
          className="botao botao-principal"
        >
          Registar
        </SubmitButton>
      </form>
      <p className="mt-2 text-xs text-muted">Um registo por dia: marcar de novo substitui o anterior.</p>

      <h2 className="mt-8 text-xs font-semibold uppercase tracking-wider text-muted">
        Registos de {MESES[mes - 1]} ({linhas.length})
      </h2>
      {linhas.length === 0 && (
        <div className="vazio mt-3">
          Sem registos neste mês.
        </div>
      )}
      <div className="mt-3 flex flex-col gap-2">
        {linhas.map((l, i) => {
          if (l.tipo === 'falta') {
            const f = l.f
            const st = PRESENCAS[f.estado]
            const daFicha = f.daFicha ? presencaDaFicha.get(f.data) : undefined
            return (
              <div key={`f-${i}-${f.data}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-border-subtle bg-surface shadow-card p-3">
                <span className="w-20 text-xs text-muted">{fmt(f.data)}</span>
                <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ background: st.bg, color: st.tx }}>
                  {f.estado}
                </span>
                <span className="text-xs text-muted">
                  {f.daFicha ? (daFicha?.nota ?? 'Registo na ficha') : `Desmarcado na Agenda${f.motivo ? ` · ${f.motivo}` : ''}`}
                  {f.contaComoFeito && ' · conta como feito'}
                </span>
                {daFicha && (
                  <ApagarComConfirmacao
                    action={apagarPresenca}
                    confirmacao={`Tens a certeza que queres apagar o registo de ${fmt(f.data)}? Esta ação não pode ser desfeita.`}
                    campos={{ estudio_slug: slug, cliente_id: clienteId, id: daFicha.id }}
                    className="botao-icone botao-icone-perigo ml-auto text-lg"
                    ariaLabel="Apagar"
                  >
                    ×
                  </ApagarComConfirmacao>
                )}
              </div>
            )
          }
          const p = l.p
          const st = PRESENCAS[p.estado as keyof typeof PRESENCAS] ?? { bg: 'var(--pal-neutro-fundo)', tx: 'var(--muted)' }
          return (
            <div key={p.id} className="flex items-center gap-3 rounded-2xl border border-border-subtle bg-surface shadow-card p-3">
              <span className="w-20 text-xs text-muted">{fmt(p.data)}</span>
              <span className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ background: st.bg, color: st.tx }}>
                {p.estado}
              </span>
              <span className="text-xs text-muted">
                {p.origem === 'calendario'
                  ? 'Calendário (histórico)'
                  : p.origem === 'checkin'
                    ? `Check-in no tablet${p.checkin_em ? ` às ${new Date(p.checkin_em).toLocaleTimeString('pt-PT', { timeZone: 'Europe/Lisbon', hour: '2-digit', minute: '2-digit' })}` : ''}${p.pt?.nome ? ` · ${p.pt.nome}` : ''}`
                    : (p.pt?.nome ?? '—')}
              </span>
              {p.nota && <span className="flex-1 truncate text-xs text-muted">{p.nota}</span>}
              <ApagarComConfirmacao
                action={apagarPresenca}
                confirmacao={`Tens a certeza que queres apagar a presença de ${fmt(p.data)}? Esta ação não pode ser desfeita.`}
                campos={{ estudio_slug: slug, cliente_id: clienteId, id: p.id }}
                className="botao-icone botao-icone-perigo ml-auto text-lg"
                ariaLabel="Apagar"
              >
                ×
              </ApagarComConfirmacao>
            </div>
          )
        })}
      </div>
    </div>
  )
}
