import Link from 'next/link'
import { ArrowRight, CalendarPlus, ClipboardList, Clock, MapPin, UserRound } from 'lucide-react'
import BotaoConvite from '@/components/BotaoConvite'
import CartaoAviso from '@/components/CartaoAviso'
import Notificacoes from '@/components/Notificacoes'
import ConfirmarConsulta from '@/components/ConfirmarConsulta'
import RegistarPresenca from '@/components/RegistarPresenca'
import { avisosPorResponder, chaveNotificacoes, consultasMarcadas, contaAtual, haAulasParaReservar, marcacoesFuturas, pedidosEmCurso, presencaDeAgora, ultimoPlanoId } from '@/lib/dados'
import { diaLongo, diaPorExtenso, hojeLisboa, horaLisboa, instanteAtual, saudacao, somarDias } from '@/lib/datas'
import { pedeConfirmacao } from '@/lib/nutricao'

// Hoje: só o que o cliente usa. Os avisos do estúdio por responder, a
// próxima sessão, os dois botões principais (reservar uma aula e
// abrir o plano) e o convite para um amigo. Os pedidos estão em
// Marcações; os outros serviços e o voucher em Descobrir (pedido do
// Rafael, 18 de dezembro de 2026: "informação limpa e clara").
export default async function HojePage() {
  const agora = instanteAtual()
  const hoje = hojeLisboa(agora)
  // Tudo ao mesmo tempo: só o atalho das aulas precisa da conta.
  const contaP = contaAtual()
  const [conta, marcacoes, pedidos, planoId, haAulas, avisos, presenca, consultas, chave] = await Promise.all([
    contaP,
    marcacoesFuturas(hoje, agora),
    pedidosEmCurso(),
    ultimoPlanoId(),
    contaP.then((c) => haAulasParaReservar(c, hoje)),
    avisosPorResponder(),
    presencaDeAgora(hoje, agora),
    consultasMarcadas(hoje),
    chaveNotificacoes(),
  ])
  const emCurso = (p: { estado: string }) => p.estado === 'pendente' || p.estado === 'em_analise'
  const avisosAResponder = new Set(pedidos.filter((p) => p.tipo === 'responder_aviso' && p.estado === 'pendente').map((p) => p.alvo))
  // Já respondido (a resposta chegou, a cópia ainda não): sai daqui.
  const avisosRespondidos = new Set(pedidos.filter((p) => p.tipo === 'responder_aviso' && p.estado !== 'pendente' && p.estado !== 'recusado').map((p) => p.alvo))
  const proxima = marcacoes.find((m) => !m.cancelada)
  // Consultas de nutrição de hoje ou amanhã por confirmar.
  const confirmarEmCurso = new Set(pedidos.filter((p) => p.tipo === 'confirmar_nutricao' && emCurso(p)).map((p) => p.alvo))
  const aConfirmar = consultas.filter((c) => pedeConfirmacao(c, hoje, somarDias(hoje, 1), agora))
  // Perto da hora de um treino ou aula (de 30 min antes a 30 min depois
  // do fim), o cartão mostra essa sessão e o botão para registar presença.
  const sessao = presenca?.sessao ?? proxima
  const comecou = !!presenca && presenca.sessao.hora <= horaLisboa(agora)

  return (
    <div className="rc-cascata">
      <header className="pt-3">
        <p className="text-sm text-muted first-letter:uppercase">{diaLongo(hoje)}</p>
        <h1 className="mt-0.5 text-[1.7rem] leading-tight font-bold tracking-tight">
          {saudacao(agora)}, {conta.nome}
        </h1>
      </header>

      {avisos
        .filter((a) => !avisosRespondidos.has(a.id))
        .map((a) => (
          <CartaoAviso key={a.id} aviso={a} hoje={hoje} aResponder={avisosAResponder.has(a.id)} />
        ))}

      <Notificacoes chave={chave} modo="cartao" />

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
        </div>
      )}

      {/* Os dois botões principais: reservar uma aula (as aulas
          estão em Marcações) e abrir o plano durante o treino. */}
      {(haAulas || planoId) && (
        <div className="mt-3 grid gap-2.5">
          {haAulas && (
            <Link href="/marcacoes#reservar" className="flex h-12 items-center justify-center gap-2 rounded-xl bg-brand text-[0.95rem] font-bold text-zinc-900 active:bg-brand-strong">
              <CalendarPlus className="h-[1.1rem] w-[1.1rem]" /> Reservar aula
            </Link>
          )}
          {planoId && (
            <Link
              href={`/plano?p=${planoId}`}
              className={
                haAulas
                  ? 'flex h-12 items-center justify-center gap-2 rounded-xl bg-surface text-[0.95rem] font-semibold text-foreground ring-1 ring-zinc-300 active:bg-soft dark:ring-zinc-600'
                  : 'flex h-12 items-center justify-center gap-2 rounded-xl bg-brand text-[0.95rem] font-bold text-zinc-900 active:bg-brand-strong'
              }
            >
              <ClipboardList className="h-[1.1rem] w-[1.1rem]" /> Abrir o meu plano de treino
            </Link>
          )}
        </div>
      )}

      <section className="mt-7 rounded-2xl bg-surface p-4 shadow-card ring-1 ring-border">
        <p className="font-semibold">Convide um amigo</p>
        <p className="mt-0.5 text-sm leading-snug text-muted">Conhece alguém que gostava de treinar connosco? Envie-lhe o seu convite.</p>
        <div className="mt-3">
          <BotaoConvite />
        </div>
      </section>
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
