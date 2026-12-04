import AtalhosDoCliente from '@/components/AtalhosDoCliente'
import Link from '@/components/LinkRapido'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug } from '@/lib/data/estudios'
import { PRESENCAS } from '@/lib/data/constantes'
import {
  treinosPrevistos,
  intervaloMes,
  MESES,
  fmt,
  diasDoMes,
  offsetPrimeiroDia,
  DIAS_SEMANA,
} from '@/lib/data/presencas'
import { marcarPresenca, apagarPresenca } from '../actions'
import SubmitButton from '@/components/SubmitButton'
import ApagarComConfirmacao from '@/components/ApagarComConfirmacao'
import { ArrowLeft } from 'lucide-react'

export default async function PresencasClientePage({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string; clienteId: string }>
  searchParams: Promise<{ ano?: string; mes?: string; error?: string }>
}) {
  const { estudio: slug, clienteId } = await params
  const agora = new Date()
  const { ano: anoParam, mes: mesParam, error } = await searchParams
  const ano = anoParam ? Number(anoParam) : agora.getFullYear()
  const mes = mesParam ? Number(mesParam) : agora.getMonth() + 1
  const hoje = agora.toISOString().slice(0, 10)

  const supabase = await createClient()
  const { inicio, fimExclusivo } = intervaloMes(ano, mes)

  const [estudio, { data: cliente }, { data: presencasData, error: erroPresencas }] =
    await Promise.all([
      getEstudioPorSlug(supabase, slug),
      supabase
        .from('clientes')
        .select('id, nome, frequencia_semanal, estudio_id')
        .eq('id', clienteId)
        .maybeSingle(),
      supabase
        .from('presencas')
        .select('id, data, estado, nota, origem, checkin_em, pt:perfis!pt_id(nome)')
        .eq('cliente_id', clienteId)
        .gte('data', inicio)
        .lt('data', fimExclusivo)
        .order('data', { ascending: false }),
    ])

  if (!estudio || !cliente || cliente.estudio_id !== estudio.id) {
    notFound()
  }

  if (erroPresencas) {
    throw new Error(erroPresencas.message)
  }

  type PresencaComPt = {
    id: string
    data: string
    estado: string
    nota: string | null
    checkin_em?: string | null
    origem: string
    pt: { nome: string } | null
  }
  const lista = (presencasData ?? []) as unknown as PresencaComPt[]
  const feitos = lista.filter((p) => p.estado === 'Presente').length
  const faltas = lista.filter((p) => p.estado === 'Faltou').length
  const avisadas = lista.filter((p) => p.estado === 'Faltou (avisou)').length
  const prev = treinosPrevistos(cliente.frequencia_semanal, ano, mes)

  const porDia = new Map(lista.map((p) => [p.data, p]))
  const dias = diasDoMes(ano, mes)
  const offset = offsetPrimeiroDia(ano, mes)

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Link
        href={`/painel/${slug}/presencas?ano=${ano}&mes=${mes}`}
        className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Presenças
      </Link>
      <AtalhosDoCliente slug={slug} clienteId={clienteId} atual="presencas" />

      <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground">
        {cliente.nome}
      </h1>
      <p className="mt-1 text-sm text-muted">
        {cliente.frequencia_semanal
          ? `${cliente.frequencia_semanal} ${cliente.frequencia_semanal === 1 ? 'treino' : 'treinos'} por semana`
          : 'frequência não definida'}{' '}
        · {MESES[mes - 1]} {ano}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-lg bg-green-50 p-3 dark:bg-green-950">
          <strong className="block text-lg text-foreground">
            {feitos}
          </strong>
          <span className="text-xs text-muted">treinos feitos</span>
        </div>
        <div className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-900">
          <strong className="block text-lg text-foreground">
            {prev?.arredondado ?? '—'}
          </strong>
          <span className="text-xs text-muted">previstos</span>
        </div>
        {/* Só fica a vermelho quando há faltas; as avisadas não são um alerta. */}
        <div className={`rounded-lg p-3 ${faltas > 0 ? 'bg-red-50 dark:bg-red-950' : 'bg-zinc-50 dark:bg-zinc-900'}`}>
          <strong className={`block text-lg ${faltas > 0 ? 'text-red-700 dark:text-red-300' : 'text-foreground'}`}>{faltas}</strong>
          <span className="text-xs text-muted">faltas</span>
        </div>
        <div className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-900">
          <strong className="block text-lg text-foreground">{avisadas}</strong>
          <span className="text-xs text-muted">avisadas</span>
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-border-subtle bg-surface p-4">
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
            const p = porDia.get(iso)
            const st = p ? (PRESENCAS[p.estado as keyof typeof PRESENCAS] ?? null) : null
            const numero = Number(iso.slice(8, 10))
            return (
              <div
                key={iso}
                title={p ? `${p.estado}${p.nota ? ' · ' + p.nota : ''}` : undefined}
                className={`flex aspect-square items-center justify-center rounded-lg text-xs font-medium ${
                  iso === hoje ? 'ring-2 ring-brand' : ''
                }`}
                style={st ? { background: st.bg, color: st.tx } : undefined}
              >
                <span className={!st ? 'text-zinc-500' : undefined}>
                  {numero}
                </span>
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
        </div>
      </div>

      {error && (
        <p className="mt-6 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}

      <h2 className="mt-8 text-xs font-semibold uppercase tracking-wider text-muted">
        Marcar presença
      </h2>
      <form className="mt-2 flex flex-wrap items-end gap-3" action={marcarPresenca}>
        <input type="hidden" name="estudio_slug" value={slug} />
        <input type="hidden" name="cliente_id" value={clienteId} />
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-foreground/80">Dia</label>
          <input
            type="date"
            name="data"
            defaultValue={hoje}
            className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-foreground/80">Estado</label>
          <select
            name="estado"
            defaultValue="Presente"
            className="rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
          >
            {Object.keys(PRESENCAS).map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-1 flex-col gap-1.5">
          <label className="text-xs font-medium text-foreground/80">
            Nota (opcional)
          </label>
          <input
            name="nota"
            placeholder="ex.: avisou de manhã"
            className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
          />
        </div>
        <SubmitButton
          pendingText="A registar…"
          className="rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-black shadow-pop hover:bg-brand-strong hover:shadow-card-hover"
        >
          Registar
        </SubmitButton>
      </form>
      <p className="mt-2 text-xs text-muted">
        Só pode existir um registo por dia — marcar de novo substitui o anterior desse dia.
      </p>

      <h2 className="mt-8 text-xs font-semibold uppercase tracking-wider text-muted">
        Registos de {MESES[mes - 1]} ({lista.length})
      </h2>
      {lista.length === 0 && (
        <div className="mt-3 rounded-xl border border-dashed border-border-subtle p-6 text-center text-sm text-muted">
          Sem registos neste mês.
        </div>
      )}
      <div className="mt-3 flex flex-col gap-2">
        {lista.map((p) => {
          const st = PRESENCAS[p.estado as keyof typeof PRESENCAS] ?? {
            bg: '#F2F5FA',
            tx: '#6B7688',
          }
          return (
            <div
              key={p.id}
              className="flex items-center gap-3 rounded-xl border border-border-subtle bg-surface p-3"
            >
              <span className="w-16 text-xs text-muted">{fmt(p.data)}</span>
              <span
                className="rounded-full px-2 py-0.5 text-xs font-medium"
                style={{ background: st.bg, color: st.tx }}
              >
                {p.estado}
              </span>
              <span className="text-xs text-muted">
                {p.origem === 'calendario'
                  ? 'Calendário (histórico)'
                  : p.origem === 'checkin'
                    ? `Check-in no tablet${p.checkin_em ? ` às ${new Date(p.checkin_em).toLocaleTimeString('pt-PT', { timeZone: 'Europe/Lisbon', hour: '2-digit', minute: '2-digit' })}` : ''}${p.pt?.nome ? ` · ${p.pt.nome}` : ''}`
                    : (p.pt?.nome ?? '—')}
              </span>
              {p.nota && (
                <span className="flex-1 truncate text-xs text-muted">
                  {p.nota}
                </span>
              )}
              <ApagarComConfirmacao
                action={apagarPresenca}
                confirmacao={`Tens a certeza que queres apagar a presença de ${fmt(p.data)}? Esta ação não pode ser desfeita.`}
                campos={{ estudio_slug: slug, cliente_id: clienteId, id: p.id }}
                className="ml-auto text-lg text-zinc-400 hover:text-red-600"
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
