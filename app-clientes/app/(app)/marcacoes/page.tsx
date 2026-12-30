import Link from 'next/link'
import { CalendarClock, ChevronRight, Salad } from 'lucide-react'
import BotaoPedido from '@/components/BotaoPedido'
import ListaAulas, { CartaoAula } from '@/components/ListaAulas'
import VistasAulas, { type AulaResumo, type EstadoResumo } from '@/components/VistasAulas'
import ListaPedidos, { PEDIDOS_DAS_MARCACOES } from '@/components/ListaPedidos'
import { corDoServico, Etiqueta, Seccao, TituloPagina, Vazio } from '@/components/ui'
import { aulasParaReservar, contaAtual, listaDeEspera, marcacoesFuturas, nutricaoInfo, pedidosEmCurso } from '@/lib/dados'
import { diaPorExtenso, hojeLisboa, instanteAtual, somarDias, tituloDia } from '@/lib/datas'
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
  const [marcacoes, pedidos, { aulas, inscrito, todas }, espera, nutricao] = await Promise.all([
    marcacoesFuturas(hoje, agora),
    pedidosEmCurso(),
    aulasParaReservar(conta, hoje),
    listaDeEspera(),
    nutricaoInfo(),
  ])
  // As aulas das listas de espera já vêm nas aulas do estúdio (de hoje em diante).
  const emEspera = todas.filter((a) => espera.has(a.id) && a.estado === 'Aberta')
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
    if (m.cancelada) return <p className={NOTA}>Aula cancelada pelo estúdio.</p>
    if (emCurso) return <p className={`${NOTA} font-medium`}>A confirmar com o estúdio…</p>
    if (m.tipo === 'consulta' && m.consulta) {
      const c = m.consulta
      const texto = `Consulta de nutrição, ${diaPorExtenso(m.data, hoje).toLowerCase()} às ${m.hora}.`
      if (pedeConfirmacao(c, hoje, somarDias(hoje, 1), agora)) {
        return (
          <div className="flex flex-wrap items-center gap-2">
            <BotaoPedido tipo="confirmar_nutricao" alvo={m.id} notaFixa="vem" rotulo="Confirmo, vou" compacto avisoAnterior={recusaRecente(m.id)} />
            <BotaoPedido
              tipo="confirmar_nutricao"
              alvo={m.id}
              notaFixa="nao_vem"
              rotulo="Não posso ir"
              variante="secundario"
              compacto
              confirmar={{ titulo: 'Desmarcar a consulta?', texto: `${texto} Pode marcar outra na página da Nutrição.`, botao: 'Sim, desmarcar', perigo: true }}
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
            variante="discreto"
            perigoTexto
            avisoAnterior={recusaRecente(m.id)}
            confirmar={{ titulo: 'Desmarcar a consulta?', texto: `${texto} O horário fica livre para outra pessoa.`, botao: 'Sim, desmarcar', perigo: true }}
          />
        )
      }
      return <p className={NOTA}>A menos de {HORAS_DESMARCAR_CONSULTA} horas: se não puder vir, avise o estúdio.</p>
    }
    if (m.tipo === 'treino') {
      return (
        <BotaoPedido
          tipo="desmarcar_treino"
          alvo={m.id}
          rotulo="Pedir desmarcação"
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
          variante="discreto"
          perigoTexto
          avisoAnterior={recusaRecente(m.id)}
          confirmar={{
            titulo: 'Cancelar a reserva?',
            texto: `${m.titulo}, ${diaPorExtenso(m.data, hoje).toLowerCase()} às ${m.hora}. O lugar fica livre para outra pessoa.`,
            botao: 'Sim, cancelar reserva', perigo: true,
          }}
        />
      )
    }
    return <p className={NOTA}>Se não puder vir, avise a equipa.</p>
  }

  // Agrupadas por dia: o dia fica no título do grupo e não se repete em cada linha.
  const grupos: { dia: string; itens: Marcacao[] }[] = []
  for (const m of marcacoes) {
    const g = grupos[grupos.length - 1]
    if (g && g.dia === m.data) g.itens.push(m)
    else grupos.push({ dia: m.data, itens: [m] })
  }
  const gruposEspera: { dia: string; itens: typeof emEspera }[] = []
  for (const a of emEspera) {
    const g = gruposEspera[gruposEspera.length - 1]
    if (g && g.dia === a.data) g.itens.push(a)
    else gruposEspera.push({ dia: a.data, itens: [a] })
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
        <div className="rc-cascata">
          {grupos.map(({ dia, itens }) => (
            <section key={dia} className="pt-4">
              <h2 className="mb-2 px-1 text-[0.8rem] font-semibold tracking-[0.1em] text-label uppercase">{tituloDia(dia, hoje)}</h2>
              <ul className="cartao divide-y divide-border/60 overflow-hidden rounded-[18px]">
                {itens.map((m) => (
                  <Linha
                    key={m.chave}
                    hora={m.hora}
                    cor={m.tipo === 'consulta' ? 'var(--salva)' : m.tipo === 'aula' ? corDoServico(m.titulo) : 'var(--ouro)'}
                    titulo={m.titulo}
                    meta={`${m.duracao} min${m.instrutor ? ` · ${m.instrutor}` : ''}${m.onde ? ` · ${m.onde}` : ''}`}
                    cancelada={m.cancelada}
                    etiqueta={
                      m.cancelada ? (
                        <Etiqueta tom="neutro">Cancelada</Etiqueta>
                      ) : m.tipo === 'aula' ? (
                        <Etiqueta tom="ok">Reservada</Etiqueta>
                      ) : m.consulta?.ajustada ? (
                        <Etiqueta tom="aviso">Horário ajustado</Etiqueta>
                      ) : m.consulta?.confirmacao === 'vem' ? (
                        <Etiqueta tom="ouro">Confirmada</Etiqueta>
                      ) : m.tipo === 'consulta' ? (
                        <Etiqueta tom="ok">Marcada</Etiqueta>
                      ) : null
                    }
                  >
                    {acao(m)}
                  </Linha>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {emEspera.length > 0 && (
        <Seccao titulo="Lista de espera">
          {gruposEspera.map(({ dia, itens }) => (
            <div key={dia} className="mt-3 first:mt-0">
              <p className="mb-1.5 px-1 text-[0.8rem] font-medium text-muted first-letter:uppercase">{tituloDia(dia, hoje)}</p>
              <ul className="cartao divide-y divide-border/60 overflow-hidden rounded-[18px]">
                {itens.map((a) => {
                  const pedido = pedidoDe.get(a.id)
                  const emCurso = pedido && (pedido.estado === 'pendente' || pedido.estado === 'em_analise')
                  return (
                    <Linha
                      key={a.id}
                      hora={a.hora_inicio.slice(0, 5)}
                      cor={corDoServico(a.servico)}
                      titulo={a.servico}
                      meta="Se vagar um lugar, fica com ele."
                      etiqueta={<Etiqueta tom="espera">n.º {espera.get(a.id)}</Etiqueta>}
                    >
                      {emCurso ? (
                        <p className={`${NOTA} font-medium`}>A confirmar com o estúdio…</p>
                      ) : (
                        <BotaoPedido
                          tipo="sair_lista_espera"
                          alvo={a.id}
                          rotulo="Sair da lista de espera"
                          variante="discreto"
                          perigoTexto
                          confirmar={{ titulo: 'Sair da lista de espera?', texto: `${a.servico}, ${diaPorExtenso(a.data, hoje).toLowerCase()} às ${a.hora_inicio.slice(0, 5)}.`, botao: 'Sim, sair', perigo: true }}
                        />
                      )}
                    </Linha>
                  )
                })}
              </ul>
            </div>
          ))}
        </Seccao>
      )}

      <ListaPedidos pedidos={pedidos} tipos={PEDIDOS_DAS_MARCACOES} agora={agora} />

      {/* As aulas para reservar, logo aqui (sem página à parte). */}
      {(aulasVisiveis.length > 0 || conta.servicos?.some((s) => SERVICOS_COM_AULAS.has(s))) && (
        <Seccao id="reservar" titulo="Reservar aula">
          {aulasVisiveis.length > 0 ? (
            <VistasAulas
              hoje={hoje}
              aulas={aulasVisiveis.map((a): AulaResumo => ({ id: a.id, data: a.data, hora: a.hora_inicio, servico: a.servico, estado: resumoDe(a) }))}
              cartoes={Object.fromEntries(
                aulasVisiveis.map((a) => [a.id, <CartaoAula key={a.id} a={a} inscrito={inscrito} pedidoDe={pedidoDe} espera={espera} hoje={hoje} agora={agora} limites={conta.limites} />])
              )}
            />
          ) : (
            <ListaAulas aulas={aulasVisiveis} inscrito={inscrito} pedidoDe={pedidoDe} espera={espera} hoje={hoje} agora={agora} limites={conta.limites} />
          )}
        </Seccao>
      )}

      {/* Quem tem a Nutrição vê sempre a ligação, mesmo sem horas livres
          (a página diz que ainda não há horários e deixa pedir contacto);
          os outros só quando há horas para marcar. */}
      {(nutricao.dias.length > 0 || (conta.servicos ?? []).includes('Nutrição')) && (
        <Link href="/servicos/nutricao" className="cartao mt-7 flex h-14 items-center gap-3 rounded-[18px] px-4 transition-transform duration-300 active:scale-[.98] active:duration-100">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-salva/15 text-salva">
            <Salad className="h-[1.1rem] w-[1.1rem]" />
          </span>
          <span className="flex-1 font-semibold">Marcar consulta de nutrição</span>
          <ChevronRight className="h-5 w-5 text-faint" />
        </Link>
      )}
    </div>
  )
}

const NOTA = 'text-[0.8rem] leading-snug text-muted'

// Uma marcação numa linha: hora, traço na cor do serviço, título e dados
// numa linha, a etiqueta à direita e, por baixo, a ação (se houver).
function Linha({
  hora,
  cor,
  titulo,
  meta,
  etiqueta,
  cancelada = false,
  children,
}: {
  hora: string
  cor: string
  titulo: string
  meta: string
  etiqueta: React.ReactNode
  cancelada?: boolean
  children?: React.ReactNode
}) {
  return (
    <li className="relative grid grid-cols-[3.25rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-3 pr-3 pl-4">
      <span aria-hidden className="absolute top-3 bottom-3 left-0 w-[3px] rounded-r-full" style={{ background: cancelada ? 'var(--faint)' : cor }} />
      <p className={`text-[1.15rem] leading-none font-semibold tracking-[-0.02em] tabular-nums ${cancelada ? 'text-muted line-through decoration-1' : ''}`}>{hora}</p>
      <div className="min-w-0">
        <p className={`truncate leading-tight font-semibold ${cancelada ? 'text-muted line-through decoration-1' : ''}`}>{titulo}</p>
        <p className="mt-0.5 truncate text-sm text-muted tabular-nums">{meta}</p>
      </div>
      <div>{etiqueta}</div>
      {children && <div className="col-span-2 col-start-2 flex min-h-9 flex-wrap items-center [&>.botao-discreto:first-child]:-ml-3">{children}</div>}
    </li>
  )
}
