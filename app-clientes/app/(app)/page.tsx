import Link from 'next/link'
import { ArrowRight, CalendarPlus, ClipboardList, Clock, MapPin, UserRound } from 'lucide-react'
import { Cartao, Etiqueta, Seccao, type Tom } from '@/components/ui'
import CartaoAviso from '@/components/CartaoAviso'
import ConfirmarConsulta from '@/components/ConfirmarConsulta'
import OutrosServicos, { AVALIACAO_EXTRA } from '@/components/OutrosServicos'
import RegistarPresenca from '@/components/RegistarPresenca'
import { aulasParaReservar, avisosPorResponder, consultasMarcadas, contaAtual, marcacoesFuturas, pedidosEmCurso, planosDeTreino, presencaDeAgora, servicosDoEstudio } from '@/lib/dados'
import { diaLongo, diaPorExtenso, hojeLisboa, horaLisboa, instanteAtual, somarDias } from '@/lib/datas'
import { pedeConfirmacao } from '@/lib/nutricao'

const PEDIDO: Record<string, string> = {
  inscrever_aula: 'Reserva de aula',
  cancelar_aula: 'Cancelamento de aula',
  desmarcar_treino: 'Desmarcação de treino',
  lista_espera: 'Lista de espera',
  sair_lista_espera: 'Saída da lista de espera',
  responder_aviso: 'Resposta a um aviso',
  interesse_servico: 'Pedido de informações',
  voucher: 'Voucher de oferta',
  marcar_nutricao: 'Consulta de nutrição',
  desmarcar_nutricao: 'Desmarcação de consulta',
  confirmar_nutricao: 'Confirmação de consulta',
}
// Nestes, a resposta do estúdio diz o que aconteceu (ex.: a posição na lista).
const MOSTRA_RESPOSTA = new Set(['lista_espera', 'responder_aviso', 'interesse_servico', 'voucher', 'marcar_nutricao', 'confirmar_nutricao'])
const ESTADO_PEDIDO: Record<string, { texto: string; tom: Tom }> = {
  pendente: { texto: 'A confirmar', tom: 'espera' },
  em_analise: { texto: 'Com a equipa', tom: 'espera' },
  aceite: { texto: 'Confirmado', tom: 'ok' },
  recusado: { texto: 'Recusado', tom: 'erro' },
}

// Hoje: os avisos do estúdio por responder, a próxima sessão, o plano
// (para abrir durante o treino), os pedidos que ainda esperam resposta e
// os serviços que o cliente ainda não tem. O resto está nos outros
// separadores.
export default async function HojePage() {
  const conta = await contaAtual()
  const agora = instanteAtual()
  const hoje = hojeLisboa(agora)
  const [marcacoes, pedidos, planos, { aulas }, avisos, servicos, presenca, consultas] = await Promise.all([
    marcacoesFuturas(hoje, agora),
    pedidosEmCurso(),
    planosDeTreino(),
    aulasParaReservar(conta, hoje),
    avisosPorResponder(),
    servicosDoEstudio(),
    presencaDeAgora(hoje, agora),
    consultasMarcadas(hoje),
  ])
  const emCurso = (p: { estado: string }) => p.estado === 'pendente' || p.estado === 'em_analise'
  const avisosAResponder = new Set(pedidos.filter((p) => p.tipo === 'responder_aviso' && p.estado === 'pendente').map((p) => p.alvo))
  // Já respondido (a resposta chegou, a cópia ainda não): sai daqui.
  const avisosRespondidos = new Set(pedidos.filter((p) => p.tipo === 'responder_aviso' && p.estado !== 'pendente' && p.estado !== 'recusado').map((p) => p.alvo))
  // Outros serviços: só quando se sabe quais tem (as aulas em vídeo contam à parte).
  const tem = new Set([...(conta.servicos ?? []), ...(conta.aulas_virtuais ? ['Aulas Virtuais'] : [])])
  const outros = conta.servicos == null ? [] : [...servicos.filter((s) => !tem.has(s.nome)), AVALIACAO_EXTRA]
  const proxima = marcacoes.find((m) => !m.cancelada)
  // Consultas de nutrição de hoje ou amanhã por confirmar.
  const confirmarEmCurso = new Set(pedidos.filter((p) => p.tipo === 'confirmar_nutricao' && emCurso(p)).map((p) => p.alvo))
  const aConfirmar = consultas.filter((c) => pedeConfirmacao(c, hoje, somarDias(hoje, 1), agora))
  // Perto da hora de um treino ou aula (de 30 min antes a 30 min depois
  // do fim), o cartão mostra essa sessão e o botão para registar presença.
  const sessao = presenca?.sessao ?? proxima
  const comecou = !!presenca && presenca.sessao.hora <= horaLisboa(agora)
  const recentes = pedidos
    .filter((p) => p.tipo !== 'checkin')
    .filter((p) => emCurso(p) || new Date(p.criado_em).getTime() > agora.getTime() - 86400_000)
    .slice(0, 3)

  return (
    <div>
      <header className="pt-3">
        <p className="text-sm text-muted first-letter:uppercase">{diaLongo(hoje)}</p>
        <h1 className="mt-0.5 text-[1.7rem] leading-tight font-bold tracking-tight">Olá, {conta.nome}</h1>
      </header>

      {avisos
        .filter((a) => !avisosRespondidos.has(a.id))
        .map((a) => (
          <CartaoAviso key={a.id} aviso={a} hoje={hoje} aResponder={avisosAResponder.has(a.id)} />
        ))}

      {aConfirmar.map((c) => (
        <ConfirmarConsulta key={c.id} consulta={c} hoje={hoje} aResponder={confirmarEmCurso.has(c.id)} />
      ))}

      {sessao && presenca ? (
        <div className="mt-5 rounded-3xl bg-zinc-900 p-5 text-white shadow-lg shadow-zinc-900/10 dark:ring-1 dark:ring-border">
          <p className="text-xs font-semibold tracking-[0.1em] text-brand uppercase">{comecou ? 'Agora' : 'Próxima sessão'}</p>
          <DadosSessao sessao={sessao} hoje={hoje} />
          <RegistarPresenca contaId={conta.id} registada={presenca.registada} />
        </div>
      ) : sessao ? (
        <Link href="/marcacoes" className="mt-5 block rounded-3xl bg-zinc-900 p-5 text-white shadow-lg shadow-zinc-900/10 transition-transform active:scale-[.98] dark:ring-1 dark:ring-border">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold tracking-[0.1em] text-brand uppercase">Próxima sessão</p>
            <ArrowRight className="h-4 w-4 text-zinc-500" />
          </div>
          <DadosSessao sessao={sessao} hoje={hoje} />
        </Link>
      ) : (
        <div className="mt-5 rounded-3xl bg-zinc-900 p-5 text-white shadow-lg shadow-zinc-900/10 dark:ring-1 dark:ring-border">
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
                  {p.resposta && (p.estado === 'recusado' || (p.estado === 'aceite' && MOSTRA_RESPOSTA.has(p.tipo))) && (
                    <p className="mt-1 text-sm leading-snug text-muted">{p.resposta}</p>
                  )}
                  {p.tipo === 'responder_aviso' && p.nota === 'cancelou' && p.estado === 'aceite' && aulas.length > 0 && (
                    <Link href="/aulas" className="mt-2 inline-flex h-10 items-center gap-1.5 text-sm font-semibold text-foreground underline underline-offset-4 transition-opacity active:opacity-60">
                      <CalendarPlus className="h-4 w-4" /> Escolher outra aula
                    </Link>
                  )}
                </div>
              )
            })}
          </Cartao>
        </Seccao>
      )}

      <OutrosServicos servicos={outros} contaId={conta.id} servicosVoucher={servicos.map((s) => s.nome)} />
    </div>
  )
}

function DadosSessao({ sessao, hoje }: { sessao: { data: string; hora: string; titulo: string; duracao: number; instrutor: string | null; onde?: string }; hoje: string }) {
  return (
    <>
      <p className="mt-3 text-[0.95rem] text-zinc-300 first-letter:uppercase">{diaPorExtenso(sessao.data, hoje)}</p>
      <p className="mt-0.5 text-[2.6rem] leading-none font-bold tracking-tight tabular-nums">{sessao.hora}</p>
      <p className="mt-3 text-lg leading-snug font-semibold">{sessao.titulo}</p>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-300">
        <span className="inline-flex items-center gap-1.5">
          <Clock className="h-4 w-4 text-zinc-500" /> {sessao.duracao} min
        </span>
        {sessao.instrutor && (
          <span className="inline-flex items-center gap-1.5">
            <UserRound className="h-4 w-4 text-zinc-500" /> {sessao.instrutor}
          </span>
        )}
        {sessao.onde && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-zinc-500" /> {sessao.onde}
          </span>
        )}
      </div>
    </>
  )
}
