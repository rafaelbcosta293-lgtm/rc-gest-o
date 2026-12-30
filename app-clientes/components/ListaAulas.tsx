import { CalendarX2 } from 'lucide-react'
import BotaoPedido from '@/components/BotaoPedido'
import ListaDias, { type DiaDeAulas } from '@/components/ListaDias'
import AoConfirmar from '@/components/AoConfirmar'
import { corDoServico, Etiqueta, Vazio } from '@/components/ui'
import type { Aula, Pedido } from '@/lib/dados'
import { quandoAbre, tituloDia } from '@/lib/datas'
import { avisoDeLimite, estadoAula, vagas, type LimiteConta } from '@/lib/vistas'

// As aulas que o cliente pode reservar (só dos seus serviços, e as que já
// reservou), dia a dia, com uma fila de dias presa ao topo. Está em
// Marcações, por baixo das marcações (pedido do Rafael, 18 de dezembro de
// 2026: "aparecerem logo todas as aulas disponíveis para reservar").
export default function ListaAulas({
  aulas,
  inscrito,
  pedidoDe,
  espera,
  hoje,
  agora,
  limites,
}: {
  aulas: Aula[]
  inscrito: Set<string>
  pedidoDe: Map<string, Pedido>
  espera: Map<string, number>
  hoje: string
  agora: Date
  limites?: LimiteConta[] | null
}) {
  if (aulas.length === 0) {
    return (
      <div className="mt-3">
        <Vazio Icone={CalendarX2} titulo="Sem aulas nos próximos dias">
          Quando o estúdio abrir novas aulas, aparecem aqui.
        </Vazio>
      </div>
    )
  }
  const dias: DiaDeAulas[] = []
  for (const a of aulas) {
    let d = dias[dias.length - 1]
    if (!d || d.dia !== a.data) dias.push((d = { dia: a.data, ids: [], reservada: false }))
    d.ids.push(a.id)
    if (inscrito.has(a.id) && a.estado === 'Aberta') d.reservada = true
  }
  const cartoes = Object.fromEntries(aulas.map((a) => [a.id, <CartaoAula key={a.id} a={a} inscrito={inscrito} pedidoDe={pedidoDe} espera={espera} hoje={hoje} agora={agora} limites={limites} />]))
  return <ListaDias dias={dias} hoje={hoje} cartoes={cartoes} />
}

// Uma aula numa linha (hora, serviço, vagas e o botão para reservar,
// cancelar ou entrar na lista de espera). Também usado nas vistas de
// semana e de mês (VistasAulas), ao escolher um dia.
export function CartaoAula({
  a,
  inscrito,
  pedidoDe,
  espera,
  hoje,
  agora,
  limites,
}: {
  a: Aula
  inscrito: Set<string>
  pedidoDe: Map<string, Pedido>
  espera: Map<string, number>
  hoje: string
  agora: Date
  limites?: LimiteConta[] | null
}) {
  const eu = inscrito.has(a.id)
  const pedido = pedidoDe.get(a.id)
  const e = estadoAula(a, eu, pedido, agora)
  const cancelada = e.tipo === 'cancelada'
  const recusa = pedido?.estado === 'recusado' && e.tipo !== 'em_curso' && new Date(pedido.criado_em).getTime() > agora.getTime() - 86400_000 ? pedido.resposta : null
  const cor = corDoServico(a.servico)
  const reservada = !cancelada && (e.tipo === 'cancelar' || e.tipo === 'inscrito')
  const emEspera = e.tipo === 'cheia' && espera.has(a.id)
  // Plano: com o mês cheio não se reserva; acima do número da semana pede-se confirmação.
  const limite = e.tipo === 'reservar' ? avisoDeLimite(a, limites) : null
  const mesCheio = limite?.tipo === 'mes_cheio'
  // Linha compacta (cerca de 64 px): hora · serviço com a lotação (ou o
  // estado) · ação à direita. Os textos longos ficam numa linha pequena.
  const nota =
    e.tipo === 'inscrito'
      ? 'Já não é possível cancelar pela app. Se não puder vir, avise a equipa.'
      : emEspera
        ? 'Se vagar um lugar, fica com ele e recebe um aviso aqui.'
        : cancelada && eu
          ? 'Esta aula foi cancelada pelo estúdio. A sua reserva ficou sem efeito.'
          : limite?.tipo === 'mes_cheio'
            ? limite.texto
            : null
  return (
    <li className={`relative grid grid-cols-[3.25rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 py-3 pr-3 pl-4 ${reservada ? 'bg-ok/[.07]' : ''}`}>
      <span aria-hidden className="absolute top-3 bottom-3 left-0 w-[3px] rounded-r-full" style={{ background: cancelada ? 'var(--faint)' : cor }} />
      <div className={cancelada ? 'text-muted' : ''}>
        <p className={`text-[1.15rem] leading-none font-semibold tracking-[-0.02em] tabular-nums ${cancelada ? 'line-through decoration-1' : ''}`}>{a.hora_inicio.slice(0, 5)}</p>
        <p className="mt-1 text-xs text-muted tabular-nums">{a.duracao_min} min</p>
      </div>
      <div className="min-w-0">
        <p className={`truncate leading-tight font-semibold ${cancelada ? 'text-muted' : ''}`}>
          {a.servico}
          <span className="font-normal text-muted"> · {a.instrutor ?? 'a confirmar'}</span>
        </p>
        <div className="mt-1.5 flex min-h-5 items-center gap-2">
          {cancelada ? (
            <Etiqueta tom="neutro">Cancelada</Etiqueta>
          ) : reservada ? (
            <AoConfirmar chave={`inscrever_aula:${a.id}`}>
              <Etiqueta tom="ok">Reservada</Etiqueta>
            </AoConfirmar>
          ) : emEspera ? (
            <AoConfirmar chave={`lista_espera:${a.id}`}>
              <Etiqueta tom="espera">Em espera · n.º {espera.get(a.id)}</Etiqueta>
            </AoConfirmar>
          ) : e.tipo === 'em_curso' ? (
            <Etiqueta tom="espera">A confirmar…</Etiqueta>
          ) : e.tipo === 'por_abrir' ? (
            <p className="text-xs text-muted">
              Reservas abrem <span className="font-medium text-foreground">{quandoAbre(e.abre, agora)}</span>
            </p>
          ) : (
            <>
              <div className="h-[3px] max-w-24 flex-1 overflow-hidden rounded-full bg-track" role="img" aria-label={`${a.ocupadas} de ${a.lotacao} lugares ocupados`}>
                <div className="rc-barra h-full rounded-full" style={{ background: cor, transform: `scaleX(${Math.min(1, a.ocupadas / a.lotacao)})` }} />
              </div>
              <p className="shrink-0 text-xs font-medium text-muted tabular-nums">{vagas(a)}</p>
            </>
          )}
        </div>
      </div>

      {/* "contents": o botão fica na 3.ª coluna e um erro do pedido ocupa a linha de baixo. */}
      <div className="contents">
        {e.tipo === 'reservar' && mesCheio && <Etiqueta tom="neutro">Limite do mês</Etiqueta>}
        {e.tipo === 'reservar' && !mesCheio && (
          <BotaoPedido
            tipo="inscrever_aula"
            alvo={a.id}
            rotulo="Reservar"
            compacto
            avisoAnterior={recusa}
            confirmar={limite?.tipo === 'semana' ? { titulo: limite.titulo, texto: limite.texto, botao: limite.botao } : undefined}
          />
        )}
        {e.tipo === 'cancelar' && (
          <BotaoPedido
            tipo="cancelar_aula"
            alvo={a.id}
            rotulo="Cancelar"
            variante="discreto"
            perigoTexto
            avisoAnterior={recusa}
            confirmar={{
              titulo: 'Cancelar a reserva?',
              texto: `${a.servico}, ${tituloDia(a.data, hoje).toLowerCase()} às ${a.hora_inicio.slice(0, 5)}. O seu lugar fica livre para outra pessoa.`,
              botao: 'Sim, cancelar reserva', perigo: true,
            }}
          />
        )}
        {e.tipo === 'cheia' &&
          (emEspera ? (
            <BotaoPedido
              tipo="sair_lista_espera"
              alvo={a.id}
              rotulo="Sair"
              variante="discreto"
              perigoTexto
              confirmar={{ titulo: 'Sair da lista de espera?', texto: `${a.servico}, ${tituloDia(a.data, hoje).toLowerCase()} às ${a.hora_inicio.slice(0, 5)}.`, botao: 'Sim, sair', perigo: true }}
            />
          ) : (
            <BotaoPedido tipo="lista_espera" alvo={a.id} rotulo="Lista de espera" variante="secundario" compacto avisoAnterior={recusa} />
          ))}
      </div>
      {nota && <p className="col-span-2 col-start-2 text-[0.8rem] leading-snug text-muted">{nota}</p>}
    </li>
  )
}
