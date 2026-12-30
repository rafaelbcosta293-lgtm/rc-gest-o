import { ArrowDownRight, ArrowUpRight, CalendarClock, ClipboardList, Minus } from 'lucide-react'
import GraficoLinha from '@/components/GraficoLinha'
import NumeroQueConta from '@/components/NumeroQueConta'
import { Cartao, Seccao, TituloPagina, Vazio, Voltar } from '@/components/ui'
import { composicao, idadeMetabolicaVsReal, MEDIDAS, tomDaVariacao, variacoes, zonaImc, zonaVisceral, type AvaliacaoCompleta, type Tom } from '@/lib/avaliacao'
import { contaAtual } from '@/lib/dados'
import { dataCurta, hojeLisboa } from '@/lib/datas'
import { criarSupabase } from '@/lib/supabase'
import { plural } from '@/lib/vistas'

export const metadata = { title: 'Avaliação física' }

const num = (v: number | null, casas = 1) => (v == null ? '—' : Number(v).toLocaleString('pt-PT', { maximumFractionDigits: casas }))
const TOM: Record<Tom, string> = { ok: 'bg-ok-fundo text-ok-texto', aviso: 'bg-aviso-fundo text-aviso-texto', neutro: 'bg-soft text-muted' }

function Chip({ d, unidade, casas, bom, rotulo }: { d: number | null; unidade: string; casas: number; bom?: 'subir' | 'descer'; rotulo: string }) {
  if (d == null) return null
  const Icone = d === 0 ? Minus : d < 0 ? ArrowDownRight : ArrowUpRight
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${TOM[tomDaVariacao(d, bom)]}`}>
      <Icone className="h-3.5 w-3.5" aria-hidden />
      {d === 0 ? 'igual' : `${d > 0 ? '+' : '−'}${num(Math.abs(d), casas)}${unidade ? ` ${unidade}` : ''}`}
      <span className="font-medium opacity-80"> {rotulo}</span>
    </span>
  )
}

// Avaliação física em página própria, mais detalhada (30 dez 2026):
// composição do peso, cada indicador com a variação desde a avaliação
// anterior e desde a primeira, referências, gráficos e o histórico todo.
export default async function AvaliacaoPage() {
  const hoje = hojeLisboa()
  const [conta, supabase] = await Promise.all([contaAtual(), criarSupabase()])
  const { data, error } = await supabase
    .from('avaliacoes')
    .select(
      'id, data, peso_kg, altura_cm, massa_gorda_pct, massa_gorda_kg, massa_magra_kg, massa_muscular_kg, gordura_visceral, hidratacao_pct, metabolismo_kcal, idade_metabolica, imc, proxima_reavaliacao'
    )
    .order('data', { ascending: false })
  if (error) throw new Error(error.message)
  const avaliacoes = (data ?? []) as AvaliacaoCompleta[]
  const ultima = avaliacoes[0]
  const primeira = avaliacoes[avaliacoes.length - 1]

  if (!ultima) {
    return (
      <div className="rc-cascata">
        <Voltar href="/eu">Eu</Voltar>
        <TituloPagina titulo="Avaliação física" />
        <div className="mt-4">
          <Vazio Icone={ClipboardList} titulo="Ainda sem avaliações">
            Os resultados da sua primeira avaliação aparecem aqui.
          </Vazio>
        </div>
      </div>
    )
  }

  const comp = composicao(ultima)
  const idadeReal = conta.perfil?.idade ?? null
  const referencia = (campo: string) =>
    campo === 'imc' ? zonaImc(ultima.imc) : campo === 'gordura_visceral' ? zonaVisceral(ultima.gordura_visceral) : campo === 'idade_metabolica' ? idadeMetabolicaVsReal(ultima.idade_metabolica, idadeReal) : null
  const indicadores = MEDIDAS.map((m) => ({ ...m, ...variacoes(avaliacoes, m.campo), ref: referencia(m.campo) })).filter((m) => m.atual != null)
  const graficos = MEDIDAS.map((m) => ({ ...m, pontos: avaliacoes.filter((a) => a[m.campo] != null).map((a) => ({ data: a.data, valor: Number(a[m.campo]) })) })).filter(
    (g) => g.pontos.length > 1
  )
  const colunas = MEDIDAS.filter((m) => avaliacoes.some((a) => a[m.campo] != null))

  return (
    <div className="rc-cascata">
      <Voltar href="/eu">Eu</Voltar>
      <TituloPagina
        titulo="Avaliação física"
        subtitulo={
          <>
            Última a {dataCurta(ultima.data, hoje)} · {plural(avaliacoes.length, 'avaliação', 'avaliações')}
            {avaliacoes.length > 1 && <> desde {dataCurta(primeira.data, hoje)}</>}
          </>
        }
      />

      {ultima.proxima_reavaliacao && (
        <p className="mt-3 flex items-center gap-2 rounded-[14px] bg-brand/15 px-3.5 py-2.5 text-sm text-brand-ink">
          <CalendarClock className="h-4 w-4 shrink-0" aria-hidden />
          <span>
            Próxima reavaliação: <span className="font-semibold">{dataCurta(ultima.proxima_reavaliacao, hoje)}</span>
          </span>
        </p>
      )}

      {comp && (
        <Seccao titulo="Composição do peso">
          <Cartao className="p-4">
            <p className="text-[1.75rem] leading-none font-semibold tracking-[-0.03em] tabular-nums">
              <NumeroQueConta valor={num(ultima.peso_kg)} /> <span className="text-[0.8rem] font-medium tracking-normal text-muted">kg</span>
            </p>
            <div className="mt-3 flex h-3 gap-[2px]" role="img" aria-label={`Massa magra ${num(comp.magra)} kg, massa gorda ${num(comp.gorda)} kg`}>
              <div className="h-full rounded-l-full" style={{ width: `${100 - comp.pctGorda}%`, background: 'var(--brand)' }} />
              <div className="h-full rounded-r-full" style={{ width: `${comp.pctGorda}%`, background: 'var(--faint)' }} />
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="flex items-center gap-1.5 text-muted">
                  <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: 'var(--brand)' }} /> Massa magra
                </dt>
                <dd className="mt-0.5 font-semibold tabular-nums">
                  {num(comp.magra)} kg <span className="font-normal text-muted">· {num(100 - comp.pctGorda)} %</span>
                </dd>
              </div>
              <div>
                <dt className="flex items-center gap-1.5 text-muted">
                  <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: 'var(--faint)' }} /> Massa gorda
                </dt>
                <dd className="mt-0.5 font-semibold tabular-nums">
                  {num(comp.gorda)} kg <span className="font-normal text-muted">· {num(comp.pctGorda)} %</span>
                </dd>
              </div>
            </dl>
          </Cartao>
        </Seccao>
      )}

      <Seccao titulo="Indicadores">
        <Cartao className="divide-y divide-border/60 overflow-hidden">
          {indicadores.map((m) => (
            <div key={m.campo} className="px-4 py-3.5">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[0.95rem] font-semibold">{m.titulo}</p>
                <p className="text-[1.25rem] leading-none font-semibold tracking-[-0.02em] tabular-nums">
                  {num(m.atual, m.casas)}
                  {m.unidade && <span className="ml-1 text-[0.8rem] font-medium tracking-normal text-muted">{m.unidade}</span>}
                </p>
              </div>
              {(m.anterior != null || m.primeira != null || m.ref) && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <Chip d={m.anterior} unidade={m.unidade} casas={m.casas} bom={m.bom} rotulo="desde a anterior" />
                  <Chip d={m.primeira} unidade={m.unidade} casas={m.casas} bom={m.bom} rotulo="desde o início" />
                  {m.ref && <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${TOM[m.ref.tom]}`}>{m.ref.texto}</span>}
                </div>
              )}
            </div>
          ))}
        </Cartao>
        <p className="mt-2 px-1 text-xs leading-snug text-faint">As referências são gerais. O seu treinador explica o que contam no seu caso.</p>
      </Seccao>

      {graficos.length > 0 && (
        <Seccao titulo="Evolução">
          <div className="grid gap-2.5">
            {graficos.map((g) => (
              <GraficoLinha key={g.campo} titulo={g.titulo} pontos={g.pontos} unidade={g.unidade} hoje={hoje} casas={g.casas} />
            ))}
          </div>
        </Seccao>
      )}

      <Seccao titulo="Histórico">
        <Cartao className="overflow-x-auto">
          <table className="w-full text-sm whitespace-nowrap">
            <caption className="sr-only">Todas as avaliações</caption>
            <thead>
              <tr className="text-xs text-muted">
                <th scope="col" className="py-2 pr-2 pl-4 text-left font-medium">
                  Data
                </th>
                {colunas.map((c) => (
                  <th key={c.campo} scope="col" className="px-2 py-2 text-right font-medium last:pr-4">
                    {c.titulo}
                    {c.unidade && <span className="font-normal"> ({c.unidade})</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 border-t border-border/60 tabular-nums">
              {avaliacoes.map((a) => (
                <tr key={a.id}>
                  <td className="py-2.5 pr-2 pl-4">{dataCurta(a.data, hoje)}</td>
                  {colunas.map((c) => (
                    <td key={c.campo} className="px-2 py-2.5 text-right last:pr-4">
                      {num(a[c.campo], c.casas)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Cartao>
      </Seccao>
    </div>
  )
}
