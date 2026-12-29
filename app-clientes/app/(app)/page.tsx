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
  // Um só botão dourado no ecrã: registar presença, se for a hora; senão
  // reservar uma aula; senão abrir o plano.
  const douradoPresenca = !!presenca && !presenca.registada
  const reservarDentro = !sessao && haAulas

  return (
    <div className="rc-cascata">
      <header className="pt-3">
        <p className="text-sm text-muted first-letter:uppercase">{diaLongo(hoje)}</p>
        <h1 className="mt-0.5 text-[1.7rem] leading-tight font-bold tracking-tight">
          {saudacao(agora)}, {conta.nome.trim().split(/\s+/)[0]}
        </h1>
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
        <div className="fora-da-cascata mt-5 vidro-escuro rounded-3xl p-5">
          <p className="flex items-center gap-1.5 text-xs font-semibold tracking-[0.1em] text-brand uppercase">
            {comecou && <span aria-hidden className="rc-ponto h-2 w-2 rounded-full bg-[#5cc08a]" />}
            {comecou ? 'Agora' : 'Próxima sessão'}
          </p>
          <DadosSessao sessao={sessao} hoje={hoje} />
          <RegistarPresenca contaId={conta.id} registada={presenca.registada} />
        </div>
      ) : sessao ? (
        <Link href="/marcacoes" className="fora-da-cascata mt-5 block vidro-escuro rounded-3xl p-5 transition-transform duration-300 active:scale-[.98] active:duration-100">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold tracking-[0.1em] text-brand uppercase">Próxima sessão</p>
            <ArrowRight className="h-4 w-4 text-white/45" />
          </div>
          <DadosSessao sessao={sessao} hoje={hoje} />
        </Link>
      ) : (
        <div className="fora-da-cascata mt-5 vidro-escuro rounded-3xl p-5">
          <p className="text-xs font-semibold tracking-[0.1em] text-brand uppercase">Próxima sessão</p>
          <p className="mt-3 text-lg leading-snug font-semibold">Ainda não tem nada marcado</p>
          {reservarDentro && (
            <Link href="/marcacoes#reservar" className="botao botao-marca mt-4 w-full">
              <CalendarPlus className="h-[1.1rem] w-[1.1rem]" /> Reservar aula
            </Link>
          )}
        </div>
      )}

      {/* Os dois botões principais: reservar uma aula (as aulas
          estão em Marcações) e abrir o plano durante o treino. */}
      {((haAulas && !reservarDentro) || planoId) && (
        <div className={`mt-3 grid gap-2.5 ${haAulas && !reservarDentro && planoId ? 'grid-cols-2' : ''}`}>
          {haAulas && !reservarDentro && (
            <Link href="/marcacoes#reservar" className={`botao ${planoId ? 'acao-rapida' : ''} ${douradoPresenca ? 'botao-secundario' : 'botao-marca'}`}>
              <CalendarPlus className="h-[1.1rem] w-[1.1rem]" /> Reservar aula
            </Link>
          )}
          {planoId && (
            <Link
              href={`/plano?p=${planoId}`}
              className={`botao ${haAulas && !reservarDentro ? 'acao-rapida' : ''} ${douradoPresenca || haAulas ? 'botao-secundario' : 'botao-marca'}`}
            >
              <ClipboardList className="h-[1.1rem] w-[1.1rem]" /> Abrir plano
            </Link>
          )}
        </div>
      )}

      <Notificacoes chave={chave} modo="cartao" />

      <section className="mt-6">
        <BotaoConvite />
      </section>
    </div>
  )
}

function DadosSessao({ sessao, hoje }: { sessao: { data: string; hora: string; titulo: string; duracao: number; instrutor: string | null; onde?: string }; hoje: string }) {
  return (
    <>
      <p className="mt-2.5 text-[2.6rem] leading-none font-semibold tracking-[-0.03em] tabular-nums">{sessao.hora}</p>
      <p className="mt-2.5 text-[1.05rem] leading-snug font-semibold">
        <span className="inline-block text-white/75 first-letter:uppercase">{diaPorExtenso(sessao.data, hoje)}</span>
        <span aria-hidden className="text-white/45"> · </span>
        {sessao.titulo}
      </p>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-sm text-white/75">
        <Clock className="h-4 w-4 text-white/45" />
        <span className="tabular-nums">{sessao.duracao} min</span>
        {sessao.instrutor && (
          <>
            <span aria-hidden className="text-white/45">·</span>
            <UserRound className="h-4 w-4 text-white/45" /> {sessao.instrutor}
          </>
        )}
        {sessao.onde && (
          <>
            <span aria-hidden className="text-white/45">·</span>
            <MapPin className="h-4 w-4 text-white/45" /> {sessao.onde}
          </>
        )}
      </p>
    </>
  )
}
