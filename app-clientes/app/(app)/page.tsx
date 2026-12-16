import Link from 'next/link'
import { ArrowRight, CalendarPlus, ClipboardList, Clock, UserRound } from 'lucide-react'
import { Cartao, Etiqueta, Seccao, type Tom } from '@/components/ui'
import { aulasParaReservar, contaAtual, marcacoesFuturas, pedidosEmCurso, planosDeTreino } from '@/lib/dados'
import { diaLongo, diaPorExtenso, hojeLisboa, instanteAtual } from '@/lib/datas'

const PEDIDO: Record<string, string> = {
  inscrever_aula: 'Reserva de aula',
  cancelar_aula: 'Cancelamento de aula',
  desmarcar_treino: 'Desmarcação de treino',
}
const ESTADO_PEDIDO: Record<string, { texto: string; tom: Tom }> = {
  pendente: { texto: 'A confirmar', tom: 'espera' },
  em_analise: { texto: 'Com a equipa', tom: 'espera' },
  aceite: { texto: 'Confirmado', tom: 'ok' },
  recusado: { texto: 'Recusado', tom: 'erro' },
}

// Hoje: só a próxima sessão, o plano (para abrir durante o treino) e os
// pedidos que ainda esperam resposta. O resto está nos outros separadores.
export default async function HojePage() {
  const conta = await contaAtual()
  const agora = instanteAtual()
  const hoje = hojeLisboa(agora)
  const [marcacoes, pedidos, planos, { aulas }] = await Promise.all([
    marcacoesFuturas(hoje, agora),
    pedidosEmCurso(),
    planosDeTreino(),
    aulasParaReservar(conta, hoje),
  ])
  const proxima = marcacoes.find((m) => !m.cancelada)
  const recentes = pedidos
    .filter((p) => p.estado === 'pendente' || p.estado === 'em_analise' || new Date(p.criado_em).getTime() > agora.getTime() - 86400_000)
    .slice(0, 3)

  return (
    <div>
      <header className="pt-3">
        <p className="text-sm text-muted first-letter:uppercase">{diaLongo(hoje)}</p>
        <h1 className="mt-0.5 text-[1.7rem] leading-tight font-bold tracking-tight">Olá, {conta.nome}</h1>
      </header>

      {proxima ? (
        <Link href="/marcacoes" className="mt-5 block rounded-3xl bg-zinc-900 p-5 text-white shadow-lg shadow-zinc-900/10 active:scale-[.99]">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold tracking-[0.1em] text-brand uppercase">Próxima sessão</p>
            <ArrowRight className="h-4 w-4 text-zinc-500" />
          </div>
          <p className="mt-3 text-[0.95rem] text-zinc-300 first-letter:uppercase">{diaPorExtenso(proxima.data, hoje)}</p>
          <p className="mt-0.5 text-[2.6rem] leading-none font-bold tracking-tight tabular-nums">{proxima.hora}</p>
          <p className="mt-3 text-lg leading-snug font-semibold">{proxima.titulo}</p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-300">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-zinc-500" /> {proxima.duracao} min
            </span>
            {proxima.instrutor && (
              <span className="inline-flex items-center gap-1.5">
                <UserRound className="h-4 w-4 text-zinc-500" /> {proxima.instrutor}
              </span>
            )}
          </div>
        </Link>
      ) : (
        <div className="mt-5 rounded-3xl bg-zinc-900 p-5 text-white shadow-lg shadow-zinc-900/10">
          <p className="text-xs font-semibold tracking-[0.1em] text-brand uppercase">Próxima sessão</p>
          <p className="mt-3 text-lg leading-snug font-semibold">Ainda não tem nada marcado</p>
          {aulas.length > 0 && (
            <Link href="/aulas" className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-bold text-zinc-900 active:bg-brand-strong">
              <CalendarPlus className="h-4 w-4" /> Reservar uma aula
            </Link>
          )}
        </div>
      )}

      {planos.length > 0 && (
        <Link
          href="/plano"
          className="mt-3 flex h-12 items-center justify-center gap-2 rounded-xl bg-brand text-[0.95rem] font-bold text-zinc-900 active:bg-brand-strong"
        >
          <ClipboardList className="h-[1.1rem] w-[1.1rem]" /> Abrir o meu plano de treino
        </Link>
      )}

      {recentes.length > 0 && (
        <Seccao titulo="Pedidos">
          <Cartao className="divide-y divide-border">
            {recentes.map((p) => {
              const e = ESTADO_PEDIDO[p.estado] ?? ESTADO_PEDIDO.pendente
              return (
                <div key={p.id} className="px-4 py-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold">{PEDIDO[p.tipo] ?? 'Pedido'}</p>
                    <Etiqueta tom={e.tom}>{e.texto}</Etiqueta>
                  </div>
                  {p.resposta && p.estado === 'recusado' && <p className="mt-1 text-sm leading-snug text-muted">{p.resposta}</p>}
                </div>
              )
            })}
          </Cartao>
        </Seccao>
      )}
    </div>
  )
}
