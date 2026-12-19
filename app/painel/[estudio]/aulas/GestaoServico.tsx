import Link from '@/components/LinkRapido'
import { AlertTriangle, CalendarX2, ChevronRight, ClipboardList, CreditCard, Users } from 'lucide-react'
import { ESTADOS_CLIENTE } from '@/lib/data/constantes'
import { fmt } from '@/lib/data/presencas'
import { emAtraso, semAulaMarcada, DIAS_SEM_AULA, type ClienteDoServico, type ResumoServico } from '@/lib/data/gestaoServicoGrupo'
import Ajuda from '@/components/Ajuda'
import SubmitButton from '@/components/SubmitButton'
import { nomeDoMes, type EstadoPlanoMes } from '@/lib/data/planoDoMes'
import { planoDoMes } from '../treinos/[clienteId]/treino/actions'

function Etiqueta({ estado }: { estado: string }) {
  const cor = ESTADOS_CLIENTE[estado as keyof typeof ESTADOS_CLIENTE] ?? ESTADOS_CLIENTE.Ativo
  return (
    <span className="rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ background: cor.bg, color: cor.tx }}>
      {cor.label}
    </span>
  )
}

// Os números de um serviço numa faixa compacta. Os que pedem atenção
// (pagamentos em atraso, sem aulas) ficam a vermelho e levam à lista.
export function ResumoFaixa({ resumo, hrefClientes }: { resumo: ResumoServico; hrefClientes: string }) {
  const itens: { valor: string | number; rotulo: string; alerta?: boolean }[] = [
    { valor: resumo.ativos, rotulo: 'Ativos' },
    { valor: resumo.pendentes, rotulo: 'Pendentes' },
    { valor: resumo.emAtraso, rotulo: 'Pagamentos em atraso', alerta: resumo.emAtraso > 0 },
    { valor: resumo.semAulasMarcadas, rotulo: `Sem aulas (${DIAS_SEM_AULA} dias)`, alerta: resumo.semAulasMarcadas > 0 },
    { valor: resumo.tambemPt, rotulo: 'Também PT' },
    { valor: resumo.ocupacaoSemana == null ? '—' : `${resumo.ocupacaoSemana}%`, rotulo: `Ocupação · ${resumo.aulasSemana} aulas` },
  ]
  return (
    <div className="mt-3 grid grid-cols-3 overflow-hidden rounded-xl border border-border-subtle bg-surface sm:flex sm:divide-x sm:divide-border-subtle">
      {itens.map((i) => {
        const conteudo = (
          <>
            <p className={`font-mono text-lg font-semibold leading-tight tabular-nums ${i.alerta ? 'text-red-600' : 'text-foreground'}`}>{i.valor}</p>
            <p className="truncate text-[11px] text-muted">{i.rotulo}</p>
          </>
        )
        const cls = 'block min-w-0 flex-1 px-3 py-2 max-sm:border-b max-sm:border-border-subtle'
        return i.alerta ? (
          <Link key={i.rotulo} href={hrefClientes} scroll={false} className={`${cls} hover:bg-red-50/60 dark:hover:bg-red-950/30`}>
            {conteudo}
          </Link>
        ) : (
          <div key={i.rotulo} className={cls}>
            {conteudo}
          </div>
        )
      })}
    </div>
  )
}

// Na pasta "Aulas de grupo": uma linha por serviço com os mesmos números
// e o atalho para a página dele.
export function ResumoServicos({ slug, linhas }: { slug: string; linhas: { chave: string; nome: string; resumo: ResumoServico }[] }) {
  return (
    <div className="mt-3 overflow-x-auto rounded-xl border border-border-subtle bg-surface">
      <table className="w-full min-w-[560px] text-sm">
        <thead>
          <tr className="border-b border-border-subtle text-left text-[11px] uppercase tracking-wide text-muted">
            <th className="px-3 py-2 font-semibold">Serviço</th>
            <th className="px-3 py-2 text-right font-semibold">Ativos</th>
            <th className="px-3 py-2 text-right font-semibold">Pendentes</th>
            <th className="px-3 py-2 text-right font-semibold">Em atraso</th>
            <th className="px-3 py-2 text-right font-semibold">Sem aulas</th>
            <th className="px-3 py-2 text-right font-semibold">Ocupação</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-subtle">
          {linhas.map(({ chave, nome, resumo }) => (
            <tr key={chave}>
              <td className="px-3 py-1.5">
                <Link href={`/painel/${slug}/${chave}`} className="inline-flex items-center gap-1 font-semibold text-foreground hover:underline">
                  {nome} <ChevronRight className="h-3.5 w-3.5 text-muted" />
                </Link>
              </td>
              <td className="px-3 py-1.5 text-right font-mono tabular-nums">{resumo.ativos}</td>
              <td className="px-3 py-1.5 text-right font-mono tabular-nums text-muted">{resumo.pendentes}</td>
              <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                <Link href={`/painel/${slug}/${chave}?vista=clientes`} className={resumo.emAtraso > 0 ? 'font-semibold text-red-600 hover:underline' : 'text-muted'}>
                  {resumo.emAtraso}
                </Link>
              </td>
              <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                <Link
                  href={`/painel/${slug}/${chave}?vista=clientes`}
                  className={resumo.semAulasMarcadas > 0 ? 'font-semibold text-red-600 hover:underline' : 'text-muted'}
                >
                  {resumo.semAulasMarcadas}
                </Link>
              </td>
              <td className="px-3 py-1.5 text-right font-mono tabular-nums text-muted">
                {resumo.ocupacaoSemana == null ? '—' : `${resumo.ocupacaoSemana}%`}
                <span className="text-[11px]"> · {resumo.aulasSemana} aulas</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// Gestão isolada de um serviço de grupo: o que precisa de atenção
// (pagamentos em atraso, ativos sem aulas marcadas) e a lista de clientes
// do serviço — os que só fazem este serviço e os que também fazem PT.
export default function GestaoServico({
  slug,
  servicoNome,
  clientes,
  hoje,
  mostrarInativos,
  hrefInativos,
  comPlano = false,
  planosDoMes = {},
}: {
  slug: string
  servicoNome: string
  clientes: ClienteDoServico[]
  hoje: string
  mostrarInativos: boolean
  hrefInativos: string
  // Treino Acompanhado: cada cliente pode ter um plano de treino
  // individual — o atalho leva aos planos dele (ver e criar).
  comPlano?: boolean
  // O plano do mês de cada cliente na app do cliente.
  planosDoMes?: Record<string, EstadoPlanoMes>
}) {
  const atrasados = clientes.filter(emAtraso)
  const semAula = clientes.filter((c) => semAulaMarcada(c, hoje))
  const lista = clientes.filter((c) => mostrarInativos || c.estado !== 'Inativo')
  const inativos = clientes.filter((c) => c.estado === 'Inativo').length

  return (
    <div className="mt-4 flex flex-col gap-4">

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <section className="rounded-xl border border-border-subtle bg-surface p-3">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-foreground">
            <CreditCard className="h-4 w-4 text-red-600" /> Pagamentos em atraso ({atrasados.length})
          </h2>
          <p className="text-xs text-muted">Só as mensalidades de {servicoNome} (as de PT ficam no PT).</p>
          <ul className="mt-2 flex flex-col divide-y divide-border-subtle">
            {atrasados.map((c) => (
              <li key={c.clienteId} className="flex flex-wrap items-center gap-2 py-1.5 text-sm">
                <Link href={`/painel/${slug}/clientes/${c.clienteId}`} className="flex-1 font-medium text-foreground hover:underline">
                  {c.nome}
                </Link>
                <span className="text-xs text-red-700 dark:text-red-300">{c.validoAte ? `venceu a ${fmt(c.validoAte)}` : 'ainda sem pagamentos'}</span>
                <Link
                  href={`/painel/${slug}/pagamentos/${c.clienteId}`}
                  className="rounded-full border border-border-strong bg-surface px-2.5 py-1 text-xs font-semibold hover:bg-brand/[.08]"
                >
                  Registar pagamento
                </Link>
              </li>
            ))}
            {atrasados.length === 0 && <li className="py-1.5 text-sm text-muted">Ninguém em atraso. 👍</li>}
          </ul>
        </section>

        <section className="rounded-xl border border-border-subtle bg-surface p-3">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-foreground">
            <CalendarX2 className="h-4 w-4 text-amber-600" /> Ativos sem aulas marcadas ({semAula.length})
          </h2>
          <p className="text-xs text-muted">Sem aulas nos próximos {DIAS_SEM_AULA} dias.</p>
          <ul className="mt-2 flex flex-col divide-y divide-border-subtle">
            {semAula.map((c) => (
              <li key={c.clienteId} className="flex flex-wrap items-center gap-2 py-1.5 text-sm">
                <Link href={`/painel/${slug}/clientes/${c.clienteId}`} className="flex-1 font-medium text-foreground hover:underline">
                  {c.nome}
                </Link>
                <span className="text-xs text-muted">
                  {c.proximaAula ? `próxima a ${fmt(c.proximaAula)}` : c.ultimaPresenca ? `última aula a ${fmt(c.ultimaPresenca)}` : 'ainda sem aulas'}
                </span>
                {c.telefone && <span className="text-xs text-muted">{c.telefone}</span>}
              </li>
            ))}
            {semAula.length === 0 && <li className="py-1.5 text-sm text-muted">Todos os ativos têm aulas marcadas. 👍</li>}
          </ul>
        </section>
      </div>

      <section className="rounded-xl border border-border-subtle bg-surface p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-foreground">
            <Users className="h-4 w-4" /> Clientes de {servicoNome} ({lista.length})
          </h2>
          {inativos > 0 && (
            <Link href={hrefInativos} scroll={false} className="text-xs font-semibold text-muted underline">
              {mostrarInativos ? 'Esconder inativos' : `Mostrar também os inativos (${inativos})`}
            </Link>
          )}
        </div>
        <Ajuda>
          Para inscrever alguém neste serviço: na ficha do cliente, Editar ficha → Serviços. Quem também faz PT aparece aqui e no
          PT, com o estado de cada lado.
        </Ajuda>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-muted">
                <th className="py-1.5 pr-2 font-semibold">Cliente</th>
                <th className="py-1.5 pr-2 font-semibold">Estado</th>
                <th className="py-1.5 pr-2 font-semibold">Pagamento</th>
                <th className="py-1.5 pr-2 font-semibold">Próxima aula</th>
                <th className="py-1.5 pr-2 font-semibold">Aulas este mês</th>
                <th className="py-1.5 pr-2 font-semibold">Também PT</th>
                {comPlano && <th className="py-1.5 font-semibold max-sm:hidden">Plano na app</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {lista.map((c) => (
                <tr key={c.clienteId}>
                  <td className="py-1.5 pr-2">
                    <Link href={`/painel/${slug}/clientes/${c.clienteId}`} className="font-medium text-foreground hover:underline">
                      {c.nome}
                    </Link>
                    {c.numeroSocio && <span className="ml-1.5 font-mono text-xs text-muted">{c.numeroSocio}</span>}
                    {/* No telemóvel a tabela desliza para o lado e a coluna
                        do plano fica fora do ecrã: o atalho vem também aqui. */}
                    {comPlano && (
                      <div className="mt-1 sm:hidden">
                        <PlanoDoMes slug={slug} clienteId={c.clienteId} estado={planosDoMes[c.clienteId] ?? { tipo: 'nenhum' }} hoje={hoje} />
                      </div>
                    )}
                  </td>
                  <td className="py-1.5 pr-2">
                    <Etiqueta estado={c.estado} />
                  </td>
                  <td className={`py-1.5 pr-2 text-xs ${emAtraso(c) ? 'text-red-700 dark:text-red-300' : 'text-muted'}`}>
                    {c.validoAte ? `${c.emDia ? 'válido até' : 'venceu a'} ${fmt(c.validoAte)}` : 'sem pagamentos'}
                  </td>
                  <td className="py-1.5 pr-2 text-xs text-muted">{c.proximaAula ? fmt(c.proximaAula) : '—'}</td>
                  <td className="py-1.5 pr-2 text-xs text-muted">{c.presencasMes}</td>
                  <td className="py-1.5 pr-2">{c.estadoPt ? <Etiqueta estado={c.estadoPt} /> : <span className="text-xs text-muted">—</span>}</td>
                  {comPlano && (
                    <td className="py-1.5 max-sm:hidden">
                      <PlanoDoMes slug={slug} clienteId={c.clienteId} estado={planosDoMes[c.clienteId] ?? { tipo: 'nenhum' }} hoje={hoje} />
                    </td>
                  )}
                </tr>
              ))}
              {lista.length === 0 && (
                <tr>
                  <td colSpan={comPlano ? 7 : 6} className="py-3 text-sm text-muted">
                    <AlertTriangle className="mr-1 inline h-4 w-4" />
                    Ainda não há clientes inscritos em {servicoNome}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

// O plano do mês de um cliente de Treino Acompanhado: o que está na app
// e o botão para o pôr lá (criar o deste mês, ou pôr na app o que já há).
function PlanoDoMes({ slug, clienteId, estado, hoje }: { slug: string; clienteId: string; estado: EstadoPlanoMes; hoje: string }) {
  const mes = nomeDoMes(hoje)
  const botao = 'inline-flex items-center gap-1 rounded-full bg-brand px-2.5 py-1 text-xs font-bold text-black hover:bg-brand-strong'
  if (estado.tipo === 'na_app') {
    return (
      <span className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-foreground">Plano de {mes} · na app</span>
        <Link
          href={`/painel/${slug}/treinos/${clienteId}/treino/${estado.id}`}
          className="inline-flex items-center gap-1 rounded-full border border-border-strong bg-surface px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-brand/[.08]"
        >
          <ClipboardList className="h-3.5 w-3.5" /> Editar
        </Link>
      </span>
    )
  }
  return (
    <form action={planoDoMes} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="estudio_slug" value={slug} />
      <input type="hidden" name="cliente_id" value={clienteId} />
      {estado.tipo === 'fora' && <input type="hidden" name="plano_id" value={estado.id} />}
      <span className="text-xs font-semibold text-red-700 dark:text-red-300">
        {estado.tipo === 'fora' ? `Plano de ${fmt(estado.data)} fora da app` : estado.tipo === 'antigo' ? `Na app: plano de ${estado.mes}` : 'Sem plano na app'}
      </span>
      <SubmitButton pendingText="A abrir…" className={botao}>
        {estado.tipo === 'fora' ? 'Pôr na app' : `Criar plano de ${mes}`}
      </SubmitButton>
    </form>
  )
}
