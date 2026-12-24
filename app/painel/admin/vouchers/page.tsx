import Link from '@/components/LinkRapido'
import { Ban, CheckCircle2, Gift, Hourglass } from 'lucide-react'
import StatCard from '@/components/StatCard'
import CabecalhoPagina from '@/components/painel/CabecalhoPagina'
import SeparadoresAdmin from '@/components/painel/SeparadoresAdmin'
import BarrasPessoas from '@/components/painel/BarrasPessoas'
import { createClient } from '@/lib/supabase/server'
import { getEstudios, filtrarPorEstudio } from '@/lib/data/estudios'
import { areaBloqueada } from '@/lib/data/gate'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { fmt } from '@/lib/data/presencas'
import { corEstudio } from '@/lib/data/constantes'
import { estadoDoVoucher, resumoVouchers, ROTULO_ESTADO_VOUCHER, type EstadoVoucher } from '@/lib/data/vouchers'
import { Barra, BarraOpcoes, BarraPeriodo, BarraSeparador } from '@/components/Barra'
import PortaSenha from '@/components/PortaSenha'
import { desbloquearAdmin } from '../actions'
import Ajuda from '@/components/Ajuda'
import { FiltrosDaLista } from '@/components/filtros/FiltrosEscolha'
import { opcoesDe } from '@/components/filtros/opcoes'

const CARTAO = 'rounded-2xl border border-border-subtle bg-surface p-4 shadow-card sm:p-5'

export const metadata = { title: 'Vouchers' }

const ROTA = '/painel/admin/vouchers'

const eur = (v: number) => `€${v.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

type Linha = {
  id: string
  codigo: string
  estudio_id: number
  valor: number
  metodo: string
  data_venda: string
  comprador_nome: string
  comprador_telefone: string | null
  beneficiario_nome: string | null
  usar_ate: string | null
  nota: string | null
  usado_em: string | null
  anulado_em: string | null
  motivo_anulacao: string | null
  plano: { nome: string } | null
  cliente: { id: string; nome: string } | null
  quem: { nome: string } | null
}

const NOME_ESTADO: Record<string, string> = { por_usar: 'Por usar', usado: 'Usado', anulado: 'Anulado', expirado: 'Expirado' }

const FILTROS = [
  ['todos', 'Todos'],
  ['por_usar', 'Por usar'],
  ['usado', 'Usados'],
  ['anulado', 'Anulados'],
] as const
type Filtro = (typeof FILTROS)[number][0]

const COR_ESTADO: Record<EstadoVoucher, string> = {
  por_usar: 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200',
  expirado: 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  usado: 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200',
  anulado: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
}

// Vouchers de oferta: o que se vendeu no ano, o que já foi usado (e por
// quem) e o que ainda está por usar — que é treino que o estúdio já
// recebeu e ainda deve.
export default async function AdminVouchersPage({
  searchParams,
}: {
  searchParams: Promise<{ estudio?: string; ano?: string; estado?: string; erroSenha?: string }>
}) {
  const sp = await searchParams
  const supabase = await createClient()

  if (await areaBloqueada(supabase, 'admin')) {
    return <PortaSenha titulo="Administração — Vouchers" destino={ROTA} action={desbloquearAdmin} erro={sp.erroSenha} />
  }

  const estudios = filtrarPorEstudio(await getEstudios(supabase), sp.estudio)
  const estudioPorId = new Map(estudios.map((e) => [e.id, e]))
  const hoje = hojeEmLisboa()
  const ano = /^\d{4}$/.test(sp.ano ?? '') ? Number(sp.ano) : Number(hoje.slice(0, 4))
  const inicio = `${ano}-01-01`
  const fimExclusivo = `${ano + 1}-01-01`
  const filtro: Filtro = FILTROS.some(([f]) => f === sp.estado) ? (sp.estado as Filtro) : 'todos'

  // São poucos por ano: vêm todos de uma vez e as contas fazem-se aqui.
  const { data, error } = estudios.length
    ? await supabase
        .from('vouchers')
        .select(
          'id, codigo, estudio_id, valor, metodo, data_venda, comprador_nome, comprador_telefone, beneficiario_nome, usar_ate, nota, usado_em, anulado_em, motivo_anulacao, plano:planos(nome), cliente:clientes!usado_cliente_id(id, nome), quem:perfis!quem_fez(nome)'
        )
        .in('estudio_id', estudios.map((e) => e.id))
        .order('data_venda', { ascending: false })
        .order('codigo', { ascending: false })
        .limit(2000)
    : { data: [], error: null }
  if (error) throw new Error(error.message)

  const todos = (data ?? []) as unknown as Linha[]
  const resumo = resumoVouchers(
    todos.map((v) => ({ ...v, plano: v.plano?.nome ?? null })),
    inicio,
    fimExclusivo,
    hoje
  )

  // Na lista: os vendidos neste ano e, sempre, os que ainda estão por
  // usar (mesmo vendidos em anos anteriores).
  const comEstado = todos.map((v) => ({ ...v, estado: estadoDoVoucher(v, hoje) }))
  const daLista = comEstado.filter((v) => {
    const porUsar = v.estado === 'por_usar' || v.estado === 'expirado'
    const noAno = v.data_venda >= inicio && v.data_venda < fimExclusivo
    if (filtro === 'por_usar') return porUsar
    if (filtro === 'usado') return noAno && v.estado === 'usado'
    if (filtro === 'anulado') return noAno && v.estado === 'anulado'
    return noAno || porUsar
  })

  const qs = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries({ estudio: sp.estudio, ano: String(ano), estado: filtro === 'todos' ? undefined : filtro, ...extra })) {
      if (v) p.set(k, v)
    }
    return `${ROTA}?${p.toString()}`
  }
  const taxaUso = resumo.vendidos > 0 ? Math.round((resumo.usadosDoPeriodo / resumo.vendidos) * 100) : null

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <CabecalhoPagina titulo="Pagamentos" separadores={<SeparadoresAdmin grupo="pagamentos" ativo="vouchers" estudio={sp.estudio} />} dados={estudios.map((e) => e.nome).join(' + ')}>
        <Barra rotulo="Filtros">
          <BarraOpcoes opcoes={FILTROS.map(([f, nome]) => ({ href: qs({ estado: f === 'todos' ? undefined : f }), rotulo: nome, ativo: filtro === f }))} />
          <BarraSeparador />
          <BarraPeriodo className="max-sm:w-full" anterior={qs({ ano: String(ano - 1) })} seguinte={qs({ ano: String(ano + 1) })} titulo={String(ano)} largura="6ch" />
        </Barra>
      </CabecalhoPagina>

      <div className="rc-cascata mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard destaque icone={Gift} label={`Vendidos em ${ano}`} valor={eur(resumo.valorVendido)} sufixo={`${resumo.vendidos} ${resumo.vendidos === 1 ? 'voucher' : 'vouchers'}`} />
        <StatCard
          icone={Hourglass}
          label="Por usar"
          valor={resumo.porUsar}
          sufixo={`${eur(resumo.valorPorUsar)} já recebidos${resumo.expirados > 0 ? ` · ${resumo.expirados} com prazo passado` : ''}`}
          formula="De sempre: vouchers pagos com o treino ainda por dar."
        />
        <StatCard icone={CheckCircle2} label="Já usados" valor={resumo.usadosDoPeriodo} sufixo={taxaUso != null ? `${taxaUso} % dos vendidos em ${ano}` : undefined} />
        <StatCard icone={Ban} label="Anulados" valor={resumo.anulados} formula="Vendidos neste ano e anulados: não contam nas vendas." />
      </div>

      {resumo.porPlano.length > 0 && (
        <section className={`${CARTAO} mt-4`}>
          <h2 className="text-base font-semibold tracking-tight text-foreground">O que se oferece · {ano}</h2>
          <BarrasPessoas
            legenda={{ valor: 'Vendidos', parte: 'Já usados' }}
            linhas={resumo.porPlano.map((p) => ({
              id: p.plano,
              rotulo: p.plano,
              detalhe: `${p.vendidos} vendidos · ${p.usados} usados`,
              valor: p.vendidos,
              parte: p.usados,
              texto: eur(p.valor),
            }))}
          />
        </section>
      )}

      <h2 className="mt-8 text-xs font-semibold uppercase tracking-wider text-muted">
        Vouchers ({daLista.length})
      </h2>
      {daLista.length === 0 ? (
        <div className="mt-2 rounded-xl border border-dashed border-border-subtle p-8 text-center text-sm text-muted">
          {filtro === 'todos'
            ? `Sem vouchers vendidos em ${ano}. Vendem-se no estúdio, em Pagamentos → Vouchers de oferta.`
            : 'Nenhum voucher neste filtro.'}
        </div>
      ) : (
        <>
        <FiltrosDaLista
          lista="vouchers"
          procurar="Procurar código, nome, telefone…"
          className="mt-3"
          grupos={[
            { chave: 'vale', rotulo: 'Vale', opcoes: opcoesDe(daLista.map((v) => v.plano?.nome ?? '—')) },
            { chave: 'metodo', rotulo: 'Pagamento', opcoes: opcoesDe(daLista.map((v) => v.metodo)) },
            { chave: 'estado', rotulo: 'Estado', opcoes: opcoesDe(daLista.map((v) => NOME_ESTADO[v.estado] ?? v.estado)) },
            ...(estudios.length > 1 ? [{ chave: 'estudio', rotulo: 'Estúdio', opcoes: opcoesDe(daLista.map((v) => estudioPorId.get(v.estudio_id)?.nome ?? '—')) }] : []),
          ]}
        />
        <div data-lista="vouchers" className="mt-2 overflow-x-auto rounded-2xl border border-border-subtle shadow-card">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b border-border-subtle bg-border-subtle/40 text-left text-xs font-semibold uppercase tracking-wider text-muted">
                <th className="px-4 py-2.5">Código</th>
                <th className="px-4 py-2.5">Vale</th>
                <th className="px-4 py-2.5">Comprou</th>
                <th className="px-4 py-2.5">Para</th>
                <th className="px-4 py-2.5">Vendido</th>
                <th className="px-4 py-2.5">Estado</th>
                <th className="px-4 py-2.5 text-right">Pago</th>
              </tr>
            </thead>
            <tbody>
              {daLista.map((v) => {
                const est = estudioPorId.get(v.estudio_id)
                return (
                  <tr
                    key={v.id}
                    data-linha
                    data-pesquisa={[v.codigo, v.plano?.nome, v.comprador_nome, v.comprador_telefone, v.beneficiario_nome, v.cliente?.nome, v.nota].filter(Boolean).join(' ')}
                    data-f-vale={v.plano?.nome ?? '—'}
                    data-f-metodo={v.metodo || 'Sem valor'}
                    data-f-estado={NOME_ESTADO[v.estado] ?? v.estado}
                    data-f-estudio={est?.nome ?? '—'}
                    className={`border-t border-border-subtle bg-surface first:border-t-0 ${v.estado === 'anulado' ? 'opacity-60' : ''}`}>
                    <td className="px-4 py-3 font-mono font-semibold text-foreground">
                      {v.codigo}
                      {estudios.length > 1 && est && (
                        <span className="mt-0.5 flex items-center gap-1 font-sans text-xs font-normal text-muted">
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: corEstudio(est.slug).cor }} />
                          {est.nome}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-foreground">
                      {v.plano?.nome ?? '—'}
                      {v.nota && <span className="block text-xs text-muted">{v.nota}</span>}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {v.comprador_nome}
                      {v.comprador_telefone && <span className="block text-xs">{v.comprador_telefone}</span>}
                    </td>
                    <td className="px-4 py-3 text-muted">{v.beneficiario_nome ?? '—'}</td>
                    <td className="px-4 py-3 text-muted">
                      {fmt(v.data_venda)}
                      <span className="block text-xs">
                        {v.metodo}
                        {v.quem ? ` · ${v.quem.nome}` : ''}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${COR_ESTADO[v.estado]}`}>{ROTULO_ESTADO_VOUCHER[v.estado]}</span>
                      <span className="mt-1 block text-xs text-muted">
                        {v.estado === 'usado' && v.usado_em && (
                          <>
                            {v.cliente && est ? (
                              <Link href={`/painel/${est.slug}/pagamentos/${v.cliente.id}`} className="font-semibold underline">
                                {v.cliente.nome}
                              </Link>
                            ) : (
                              (v.cliente?.nome ?? 'cliente removido')
                            )}{' '}
                            · {fmt(v.usado_em.slice(0, 10))}
                          </>
                        )}
                        {v.estado === 'anulado' && v.anulado_em && `${fmt(v.anulado_em.slice(0, 10))}${v.motivo_anulacao ? ` · ${v.motivo_anulacao}` : ''}`}
                        {(v.estado === 'por_usar' || v.estado === 'expirado') && v.usar_ate && `usar até ${fmt(v.usar_ate)}`}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-foreground">{eur(Number(v.valor))}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        </>
      )}

      <Ajuda className="mt-4">
        O dinheiro de um voucher conta no dia em que é vendido (Financeiro e fecho de caixa, categoria «Voucher»). Quando é usado, o
        cliente fica com um pagamento do plano a 0 € — por isso nunca conta duas vezes.
      </Ajuda>
    </div>
  )
}
