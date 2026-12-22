import Link from 'next/link'
import { CalendarClock, CalendarX2, Salad } from 'lucide-react'
import BotaoPedido from '@/components/BotaoPedido'
import ListaAulas, { CartaoAula } from '@/components/ListaAulas'
import VistasAulas, { type AulaResumo, type EstadoResumo } from '@/components/VistasAulas'
import ListaPedidos, { PEDIDOS_DAS_MARCACOES } from '@/components/ListaPedidos'
import { BlocoData, Cartao, Etiqueta, Seccao, TituloPagina, Vazio } from '@/components/ui'
import { aulasParaReservar, aulasPorId, contaAtual, listaDeEspera, marcacoesFuturas, nutricaoInfo, pedidosEmCurso } from '@/lib/dados'
import { diaPorExtenso, hojeLisboa, instanteAtual, somarDias } from '@/lib/datas'
import { HORAS_DESMARCAR_CONSULTA, pedeConfirmacao, podeDesmarcar } from '@/lib/nutricao'
import { estadoAula, ultimoPedidoPorAlvo, type Marcacao } from '@/lib/vistas'

export const metadata = { title: 'Marcações' }

// Serviços com aulas de grupo: quem os tem vê a secção "Reservar aula",
// mesmo que ainda não haja aulas abertas.
const SERVICOS_COM_AULAS = new Set(['Treino Acompanhado', 'Pilates'])

// Treinos marcados, aulas reservadas e consultas de nutrição, numa só
// lista; por baixo, os pedidos em curso e todas as aulas para reservar.
// Daqui pede-se para desmarcar um treino, cancela-se uma aula ou uma
// consulta, ou reserva-se outra.
export default async function MarcacoesPage() {
  const conta = await contaAtual()
  const agora = instanteAtual()
  const hoje = hojeLisboa(agora)
  const [marcacoes, pedidos, { aulas, inscrito }, espera, nutricao] = await Promise.all([
    marcacoesFuturas(hoje, agora),
    pedidosEmCurso(),
    aulasParaReservar(conta, hoje),
    listaDeEspera(),
    nutricaoInfo(),
  ])
  const emEspera = (await aulasPorId([...espera.keys()])).filter((a) => a.estado === 'Aberta' && a.data >= hoje)
  const pedidoDe = ultimoPedidoPorAlvo(pedidos)
  // Aulas que já terminaram hoje saem da lista para reservar.
  const aulasVisiveis = aulas.filter((a) => estadoAula(a, inscrito.has(a.id), undefined, agora).tipo !== 'terminada')
  // Estado curto de cada aula para as vistas de semana e de mês.
  const resumoDe = (a: (typeof aulas)[number]): EstadoResumo => {
    const e = estadoAula(a, inscrito.has(a.id), pedidoDe.get(a.id), agora)
    if (e.tipo === 'cancelada') return 'cancelada'
    if (inscrito.has(a.id)) return 'reservada'
    if (e.tipo === 'cheia') return 'cheia'
    if (e.tipo === 'por_abrir') return 'breve'
    return 'livre'
  }
  const recusaRecente = (alvo: string) => {
    const p = pedidoDe.get(alvo)
    return p?.estado === 'recusado' && new Date(p.criado_em).getTime() > agora.getTime() - 86400_000 ? p.resposta : null
  }

  const acao = (m: Marcacao) => {
    const pedido = pedidoDe.get(m.id)
    const emCurso = pedido && (pedido.estado === 'pendente' || pedido.estado === 'em_analise')
    if (m.cancelada) return <p className="text-sm text-muted">Aula cancelada pelo estúdio.</p>
    if (emCurso) return <p className="text-sm font-medium text-muted">A confirmar com o estúdio…</p>
    if (m.tipo === 'consulta' && m.consulta) {
      const c = m.consulta
      const texto = `Consulta de nutrição, ${diaPorExtenso(m.data, hoje).toLowerCase()} às ${m.hora}.`
      if (pedeConfirmacao(c, hoje, somarDias(hoje, 1), agora)) {
        return (
          <div className="flex flex-wrap items-center gap-x-4 py-1">
            <BotaoPedido tipo="confirmar_nutricao" alvo={m.id} notaFixa="vem" rotulo="Confirmo, vou" variante="discreto" avisoAnterior={recusaRecente(m.id)} />
            <BotaoPedido
              tipo="confirmar_nutricao"
              alvo={m.id}
              notaFixa="nao_vem"
              rotulo="Não posso ir"
              variante="discreto"
              confirmar={{ titulo: 'Desmarcar a consulta?', texto: `${texto} Pode marcar outra na página da Nutrição.`, botao: 'Sim, desmarcar' }}
            />
          </div>
        )
      }
      if (podeDesmarcar(c, agora)) {
        return (
          <BotaoPedido
            tipo="desmarcar_nutricao"
            alvo={m.id}
            rotulo="Desmarcar consulta"
            icone={<CalendarX2 className="h-4 w-4" />}
            variante="discreto"
            avisoAnterior={recusaRecente(m.id)}
            confirmar={{ titulo: 'Desmarcar a consulta?', texto: `${texto} O horário fica livre para outra pessoa.`, botao: 'Sim, desmarcar' }}
          />
        )
      }
      return <p className="text-sm text-muted">A menos de {HORAS_DESMARCAR_CONSULTA} horas: se não puder vir, avise o estúdio.</p>
    }
    if (m.tipo === 'treino') {
      return (
        <BotaoPedido
          tipo="desmarcar_treino"
          alvo={m.id}
          rotulo="Pedir desmarcação"
          icone={<CalendarX2 className="h-4 w-4" />}
          variante="discreto"
          comNota
          avisoAnterior={recusaRecente(m.id)}
          confirmar={{
            titulo: 'Pedir para desmarcar',
            texto: `${m.titulo}, ${diaPorExtenso(m.data, hoje).toLowerCase()} às ${m.hora}. A equipa confirma a desmarcação.`,
            botao: 'Enviar pedido',
          }}
        />
      )
    }
    const e = m.aula ? estadoAula(m.aula, true, pedido, agora) : null
    if (e?.tipo === 'cancelar') {
      return (
        <BotaoPedido
          tipo="cancelar_aula"
          alvo={m.id}
          rotulo="Cancelar reserva"
          icone={<CalendarX2 className="h-4 w-4" />}
          variante="discreto"
          avisoAnterior={recusaRecente(m.id)}
          confirmar={{
            titulo: 'Cancelar a reserva?',
            texto: `${m.titulo}, ${diaPorExtenso(m.data, hoje).toLowerCase()} às ${m.hora}. O lugar fica livre para outra pessoa.`,
            botao: 'Sim, cancelar reserva',
          }}
        />
      )
    }
    return <p className="text-sm text-muted">Se não puder vir, avise a equipa.</p>
  }

  return (
    <div>
      <TituloPagina titulo="Marcações" />

      {marcacoes.length === 0 ? (
        <div className="mt-4">
          <Vazio Icone={CalendarClock} titulo="Sem marcações">
            Combine o próximo treino com o seu treinador.
          </Vazio>
        </div>
      ) : (
        <ul className="rc-cascata mt-4 space-y-3">
          {marcacoes.map((m) => (
            <li key={m.chave}>
              <Cartao className={`px-4 pt-4 pb-2.5 ${m.cancelada ? 'bg-soft/70' : ''}`}>
                <div className="flex items-start gap-3.5">
                  <BlocoData dia={m.data} destaque={m.data === hoje} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-muted first-letter:uppercase">
                      {diaPorExtenso(m.data, hoje)} · <span className="font-semibold text-foreground tabular-nums">{m.hora}</span>
                    </p>
                    <p className={`mt-0.5 leading-tight font-semibold ${m.cancelada ? 'text-muted line-through decoration-1' : ''}`}>{m.titulo}</p>
                    <p className="mt-1 text-sm text-muted">
                      {m.duracao} min{m.instrutor ? ` · com ${m.instrutor}` : ''}
                      {m.onde ? ` · ${m.onde}` : ''}
                    </p>
                  </div>
                  {m.cancelada ? (
                    <Etiqueta tom="neutro">Cancelada</Etiqueta>
                  ) : m.tipo === 'aula' ? (
                    <Etiqueta tom="ok">Reservada</Etiqueta>
                  ) : m.consulta?.ajustada ? (
                    <Etiqueta tom="aviso">Horário ajustado</Etiqueta>
                  ) : m.consulta?.confirmacao === 'vem' ? (
                    <Etiqueta tom="ok">Confirmada</Etiqueta>
                  ) : m.tipo === 'consulta' ? (
                    <Etiqueta tom="ok">Marcada</Etiqueta>
                  ) : null}
                </div>
                <div className="mt-3 border-t border-border pt-1.5 [&>p]:py-2">{acao(m)}</div>
              </Cartao>
            </li>
          ))}
        </ul>
      )}

      {emEspera.length > 0 && (
        <Seccao titulo="Lista de espera">
          <ul className="space-y-3">
            {emEspera.map((a) => {
              const pedido = pedidoDe.get(a.id)
              const emCurso = pedido && (pedido.estado === 'pendente' || pedido.estado === 'em_analise')
              return (
                <li key={a.id}>
                  <Cartao className="px-4 pt-4 pb-2.5">
                    <div className="flex items-start gap-3.5">
                      <BlocoData dia={a.data} destaque={a.data === hoje} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-muted first-letter:uppercase">
                          {diaPorExtenso(a.data, hoje)} · <span className="font-semibold text-foreground tabular-nums">{a.hora_inicio.slice(0, 5)}</span>
                        </p>
                        <p className="mt-0.5 leading-tight font-semibold">{a.servico}</p>
                        <p className="mt-1 text-sm text-muted">Se vagar um lugar, fica com ele.</p>
                      </div>
                      <Etiqueta tom="espera">n.º {espera.get(a.id)}</Etiqueta>
                    </div>
                    <div className="mt-3 border-t border-border pt-1.5 [&>p]:py-2">
                      {emCurso ? (
                        <p className="text-sm font-medium text-muted">A confirmar com o estúdio…</p>
                      ) : (
                        <BotaoPedido
                          tipo="sair_lista_espera"
                          alvo={a.id}
                          rotulo="Sair da lista de espera"
                          icone={<CalendarX2 className="h-4 w-4" />}
                          variante="discreto"
                          confirmar={{ titulo: 'Sair da lista de espera?', texto: `${a.servico}, ${diaPorExtenso(a.data, hoje).toLowerCase()} às ${a.hora_inicio.slice(0, 5)}.`, botao: 'Sim, sair' }}
                        />
                      )}
                    </div>
                  </Cartao>
                </li>
              )
            })}
          </ul>
        </Seccao>
      )}

      {/* Quem tem a Nutrição vê sempre o botão, mesmo sem horas livres
          (a página diz que ainda não há horários e deixa pedir contacto);
          os outros só quando há horas para marcar. */}
      {(nutricao.dias.length > 0 || (conta.servicos ?? []).includes('Nutrição')) && (
        <Link
          href="/servicos/nutricao"
          className="mt-4 flex h-12 items-center justify-center gap-2 rounded-xl bg-surface text-[0.95rem] font-semibold text-foreground ring-1 ring-zinc-300 active:bg-soft dark:ring-zinc-600"
        >
          <Salad className="h-[1.1rem] w-[1.1rem]" /> Marcar consulta de nutrição
        </Link>
      )}

      <ListaPedidos pedidos={pedidos} tipos={PEDIDOS_DAS_MARCACOES} agora={agora} />

      {/* As aulas para reservar, logo aqui (sem página à parte). */}
      {(aulasVisiveis.length > 0 || conta.servicos?.some((s) => SERVICOS_COM_AULAS.has(s))) && (
        <section id="reservar" className="mt-7 scroll-mt-16">
          <h2 className="px-1 text-[0.8rem] font-semibold tracking-[0.08em] text-muted uppercase">Reservar aula</h2>
          {aulasVisiveis.length > 0 ? (
            <VistasAulas
              hoje={hoje}
              aulas={aulasVisiveis.map((a): AulaResumo => ({ id: a.id, data: a.data, hora: a.hora_inicio, servico: a.servico, estado: resumoDe(a) }))}
              cartoes={Object.fromEntries(
                aulasVisiveis.map((a) => [a.id, <CartaoAula key={a.id} a={a} inscrito={inscrito} pedidoDe={pedidoDe} espera={espera} hoje={hoje} agora={agora} />])
              )}
              lista={<ListaAulas aulas={aulasVisiveis} inscrito={inscrito} pedidoDe={pedidoDe} espera={espera} hoje={hoje} agora={agora} />}
            />
          ) : (
            <ListaAulas aulas={aulasVisiveis} inscrito={inscrito} pedidoDe={pedidoDe} espera={espera} hoje={hoje} agora={agora} />
          )}
        </section>
      )}
    </div>
  )
}
