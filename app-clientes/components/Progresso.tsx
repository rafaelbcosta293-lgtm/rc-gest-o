import { ArrowDownRight, ArrowUpRight, CalendarClock, ChevronDown, ClipboardList, Minus } from 'lucide-react'
import NumeroQueConta from '@/components/NumeroQueConta'
import GraficoLinha from '@/components/GraficoLinha'
import QuandoVisivel from '@/components/QuandoVisivel'
import { Cartao, Seccao, Vazio } from '@/components/ui'
import type { Avaliacao, Presenca } from '@/lib/dados'
import { dataCurta, hojeLisboa, nomeMes } from '@/lib/datas'
import { criarSupabase } from '@/lib/supabase'
import { objetivoDoMes, plural, presencasPorMes, variacao } from '@/lib/vistas'

const num = (v: number | null, casas = 1) => (v == null ? '—' : Number(v).toLocaleString('pt-PT', { maximumFractionDigits: casas }))

// Variação desde a primeira avaliação. Só se dá "bom/menos bom" onde o
// sentido é claro (massa gorda a descer, massa muscular a subir); no peso
// e no IMC depende do objetivo de cada pessoa, por isso fica neutro.
function Variacao({ valor, unidade, bom }: { valor: number | null; unidade: string; bom?: 'descer' | 'subir' }) {
  if (valor == null) return null
  const Icone = valor === 0 ? Minus : valor < 0 ? ArrowDownRight : ArrowUpRight
  const cor = !bom || valor === 0 ? 'bg-soft text-muted' : (bom === 'descer' ? valor < 0 : valor > 0) ? 'bg-ok-fundo text-ok-texto' : 'bg-aviso-fundo text-aviso-texto'
  return (
    <p className={`mt-2 inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${cor}`}>
      <Icone className="h-3.5 w-3.5" />
      {valor === 0 ? 'igual' : `${valor > 0 ? '+' : '−'}${num(Math.abs(valor))}${unidade ? ` ${unidade}` : ''}`}
    </p>
  )
}

// Avaliação física e assiduidade (no separador "Eu").
// parte: a avaliação física tem página própria (Eu → Avaliação física); a
// assiduidade fica na página Eu (pedido de 30 dez 2026).
export default async function Progresso({ parte }: { parte: 'avaliacao' | 'assiduidade' }) {
  const hoje = hojeLisboa()
  const supabase = await criarSupabase()
  // Dois anos chegam para os gráficos (6 meses) e para o objetivo do mês.
  const desde = `${Number(hoje.slice(0, 4)) - 2}${hoje.slice(4)}`
  const [{ data: presData, error: e1 }, { data: avData, error: e2 }] = await Promise.all([
    supabase.from('presencas').select('id, data, estado, tipo').gte('data', desde).order('data', { ascending: false }),
    supabase
      .from('avaliacoes')
      .select('id, data, peso_kg, massa_gorda_pct, massa_muscular_kg, gordura_visceral, hidratacao_pct, imc, idade_metabolica, proxima_reavaliacao')
      .order('data', { ascending: false }),
  ])
  if (e1 || e2) throw new Error((e1 ?? e2)!.message)
  const presencas = (presData ?? []) as Presenca[]
  const avaliacoes = (avData ?? []) as Avaliacao[]
  const todosMeses = presencasPorMes(presencas)
  const meses = todosMeses.slice(0, 6)
  const mesAtual = hoje.slice(0, 7)
  const { feitas, objetivo } = objetivoDoMes(todosMeses, mesAtual)
  type Campo = 'peso_kg' | 'massa_gorda_pct' | 'massa_muscular_kg' | 'gordura_visceral' | 'hidratacao_pct' | 'idade_metabolica'
  const evolucao = (campo: Campo) => avaliacoes.filter((a) => a[campo] != null).map((a) => ({ data: a.data, valor: Number(a[campo]) }))
  // Um gráfico por medida com pelo menos 2 avaliações (pedido do Rafael,
  // 18 de dezembro de 2026: também visceral, hidratação e idade metabólica).
  const graficos = (
    [
      { titulo: 'Peso', campo: 'peso_kg', unidade: 'kg' },
      { titulo: 'Massa gorda', campo: 'massa_gorda_pct', unidade: '%' },
      { titulo: 'Massa muscular', campo: 'massa_muscular_kg', unidade: 'kg' },
      { titulo: 'Gordura visceral', campo: 'gordura_visceral', unidade: '' },
      { titulo: 'Hidratação', campo: 'hidratacao_pct', unidade: '%' },
      { titulo: 'Idade metabólica', campo: 'idade_metabolica', unidade: 'anos' },
    ] as { titulo: string; campo: Campo; unidade: string }[]
  )
    .map((g) => ({ ...g, pontos: evolucao(g.campo) }))
    .filter((g) => g.pontos.length > 1)
  const maximo = Math.max(1, ...meses.map((m) => m.presentes))
  const ultima = avaliacoes[0]
  const primeira = avaliacoes[avaliacoes.length - 1]
  const varias = avaliacoes.length > 1

  const principais = ultima
    ? [
        { rotulo: 'Peso', v: ultima.peso_kg, u: 'kg', d: variacao(primeira.peso_kg, ultima.peso_kg), bom: undefined },
        { rotulo: 'Massa gorda', v: ultima.massa_gorda_pct, u: '%', d: variacao(primeira.massa_gorda_pct, ultima.massa_gorda_pct), bom: 'descer' as const },
        { rotulo: 'Massa muscular', v: ultima.massa_muscular_kg, u: 'kg', d: variacao(primeira.massa_muscular_kg, ultima.massa_muscular_kg), bom: 'subir' as const },
        { rotulo: 'IMC', v: ultima.imc, u: '', d: variacao(primeira.imc, ultima.imc), bom: undefined },
      ]
    : []
  const outros = ultima
    ? [
        { rotulo: 'Gordura visceral', v: ultima.gordura_visceral, u: '' },
        { rotulo: 'Hidratação', v: ultima.hidratacao_pct, u: '%' },
        { rotulo: 'Idade metabólica', v: ultima.idade_metabolica, u: 'anos' },
      ].filter((o) => o.v != null)
    : []

  return (
    <>
      {parte === 'avaliacao' && (
      <Seccao titulo="Avaliação física">
        {!ultima ? (
          <Vazio Icone={ClipboardList} titulo="Ainda sem avaliações">
            Os resultados da sua primeira avaliação aparecem aqui.
          </Vazio>
        ) : (
          <>
            {/* Um só nível de caixas: os quatro números soltos, cada um no seu cartão. */}
            <p className="-mt-1 mb-2 px-1 text-sm text-muted">Última avaliação · {dataCurta(ultima.data, hoje)}</p>
            <dl className="grid grid-cols-2 gap-2.5">
              {principais.map((m) => (
                <Cartao key={m.rotulo} className="p-4">
                  <dt className="text-[0.8rem] font-medium text-muted">{m.rotulo}</dt>
                  <dd className="mt-1 text-[1.75rem] leading-none font-semibold tracking-[-0.03em] tabular-nums">
                    <NumeroQueConta valor={num(m.v)} />
                    {m.v != null && m.u && <span className="ml-1 text-[0.8rem] font-medium tracking-normal text-muted">{m.u}</span>}
                  </dd>
                  {varias && <Variacao valor={m.d} unidade={m.u} bom={m.bom} />}
                </Cartao>
              ))}
            </dl>
            {varias && <p className="mt-2 px-1 text-xs leading-snug text-faint">Variação desde a primeira avaliação, em {dataCurta(primeira.data, hoje)}.</p>}
            {(outros.length > 0 || ultima.proxima_reavaliacao) && (
              <Cartao className="mt-3 divide-y divide-border/60 px-4 text-sm">
                {outros.map((o) => (
                  <div key={o.rotulo} className="flex items-center justify-between py-3">
                    <span className="text-muted">{o.rotulo}</span>
                    <span className="font-semibold tabular-nums">
                      {num(o.v)}
                      {o.u ? ` ${o.u}` : ''}
                    </span>
                  </div>
                ))}
                {ultima.proxima_reavaliacao && (
                  <p className="flex items-center gap-2 py-3 text-brand-ink">
                    <CalendarClock className="h-4 w-4 shrink-0" />
                    <span>
                      Próxima reavaliação prevista para <span className="font-semibold">{dataCurta(ultima.proxima_reavaliacao, hoje)}</span>.
                    </span>
                  </p>
                )}
              </Cartao>
            )}

            {graficos.length > 0 && (
              <div className="mt-5">
                <p className="mb-2 px-1 text-[0.8rem] font-semibold tracking-[0.1em] text-label uppercase">Evolução</p>
                <div className="grid gap-2.5">
                  {graficos.map((g) => (
                    <GraficoLinha key={g.campo} titulo={g.titulo} pontos={g.pontos} unidade={g.unidade} hoje={hoje} />
                  ))}
                </div>
              </div>
            )}

            {varias && (
              // Recolhido por omissão, para encurtar o ecrã.
              <details className="group cartao mt-3 overflow-hidden rounded-[18px]">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 font-semibold [&::-webkit-details-marker]:hidden">
                  Histórico
                  <ChevronDown className="h-5 w-5 text-faint transition-transform duration-200 group-open:rotate-180" />
                </summary>
                <table className="w-full text-sm">
                  <caption className="sr-only">Histórico das avaliações</caption>
                  <thead>
                    <tr className="text-xs text-muted">
                      <th scope="col" className="py-2 pr-2 pl-4 text-left font-medium">
                        Data
                      </th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">
                        Peso
                      </th>
                      <th scope="col" className="px-2 py-2 text-right font-medium">
                        M. gorda
                      </th>
                      <th scope="col" className="py-2 pr-4 pl-2 text-right font-medium">
                        M. muscular
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60 border-t border-border/60 tabular-nums">
                    {avaliacoes.map((a) => (
                      <tr key={a.id}>
                        <td className="py-2.5 pr-2 pl-4 whitespace-nowrap">{dataCurta(a.data, hoje)}</td>
                        <td className="px-2 py-2.5 text-right whitespace-nowrap">{num(a.peso_kg)} kg</td>
                        <td className="px-2 py-2.5 text-right whitespace-nowrap">{num(a.massa_gorda_pct)} %</td>
                        <td className="py-2.5 pr-4 pl-2 text-right whitespace-nowrap">{num(a.massa_muscular_kg)} kg</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            )}
          </>
        )}
      </Seccao>
      )}

      {parte === 'assiduidade' && (
      <Seccao titulo="Assiduidade">
        {meses.length === 0 ? (
          <Vazio Icone={ClipboardList} titulo="Ainda sem presenças">
            As suas presenças aparecem aqui.
          </Vazio>
        ) : (
          // Um só cartão, sem caixas lá dentro. As barras crescem quando entram no ecrã.
          <Cartao className="p-4">
            <QuandoVisivel>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[0.8rem] font-medium text-muted">Este mês</p>
                {objetivo != null && <p className="text-[0.8rem] font-medium text-muted tabular-nums">Objetivo: {objetivo}</p>}
              </div>
              <p className="mt-1 text-[1.75rem] leading-none font-semibold tracking-[-0.03em] tabular-nums">
                <NumeroQueConta valor={feitas} /> <span className="text-[0.8rem] font-medium tracking-normal text-muted">{feitas === 1 ? 'presença' : 'presenças'}</span>
              </p>
              {objetivo != null && (
                <>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-track" role="img" aria-label={`${feitas} de ${objetivo} presenças do objetivo deste mês`}>
                    <div className="rc-cresce-x h-full rounded-full bg-brand-strong" style={{ width: `${Math.min(100, (feitas / objetivo) * 100)}%` }} />
                  </div>
                  <p className="mt-2 text-xs leading-snug text-muted">
                    {feitas >= objetivo ? 'Objetivo atingido. Continue assim!' : `Faltam ${objetivo - feitas} para igualar a sua média dos últimos meses.`}
                  </p>
                </>
              )}
              <p className="mt-5 border-t border-border/60 pt-4 text-sm text-muted">{meses.length === 1 ? 'Presenças no último mês' : `Presenças nos últimos ${plural(meses.length, 'mês', 'meses')}`}</p>
              <ul className="mt-3 space-y-3">
                {meses.map((m, i) => (
                  <li key={m.mes}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-medium first-letter:uppercase">{nomeMes(m.mes)}</span>
                      <span className="tabular-nums">
                        <span className="font-semibold">{m.presentes}</span>
                        {m.faltas > 0 && <span className="text-muted"> · {plural(m.faltas, 'falta', 'faltas')}</span>}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-track">
                      <div
                        className={`rc-cresce-x h-full rounded-full ${m.mes === mesAtual ? 'bg-brand-strong' : 'bg-nogueira/45'}`}
                        style={{ width: `${(m.presentes / maximo) * 100}%`, ['--i' as string]: i }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </QuandoVisivel>
          </Cartao>
        )}
      </Seccao>
      )}
    </>
  )
}
