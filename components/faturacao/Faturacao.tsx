import type { ReactNode } from 'react'
import Link from '@/components/LinkRapido'
import { ArrowLeft, Euro } from 'lucide-react'
import StatCard from '@/components/StatCard'
import NumeroQueConta from '@/components/NumeroQueConta'
import type { SupabaseClient } from '@supabase/supabase-js'
import { Barra, BarraOpcoes, BarraPeriodo, BarraSeparador } from '@/components/Barra'
import { getEstudios, filtrarPorEstudio } from '@/lib/data/estudios'
import { lerConfigFatura } from '@/lib/data/pedidosFatura'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { corEstudio } from '@/lib/data/constantes'
import {
  carregarFaturacao,
  faltaFaturar,
  prontaAEmitir,
  totaisPorMetodo,
  type LinhaFaturacao,
} from '@/lib/data/faturacao'
import { CaixaRecebido, ChipMetodo, EmitirFaturas, PedirFatura } from './AcoesFaturacao'

// Ecrã Faturação: o que entrou, dia a dia e cliente a cliente, para
// confirmar os recebimentos e emitir as faturas. Na Coordenação não se
// mostram os totais do mês (decisão do dono, 14 dez 2026: a equipa não
// vê à primeira vista quanto a empresa fatura); na Administração sim.

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const VISTAS = [
  { id: 'tudo', rotulo: 'Tudo' },
  { id: 'confirmar', rotulo: 'Por confirmar' },
  { id: 'faturar', rotulo: 'Por faturar' },
] as const

const euros = (n: number) => `${n.toLocaleString('pt-PT', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })} €`

function nomeDoDia(dataISO: string) {
  const d = new Date(`${dataISO}T12:00:00Z`)
  const s = new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(d)
  return s.charAt(0).toUpperCase() + s.slice(1).replace('-feira', '')
}

function mesValido(v: string | undefined): string {
  return v && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : hojeEmLisboa().slice(0, 7)
}
function somarMeses(mes: string, n: number) {
  const [a, m] = mes.split('-').map(Number)
  const d = new Date(Date.UTC(a, m - 1 + n, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}
function ultimoDia(mes: string) {
  const [a, m] = mes.split('-').map(Number)
  return `${mes}-${String(new Date(Date.UTC(a, m, 0)).getUTCDate()).padStart(2, '0')}`
}

export type ParametrosFaturacao = { mes?: string; estudio?: string; ver?: string }

export default async function Faturacao({
  supabase,
  base,
  voltar,
  sp,
  mostrarTotais,
  ehAdmin,
  separadores,
  podeEmitir = true,
}: {
  supabase: SupabaseClient
  base: string
  voltar: { href: string; rotulo: string }
  sp: ParametrosFaturacao
  mostrarTotais: boolean
  ehAdmin: boolean
  // Só na Administração: Do mês · Por validar · Emitidas · Rejeitadas.
  separadores?: ReactNode
  // A Coordenação confere os recebimentos e pede faturas; emitir é da
  // Administração (ponto 10 da reorganização, 23 dez 2026).
  podeEmitir?: boolean
}) {
  const mes = mesValido(sp.mes)
  const ver = VISTAS.find((v) => v.id === sp.ver)?.id ?? 'tudo'
  const todos = await getEstudios(supabase)
  const estudios = filtrarPorEstudio(todos, sp.estudio)
  const nomeEstudio = new Map(todos.map((e) => [e.id, e]))
  const config = await lerConfigFatura(supabase)

  const [dias, pendentesNoutrosMeses] = await Promise.all([
    carregarFaturacao(supabase, { de: `${mes}-01`, ate: ultimoDia(mes), estudioIds: estudios.map((e) => e.id), config }),
    mesesComFaturasPorEmitir(supabase, estudios.map((e) => e.id)),
  ])

  const todasLinhas = dias.flatMap((d) => d.linhas)
  const filtrar = (l: LinhaFaturacao) => (ver === 'confirmar' ? !l.confirmado : ver === 'faturar' ? faltaFaturar(l) : true)
  const diasVisiveis = dias.map((d) => ({ ...d, visiveis: d.linhas.filter(filtrar) })).filter((d) => d.visiveis.length > 0)
  const prontas = todasLinhas.filter(prontaAEmitir)
  const idsProntas = prontas.map((l) => l.pedido!.id)
  const [ano, m] = mes.split('-').map(Number)
  const tituloMes = `${MESES[m - 1]} ${ano}`

  const link = (mudar: Partial<ParametrosFaturacao>) => {
    const q = new URLSearchParams()
    const final = { mes, estudio: sp.estudio, ver, ...mudar }
    if (final.mes) q.set('mes', final.mes)
    if (final.estudio) q.set('estudio', final.estudio)
    if (final.ver && final.ver !== 'tudo') q.set('ver', final.ver)
    return `${base}?${q.toString()}`
  }
  const outrosMeses = pendentesNoutrosMeses.filter((p) => p.mes !== mes)

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <Link href={voltar.href} className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> {voltar.rotulo}
      </Link>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.022em] text-foreground sm:text-[28px]">Faturação</h1>
        {separadores}
      </div>
      <p className="mt-1 text-sm text-muted">
        {tituloMes.charAt(0).toUpperCase() + tituloMes.slice(1)} · {estudios.map((e) => e.nome).join(' e ')}
      </p>

      <Barra className="mt-5 w-fit max-w-full" rotulo="Faturação">
        <BarraOpcoes
          segmentado
          opcoes={[
            ...todos.map((e) => ({ href: link({ estudio: e.slug }), rotulo: e.nome, ativo: sp.estudio === e.slug })),
            { href: link({ estudio: undefined }), rotulo: 'Os dois', ativo: !sp.estudio },
          ]}
        />
        <BarraSeparador />
        <BarraPeriodo
          anterior={link({ mes: somarMeses(mes, -1) })}
          seguinte={link({ mes: somarMeses(mes, 1) })}
          titulo={tituloMes}
          largura="15ch"
          hoje={link({ mes: hojeEmLisboa().slice(0, 7) })}
          rotuloHoje="Este mês"
          noPeriodoDeHoje={mes === hojeEmLisboa().slice(0, 7)}
        />
        <BarraSeparador />
        <BarraOpcoes segmentado opcoes={VISTAS.map((v) => ({ href: link({ ver: v.id }), rotulo: v.rotulo, ativo: ver === v.id }))} />
      </Barra>

      {podeEmitir && outrosMeses.length > 0 && (
        <p className="mt-3 text-sm text-muted">
          Também há faturas por emitir em{' '}
          {outrosMeses.map((p, i) => (
            <span key={p.mes}>
              {i > 0 && (i === outrosMeses.length - 1 ? ' e ' : ', ')}
              <Link href={link({ mes: p.mes })} className="font-semibold text-foreground underline">
                {MESES[Number(p.mes.slice(5)) - 1]} {p.mes.slice(0, 4)} ({p.n})
              </Link>
            </span>
          ))}
          .
        </p>
      )}

      {mostrarTotais && todasLinhas.length > 0 && <TotaisDoMes linhas={todasLinhas} />}

      {diasVisiveis.length === 0 && (
        <p className="mt-8 rounded-xl border border-border-subtle bg-surface px-4 py-8 text-center text-sm text-muted">
          {todasLinhas.length === 0 ? 'Sem pagamentos neste mês.' : 'Nada nesta vista.'}
        </p>
      )}

      <div className="mt-4 flex flex-col gap-4">
        {diasVisiveis.map((dia) => {
          const estudio = nomeEstudio.get(dia.estudioId)
          const totais = totaisPorMetodo(dia.linhas)
          const prontasDoDia = dia.linhas.filter(prontaAEmitir).map((l) => l.pedido!.id)
          return (
            <section key={`${dia.data}-${dia.estudioId}`} className="overflow-hidden rounded-2xl border border-border-subtle bg-surface">
              <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border-subtle px-4 py-3">
                <h2 className="flex items-center gap-2 text-[15px] font-semibold text-foreground">
                  {estudio && <span className="h-2.5 w-2.5 rounded-full" style={{ background: corEstudio(estudio.slug).cor }} />}
                  {nomeDoDia(dia.data)} · {estudio?.nome}
                </h2>
                <span className="text-xs text-muted">
                  {dia.fecho ? `Fecho às ${dia.fecho.hora}${dia.fecho.quem ? ` por ${dia.fecho.quem}` : ''}` : 'Sem fecho de caixa'}
                </span>
                <div className="flex flex-wrap gap-1.5 sm:ml-auto">
                  {totais.map((t) => (
                    <ChipMetodo
                      key={t.metodo}
                      metodo={t.metodo}
                      total={euros(t.valor)}
                      todasConfirmadas={t.confirmados === t.n}
                      linhas={dia.linhas.filter((l) => l.metodo === t.metodo).map((l) => ({ origem: l.origem, id: l.id }))}
                    />
                  ))}
                </div>
              </header>
              <ul className="divide-y divide-border-subtle">
                {dia.visiveis.map((l) => (
                  <Linha key={`${l.origem}-${l.id}`} linha={l} ehAdmin={ehAdmin} />
                ))}
              </ul>
              {podeEmitir && prontasDoDia.length > 0 && (
                <div className="flex justify-end border-t border-border-subtle px-4 py-2.5">
                  <EmitirFaturas
                    discreto
                    ids={prontasDoDia}
                    rotulo={`Emitir ${prontasDoDia.length} ${prontasDoDia.length === 1 ? 'fatura' : 'faturas'} deste dia`}
                  />
                </div>
              )}
            </section>
          )
        })}
      </div>

      {podeEmitir && idsProntas.length > 0 && (
        <div className="sticky bottom-3 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface/95 px-4 py-3 shadow-pop backdrop-blur">
          <div>
            <p className="font-semibold text-foreground">
              {idsProntas.length} {idsProntas.length === 1 ? 'fatura pronta' : 'faturas prontas'} a emitir
            </p>
            <p className="text-xs text-muted">Só pagamentos confirmados como recebidos.</p>
          </div>
          <EmitirFaturas ids={idsProntas} rotulo={`Emitir ${idsProntas.length} no ZS Go`} />
        </div>
      )}
    </div>
  )
}

// Paleta da app: cinzentos, o dourado da marca para o que está pronto a
// avançar e o vermelho só para o que pede atenção.
function Etiqueta({ children, tom }: { children: React.ReactNode; tom: 'forte' | 'cinza' | 'feita' | 'pronta' | 'vermelho' }) {
  const cls = {
    forte: 'bg-foreground/[.08] text-foreground',
    cinza: 'bg-foreground/[.05] text-muted',
    feita: 'bg-foreground/[.05] text-foreground/80',
    pronta: 'bg-accent-soft text-foreground',
    vermelho: 'bg-erro-fundo text-erro',
  }[tom]
  return <span className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-xs font-semibold ${cls}`}>{children}</span>
}

function Linha({ linha: l, ehAdmin }: { linha: LinhaFaturacao; ehAdmin: boolean }) {
  const p = l.pedido
  const origem = { origem: l.origem, id: l.id }
  let estado: React.ReactNode = null
  if (!p || p.estado === 'rejeitada') {
    estado = (
      <>
        <Etiqueta tom="cinza">{p ? 'Pedido rejeitado' : 'Sem pedido'}</Etiqueta>
        <PedirFatura linha={origem} />
      </>
    )
  } else if (p.estado === 'emitida') {
    estado = p.pdf ? (
      <a href={p.pdf} target="_blank" rel="noreferrer" className="hover:underline">
        <Etiqueta tom="feita">✓ Emitida {p.numero}</Etiqueta>
      </a>
    ) : (
      <Etiqueta tom="feita">✓ Emitida {p.numero}</Etiqueta>
    )
  } else if (p.estado === 'a_emitir') {
    estado = <Etiqueta tom="cinza">A emitir…</Etiqueta>
  } else if (p.problemas.length > 0) {
    const etiqueta = (
      <span title={p.problemas.join(' ')}>
        <Etiqueta tom="vermelho">Rever</Etiqueta>
      </span>
    )
    estado = ehAdmin ? (
      <Link href={`/painel/admin/faturas#pedido-${p.id}`} className="hover:underline">
        {etiqueta}
      </Link>
    ) : (
      etiqueta
    )
  } else if (p.estado === 'erro') {
    estado = (
      <span title={p.erro ?? undefined}>
        <Etiqueta tom="vermelho">Erro · tentar outra vez</Etiqueta>
      </span>
    )
  } else {
    estado = <Etiqueta tom={l.confirmado ? 'pronta' : 'cinza'}>{l.confirmado ? 'Pronta a emitir' : 'Por emitir'}</Etiqueta>
  }

  return (
    <li className="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-1 px-4 py-2.5 sm:grid-cols-[auto_minmax(0,1.3fr)_minmax(0,1.3fr)_6.5rem_minmax(0,0.9fr)_minmax(0,1.6fr)_5.5rem]">
      <span className="row-span-2 sm:row-span-1">
        <CaixaRecebido linha={origem} confirmado={l.confirmado} />
      </span>
      <span className="min-w-0 truncate text-sm font-medium text-foreground">{l.cliente}</span>
      <span className="text-right text-sm font-semibold tabular-nums text-foreground sm:order-last">{euros(l.valor)}</span>
      <span className="col-span-2 min-w-0 truncate text-xs text-muted sm:col-span-1 sm:text-sm sm:text-foreground/80">
        {l.descricao}
        <span className="sm:hidden"> · {l.metodo}{l.recebidoPor ? ` · ${l.recebidoPor}` : ''}</span>
      </span>
      <span className="hidden text-sm text-foreground/80 sm:block">{l.metodo}</span>
      <span className="hidden truncate text-sm text-muted sm:block">{l.recebidoPor ?? '—'}</span>
      <span className="col-span-3 flex flex-wrap items-center gap-1.5 sm:col-span-1">
        {p && p.estado !== 'rejeitada' && (
          <Etiqueta tom={p.temNif ? 'forte' : 'cinza'}>
            {p.consumidorFinal ? 'Sem contribuinte' : p.temNif ? 'NIF' : 'Sem NIF'}
          </Etiqueta>
        )}
        {estado}
      </span>
    </li>
  )
}

// Só na Administração: os totais do mês por método.
function TotaisDoMes({ linhas }: { linhas: LinhaFaturacao[] }) {
  const totais = totaisPorMetodo(linhas)
  const total = linhas.reduce((s, l) => s + l.valor, 0)
  const porEmitir = linhas.filter(faltaFaturar).length
  return (
    <div className="rc-cascata mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      <StatCard destaque icone={Euro} label="Total do mês" valor={euros(total)} sufixo={`${porEmitir} por faturar`} />
      {totais.map((t) => {
        const tudo = t.confirmados === t.n
        return (
          <div key={t.metodo} className="rounded-2xl border border-border-subtle bg-surface p-3.5 shadow-card sm:p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">{t.metodo}</p>
            <p className="mt-1.5 text-2xl leading-none font-medium tracking-[-0.025em] tabular-nums text-foreground sm:text-[26px]">
              <NumeroQueConta valor={euros(t.valor)} />
            </p>
            {/* Parte confirmada (fecho de caixa ou extrato) a dourado. */}
            <div className="mt-2.5 h-1.5 rounded-full bg-[color:var(--calha)]" aria-hidden>
              <div className="rc-cresce-x h-full rounded-full bg-serie-1" style={{ width: `${t.n > 0 ? (t.confirmados / t.n) * 100 : 0}%` }} />
            </div>
            <p className={`mt-1.5 text-xs ${tudo ? 'text-muted' : 'text-atencao'}`}>
              {t.confirmados} de {t.n} confirmados
            </p>
          </div>
        )
      })}
    </div>
  )
}

// Meses com pedidos de fatura por emitir (pendentes ou com erro), para
// não ficarem esquecidos noutro mês.
async function mesesComFaturasPorEmitir(supabase: SupabaseClient, estudioIds: number[]): Promise<{ mes: string; n: number }[]> {
  if (estudioIds.length === 0) return []
  const { data } = await supabase
    .from('pedidos_fatura')
    .select('pagamento:pagamentos(data_pagamento, anulado_em), receita:receitas_outras(data, anulado_em)')
    .in('estudio_id', estudioIds)
    .in('estado', ['pendente', 'erro'])
  const conta = new Map<string, number>()
  for (const p of (data ?? []) as unknown as {
    pagamento: { data_pagamento: string; anulado_em: string | null } | null
    receita: { data: string; anulado_em: string | null } | null
  }[]) {
    const origem = p.pagamento ?? p.receita
    if (!origem || origem.anulado_em) continue
    const data = 'data_pagamento' in origem ? origem.data_pagamento : origem.data
    const mes = data.slice(0, 7)
    conta.set(mes, (conta.get(mes) ?? 0) + 1)
  }
  return [...conta.entries()].map(([mes, n]) => ({ mes, n })).sort((a, b) => a.mes.localeCompare(b.mes))
}
