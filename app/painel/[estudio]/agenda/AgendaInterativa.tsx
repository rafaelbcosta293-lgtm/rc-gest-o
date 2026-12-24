'use client'

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { useVerificacaoPeriodica } from '@/components/useVerificacaoPeriodica'
import { useRouter } from 'next/navigation'
import dynamic from 'next/dynamic'
import { createPortal } from 'react-dom'
import { ClipboardX, Euro, Minus, Plus, HelpCircle, StickyNote, TriangleAlert, UserX } from 'lucide-react'
import FolhaInferior from '@/components/FolhaInferior'
import type { ClienteOpcao } from '@/components/ClienteCombobox'
import type { LeadOpcao } from '@/components/CamposSessaoExperimental'
import { rotuloTipoEvento, type LimiteRepeticao, type Repeticao } from '@/lib/data/agenda'
import { disporBlocos, type PosicaoBloco } from '@/lib/data/agendaLayout'
import NextLink from 'next/link'
import { nomeCurto } from '@/lib/data/clientes'
import { ALERTAS } from '@/lib/data/constantes'
import { fmt, DIAS_SEMANA } from '@/lib/data/presencas'
import { estadoDoPlano, faltaInstrutor, precisaDePlano } from '@/lib/data/controloInstrutores'
import {
  criarEventoRapido,
  atualizarEventoRapido,
  moverEventoRapido,
  redimensionarEventoRapido,
  desmarcarEventoRapido,
  guardarMotivoDesmarcacaoRapido,
  reativarEventoRapido,
  apagarEventoRapido,
  pararSerieRapido,
  type EscopoApagar,
  type EscopoEditar,
} from './actions'
import type { EventoAgenda, TipoEventoAgenda as TipoEvento } from '@/lib/supabase/database.types'
import { useEdicaoAulas } from '../aulas/useEdicaoAulas'
import { confirmar } from '@/components/confirmar'
import { EVENTO_NOVO } from './BotaoNovoEvento'

// Carregado só quando se abre mesmo o modal (criar/editar) — nunca faz
// parte do bundle inicial da Agenda, a página mais visitada da app.
const EventoModalOverlay = dynamic(() => import('./EventoModalOverlay'), { ssr: false })

// Uma aula de grupo (Treino Acompanhado, Pilates) mostrada na grelha da
// Agenda — a sala é a mesma, por isso ocupa espaço ao lado dos treinos.
// Arrasta-se e estica-se como um treino (ver useEdicaoAulas); abrir a
// aula mostra os inscritos e as presenças.
export type AulaNaAgenda = {
  id: string
  // O horário semanal que a gerou (null = aula avulsa).
  horarioId: string | null
  data: string
  hora_inicio: string
  duracao_min: number
  servicoNome: string
  servicoChave: string
  instrutorNome: string | null
  inscritos: number
  lotacao: number
  cancelada: boolean
  href: string
}

export type EventoComNomes = EventoAgenda & {
  cliente: {
    id: string
    nome: string
    nome_preferido: string | null
    estudio_id: number
    numero_socio: string | null
    estado: string
    alerta: string
    inicio_contrato?: string | null
    // Renovação anual do seguro por pagar (ver segurosPorPagar).
    seguro_em_divida?: boolean
    // Para a velinha no dia de anos (23 dez 2026).
    nascimento?: string | null
  } | null
  pt: { id: string; nome: string } | null
  // Hora em que o cliente fez check-in no tablet (se fez).
  checkin_em?: string | null
  // Plano de treino ligado a este treino (null = não tem). Só vem
  // preenchido na parte da Agenda que conta para o controlo.
  plano?: { id: string; exercicios: number } | null
}

export type PtOpcao = { id: string; nome: string }
export type EstudioOpcao = { id: number; nome: string }

// Treinos em simultâneo guardam uma linha por pessoa (grupo_id
// partilhado) — o rótulo junta os nomes para se ver logo quem treina
// junto, sem abrir o evento.
// Nome do plano/pacote para quem treina acompanhado, pelo nº de
// pessoas no treino em simultâneo — segue a mesma nomenclatura dos
// planos (ex.: "Express 8 - Dual"/"- Trio").
const ROTULO_ACOMPANHADO: Record<number, string> = { 2: 'Dual', 3: 'Trio' }

// O dia e o mês do nascimento batem com o do treino (29/2 conta a 28/2
// nos anos que não são bissextos).
function fazAnosEm(nascimento: string | null | undefined, data: string) {
  if (!nascimento) return false
  const md = nascimento.slice(5, 10)
  const dia = data.slice(5, 10)
  if (md === dia) return true
  const ano = Number(data.slice(0, 4))
  const bissexto = (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0
  return md === '02-29' && dia === '02-28' && !bissexto
}

function rotuloEvento(grupo: EventoComNomes[], estudioId: number) {
  const primeiro = grupo[0]
  // Sessão experimental a dois: os dois nomes no mesmo bloco.
  if (primeiro.tipo === 'Sessão experimental') {
    const nomes = grupo.map((e) => e.titulo?.trim()).filter((n): n is string => !!n)
    return rotuloTipoEvento(primeiro.tipo, nomes.length > 0 ? nomes.join(' + ') : null, primeiro.visita_tipo)
  }
  // Só primeiro + último nome — menos ruído visual do que o nome
  // completo; o nome preferido do cliente (quando existe) sobrepõe-se
  // ao primeiro nome (ver lib/data/clientes.ts: nomeCurto).
  const nomes = grupo
    .filter((e) => e.cliente)
    .map((e) => {
      const base = nomeCurto(e.cliente!.nome, e.cliente!.nome_preferido)
      // Velinha no dia de anos, para quem está com o cliente lhe dar os
      // parabéns em pessoa (pedido de 23 dez 2026).
      const curto = fazAnosEm(e.cliente!.nascimento, e.data) ? `🎂 ${base}` : base
      return e.cliente!.estudio_id !== estudioId ? `↔ ${curto}` : curto
    })
  if (nomes.length > 0) {
    const sufixo = ROTULO_ACOMPANHADO[nomes.length]
    return sufixo ? `(${sufixo}) ${nomes.join(' + ')}` : nomes.join(' + ')
  }
  return primeiro.titulo ?? primeiro.tipo
}

// Nº de sócio de quem está no treino — pequeno e discreto, numa linha
// à parte por baixo do nome, só para consulta rápida sem abrir o
// evento.
function numerosSocioEvento(grupo: EventoComNomes[]) {
  const numeros = grupo.map((e) => e.cliente?.numero_socio).filter((n): n is string => !!n)
  return numeros.length > 0 ? numeros.join(', ') : null
}

// Pendente/Suspenso/Inativo só acontecem por falta de pagamento em dia
// (ver lib/data/estadoClientes.ts) — por isso o motivo mostrado no
// aviso é já "mensalidade", não o nome técnico do estado.
const MOTIVO_ESTADO: Record<string, string> = {
  Pendente: 'mensalidade em atraso',
  Suspenso: 'mensalidade suspensa',
  Inativo: 'mensalidade inativa',
}

// Pagamentos em falta (sinal do euro, pedido do Rafael de 18 de dezembro
// de 2026): mensalidade em atraso e/ou seguro por renovar — uma linha
// por cliente deste evento, para se perceber sem sair da agenda. null
// quando não falta nada.
function pagamentosEmFaltaEvento(grupo: EventoComNomes[]): string | null {
  const linhas = grupo
    .map((e) => {
      if (!e.cliente) return null
      const motivos: string[] = []
      if (e.cliente.estado !== 'Ativo') {
        motivos.push(MOTIVO_ESTADO[e.cliente.estado] ?? e.cliente.estado)
      }
      if (e.cliente.seguro_em_divida) motivos.push('seguro por pagar')
      if (motivos.length === 0) return null
      return `${nomeCurto(e.cliente.nome, e.cliente.nome_preferido)}: ${motivos.join(', ')}`
    })
    .filter((l): l is string => !!l)
  return linhas.length > 0 ? `Pagamentos em falta\n${linhas.join('\n')}` : null
}

// Alertas da ficha (triângulo vermelho): lesão, doença, limitação, prova.
function alertasEvento(grupo: EventoComNomes[]): string | null {
  const linhas = grupo
    .map((e) => {
      if (!e.cliente || e.cliente.alerta === 'Nenhum') return null
      const alertaInfo = ALERTAS[e.cliente.alerta as keyof typeof ALERTAS]
      if (!alertaInfo) return null
      return `${nomeCurto(e.cliente.nome, e.cliente.nome_preferido)}: ${alertaInfo.label}`
    })
    .filter((l): l is string => !!l)
  return linhas.length > 0 ? linhas.join('\n') : null
}

// Controlo dos instrutores (ver lib/data/controloInstrutores.ts): o que
// falta neste treino — instrutor associado e/ou plano de treino. Num
// treino em simultâneo, o plano é por cliente; diz-se a quem falta.
function faltasDeControlo(grupo: EventoComNomes[], amanha: string): { instrutor: string | null; plano: string | null } {
  const instrutor = grupo.some(faltaInstrutor) ? 'Sem instrutor associado — abre o treino e escolhe quem o dá' : null
  const semPlano = grupo.filter((e) => precisaDePlano(e, amanha) && estadoDoPlano(e.plano) !== 'feito')
  if (semPlano.length === 0) return { instrutor, plano: null }
  const quem =
    grupo.length > 1
      ? ` (${semPlano.map((e) => (e.cliente ? nomeCurto(e.cliente.nome, e.cliente.nome_preferido) : 'cliente')).join(', ')})`
      : ''
  const soVazios = semPlano.every((e) => estadoDoPlano(e.plano) === 'vazio')
  return { instrutor, plano: `${soVazios ? 'Plano de treino vazio, sem exercícios' : 'Sem plano de treino'}${quem}` }
}

// A nota deixada no agendamento (num treino em simultâneo é a mesma em
// todas as pessoas; se por acaso diferirem, mostram-se todas, sem repetir).
function notaDoEvento(grupo: EventoComNomes[]): string | null {
  const notas = [...new Set(grupo.map((e) => e.nota?.trim()).filter((n): n is string => !!n))]
  return notas.length > 0 ? notas.join('\n') : null
}

function minutosParaHora(minutos: number) {
  const h = Math.floor(minutos / 60) % 24
  const m = minutos % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function minutosDoDia(horaInicio: string) {
  const [h, m] = horaInicio.slice(0, 5).split(':').map(Number)
  return h * 60 + m
}

function horaFim(horaInicio: string, duracaoMin: number) {
  return minutosParaHora(minutosDoDia(horaInicio) + duracaoMin)
}

export type EstadoModal =
  | { aberto: false }
  | { aberto: true; modo: 'criar'; data: string; horaInicio: string; duracaoMin: number }
  // grupo inclui sempre o próprio evento — tem 1 elemento quando é só
  // uma pessoa, vários quando é um treino em simultâneo.
  | { aberto: true; modo: 'editar'; evento: EventoComNomes; grupo: EventoComNomes[] }

// Níveis de zoom (pixels por minuto) — cada passo sobe/desce 50
// pontos percentuais (50%, 100%, 150%, ..., 500%), sempre relativo a
// NIVEIS_ZOOM[ZOOM_OMISSAO] = "100%". A agenda abre em ZOOM_INICIAL
// (200% = 54px por hora, perto dos 48px do Google Calendar): o dia de
// trabalho inteiro cabe num ecrã e o texto dos blocos adapta-se à
// altura (ver BlocoEvento), por isso nunca fica cortado.
export const NIVEIS_ZOOM = [0.225, 0.45, 0.675, 0.9, 1.125, 1.35, 1.575, 1.8, 2.025, 2.25]
const ZOOM_OMISSAO = 1
export const ZOOM_INICIAL = 3

// Blocos ao estilo do Calendário do iPhone/iPad: cor sólida por tipo,
// texto branco, cantos arredondados e SEM contorno — o que separa dois
// blocos vizinhos é o fio branco da grelha que fica entre eles.
// A Agenda é a exceção à paleta reduzida da app (pedido do dono): aqui a
// cor distingue o tipo de evento, por isso as cores vão escritas em
// hexadecimal — não passam pelas famílias de cor redefinidas no tema.
const COR_BLOCO: Record<string, string> = {
  // Grafite neutro (era um castanho-acinzentado, que deixava a grelha
  // baça). Todas um pouco mais claras a pedido do dono (21 dez 2026),
  // sem perder a leitura da letra branca.
  Treino: '#6E6E75',
  'Sessão experimental': '#6E6E75',
  Avaliação: '#3F7FC2',
  Reunião: '#1F7A52',
  Outro: '#C4962A',
}
// Cor da letra sobre a cor cheia: branca, menos no dourado de "Outro",
// onde o branco se lia mal.
const COR_LETRA_BLOCO: Record<string, string> = { Outro: '#1A1405' }
// Desmarcados: quase da cor do fundo, texto e contorno cinza-claro —
// estão lá para consulta, sem competir com os treinos que aconteceram.
const COR_BLOCO_CANCELADO = '#F5F3F0'
const COR_TEXTO_CANCELADO = '#8A8279'
const COR_CONTORNO_CANCELADO = '#E0DBD4'
const COR_ABA_CANCELADO = '#D8B9B5'
// Largura (px) da aba que cada desmarcado deixa à vista, à direita, por
// trás dos eventos ativos.
const ABA_CANCELADO = 12
const ALTURA_MIN_BLOCO = 18

// A cruz de "criar evento" é desenhada pela própria página (ver
// GrelhaInterativa), não é um cursor do sistema: a cruz do Windows muda
// de cor consoante o fundo e as definições do ponteiro, e chegava a
// ficar branca, invisível sobre a grelha clara. Assim é sempre preta.
const CRUZ_TAMANHO = 21
const CRUZ_ESPESSURA = 2

type PedidoSerie =
  | { tipo: 'mover'; id: string; data: string; horaInicio: string }
  | { tipo: 'redimensionar'; id: string; horaInicio: string; duracaoMin: number }

const DIAS_LONGOS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']
const diaLongo = (iso: string) => DIAS_LONGOS[new Date(`${iso}T12:00:00Z`).getUTCDay()]
const diaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

// A caixa que aparece ao largar um evento repetido: aplicar a mudança
// só a este, a este e aos seguintes, ou à série toda.
function PerguntaSerie({
  pedido,
  evento,
  onEscolher,
  onCancelar,
}: {
  pedido: PedidoSerie
  evento: EventoComNomes | null
  onEscolher: (escopo: EscopoEditar) => void
  onCancelar: () => void
}) {
  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      if (e.key === 'Escape') onCancelar()
    }
    document.addEventListener('keydown', tecla)
    return () => document.removeEventListener('keydown', tecla)
  }, [onCancelar])

  const mudaDia = pedido.tipo === 'mover' && evento && pedido.data !== evento.data
  const descricao =
    pedido.tipo === 'mover'
      ? mudaDia && evento
        ? `De ${diaLongo(evento.data)} ${diaMes(evento.data)} às ${evento.hora_inicio.slice(0, 5)} para ${diaLongo(pedido.data)} ${diaMes(pedido.data)} às ${pedido.horaInicio.slice(0, 5)}.`
        : `Passa a começar às ${pedido.horaInicio.slice(0, 5)}.`
      : `Passa a ser das ${pedido.horaInicio.slice(0, 5)}, com ${pedido.duracaoMin} min.`
  const botao = 'w-full rounded-xl border border-border-subtle px-4 py-2.5 text-left text-sm hover:border-brand hover:bg-brand/[.08]'
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={onCancelar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Treino repetido"
        className="w-full max-w-sm rounded-2xl border border-border-subtle bg-surface p-5 shadow-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-base font-bold text-foreground">Este treino repete-se</h2>
        <p className="mt-1 text-sm text-muted">{descricao} A que treinos aplicar?</p>
        <div className="mt-4 flex flex-col gap-2">
          <button type="button" autoFocus onClick={() => onEscolher('um')} className={botao}>
            <span className="font-semibold text-foreground">Só este</span>
          </button>
          <button type="button" onClick={() => onEscolher('seguintes')} className={botao}>
            <span className="font-semibold text-foreground">Este e os seguintes</span>
          </button>
          <button type="button" onClick={() => onEscolher('serie')} className={botao}>
            <span className="font-semibold text-foreground">Todos os da série</span>
          </button>
        </div>
        <p className="mt-3 text-xs text-muted">
          {mudaDia ? 'Os outros treinos mudam o mesmo número de dias. ' : ''}Os que já aconteceram ou foram desmarcados ficam como estão.
        </p>
        <button type="button" onClick={onCancelar} className="mt-3 w-full text-center text-xs font-semibold text-muted underline hover:text-foreground">
          Cancelar (não mudar nada)
        </button>
      </div>
    </div>
  )
}

// De quanto em quanto tempo a Agenda aberta vai ver quem já fez
// check-in no tablet (só com o separador à vista e a ver o dia de hoje).
const INTERVALO_CHEGADAS_MS = 60_000

const hojeNoBrowser = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Um evento novo pedido pelo botão: no dia escolhido, à próxima hora
// certa se for hoje (entre as 7h e as 21h), senão às 9h; 1 hora.
function novoNoDia(data: string): { data: string; horaInicio: string; duracaoMin: number } {
  const agora = new Date()
  const hoje = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}`
  const hora = data === hoje ? Math.min(21, Math.max(7, agora.getHours() + 1)) : 9
  return { data, horaInicio: `${String(hora).padStart(2, '0')}:00`, duracaoMin: 60 }
}

export default function AgendaInterativa({
  slug,
  estudioId,
  dias,
  eventos: eventosDaPagina,
  clientes,
  outroEstudio,
  clientesOutroEstudio,
  leads,
  pts,
  somenteLeitura,
  diasFechados = {},
  aulas = [],
  abrirNovoEm = null,
  abrirEventoId = null,
}: {
  slug: string
  estudioId: number
  dias: string[]
  eventos: EventoComNomes[]
  clientes: ClienteOpcao[]
  outroEstudio: EstudioOpcao | null
  clientesOutroEstudio: ClienteOpcao[]
  leads: LeadOpcao[]
  pts: PtOpcao[]
  somenteLeitura: boolean
  // Dias em que o estúdio está fechado (feriados): data → motivo.
  diasFechados?: Record<string, string>
  // Aulas de grupo a mostrar na grelha (vazio = escondidas).
  aulas?: AulaNaAgenda[]
  // A janela já aberta ao chegar à página: ?novo=1 (criar, no dia de
  // ?data=) ou ?evento=<id> (editar esse evento — os links antigos para
  // /agenda/novo e /agenda/<id> vêm parar aqui).
  abrirNovoEm?: string | null
  abrirEventoId?: string | null
}) {
  const router = useRouter()
  // As aulas de grupo arrastam-se e esticam-se como os treinos.
  const edicaoAulas = useEdicaoAulas({ slug, aulas, diasFechados })
  const [modal, setModal] = useState<EstadoModal>(() => {
    if (somenteLeitura) return { aberto: false }
    const evento = abrirEventoId ? eventosDaPagina.find((e) => e.id === abrirEventoId) : undefined
    if (evento) {
      const grupo = evento.grupo_id ? eventosDaPagina.filter((e) => e.grupo_id === evento.grupo_id) : [evento]
      return { aberto: true, modo: 'editar', evento, grupo }
    }
    if (abrirNovoEm) return { aberto: true, modo: 'criar', ...novoNoDia(abrirNovoEm) }
    return { aberto: false }
  })
  // "+ Evento" (BotaoNovoEvento) pede a janela de criar sem mudar de página.
  useEffect(() => {
    function aoPedirNovo(e: Event) {
      if (somenteLeitura) return
      setModal({ aberto: true, modo: 'criar', ...novoNoDia((e as CustomEvent<string>).detail) })
    }
    window.addEventListener(EVENTO_NOVO, aoPedirNovo)
    return () => window.removeEventListener(EVENTO_NOVO, aoPedirNovo)
  }, [somenteLeitura])
  const [zoomIndice, setZoomIndice] = useState(ZOOM_INICIAL)
  const [aPendente, iniciarTransicao] = useTransition()
  const [erro, setErro] = useState<string | null>(null)
  const pxPorMinuto = NIVEIS_ZOOM[zoomIndice]

  // Check-ins feitos no tablet depois de a página abrir: a Agenda vai
  // buscá-los sozinha (evento → hora de chegada), para a barra verde
  // aparecer no treino sem ninguém ter de recarregar a página.
  const [chegadas, setChegadas] = useState<Record<string, string | null>>({})
  useVerificacaoPeriodica(async () => {
    if (!dias.includes(hojeNoBrowser())) return
    try {
      const resposta = await fetch('/api/agenda/checkins', { cache: 'no-store' })
      if (!resposta.ok) return
      setChegadas((await resposta.json()) as Record<string, string | null>)
    } catch {
      // sem rede por um momento: tenta outra vez na próxima volta
    }
  }, INTERVALO_CHEGADAS_MS)
  const eventos = useMemo(
    () => eventosDaPagina.map((e) => (!e.checkin_em && chegadas[e.id] ? { ...e, checkin_em: chegadas[e.id] } : e)),
    [eventosDaPagina, chegadas]
  )

  function fechar() {
    setModal({ aberto: false })
    setErro(null)
    // Sem isto, recarregar a página voltava a abrir a janela.
    const url = new URL(window.location.href)
    if (url.searchParams.has('evento') || url.searchParams.has('novo')) {
      url.searchParams.delete('evento')
      url.searchParams.delete('novo')
      router.replace(url.pathname + url.search, { scroll: false })
    }
  }

  function aposSucesso() {
    fechar()
    router.refresh()
  }

  // Arrastar (mover ou esticar) um evento que faz parte de uma série:
  // antes de gravar pergunta-se se é só este, este e os seguintes, ou
  // toda a série — a mesma regra de editar ou apagar.
  const [pedidoSerie, setPedidoSerie] = useState<PedidoSerie | null>(null)

  function aplicarArrasto(pedido: PedidoSerie, escopo: EscopoEditar) {
    setPedidoSerie(null)
    const evento = eventos.find((e) => e.id === pedido.id)
    const grupoId = evento?.grupo_id ?? null
    const serieId = evento?.serie_id ?? null
    iniciarTransicao(async () => {
      const resultado =
        pedido.tipo === 'mover'
          ? await moverEventoRapido({ estudioSlug: slug, id: pedido.id, grupoId, data: pedido.data, horaInicio: pedido.horaInicio, serieId, escopo })
          : await redimensionarEventoRapido({ estudioSlug: slug, id: pedido.id, grupoId, horaInicio: pedido.horaInicio, duracaoMin: pedido.duracaoMin, serieId, escopo })
      if ('error' in resultado) setErro(resultado.error)
      else router.refresh()
    })
  }

  function mover(id: string, novaData: string, novaHoraInicio: string) {
    const original = eventos.find((e) => e.id === id)
    if (diasFechados[novaData] && original?.data !== novaData) {
      setErro(`O estúdio está fechado neste dia (${diasFechados[novaData]}) — não se podem marcar treinos.`)
      return
    }
    const pedido: PedidoSerie = { tipo: 'mover', id, data: novaData, horaInicio: novaHoraInicio }
    if (eventos.find((e) => e.id === id)?.serie_id) setPedidoSerie(pedido)
    else aplicarArrasto(pedido, 'um')
  }

  function redimensionar(id: string, horaInicio: string, duracaoMin: number) {
    const pedido: PedidoSerie = { tipo: 'redimensionar', id, horaInicio, duracaoMin }
    if (eventos.find((e) => e.id === id)?.serie_id) setPedidoSerie(pedido)
    else aplicarArrasto(pedido, 'um')
  }

  function aoSubmeter(formData: FormData, clienteIds: string[]) {
    const campos = {
      estudioSlug: slug,
      tipo: formData.get('tipo') as TipoEvento,
      clienteIds,
      ptId: (formData.get('pt_id') as string) || null,
      titulo: (formData.get('titulo') as string)?.trim() || null,
      leadId: (formData.get('lead_id') as string) || null,
      visitaTipo: (formData.get('visita_tipo') as string) || null,
      telefone: (formData.get('telefone') as string)?.trim() || null,
      // Segunda pessoa de uma Sessão experimental (campos "…_2").
      segundaPessoa: (formData.get('titulo_2') as string)?.trim()
        ? {
            id: (formData.get('pessoa2_id') as string) || null,
            titulo: (formData.get('titulo_2') as string).trim(),
            leadId: (formData.get('lead_id_2') as string) || null,
            telefone: (formData.get('telefone_2') as string)?.trim() || null,
          }
        : null,
      data: formData.get('data') as string,
      horaInicio: formData.get('hora_inicio') as string,
      duracaoMin: Number(formData.get('duracao_min')) || 40,
      nota: (formData.get('nota') as string)?.trim() || null,
    }

    iniciarTransicao(async () => {
      let resultado
      if (modal.aberto && modal.modo === 'editar') {
        const escopo = ((formData.get('escopo') as string) || 'um') as EscopoEditar
        resultado = await atualizarEventoRapido({
          ...campos,
          id: modal.evento.id,
          grupoId: modal.evento.grupo_id,
          serieId: modal.evento.serie_id,
          escopo,
          estudioId,
        })
      } else {
        const repeticao = (formData.get('repeticao') as Repeticao) || 'nao'
        const limiteModo = (formData.get('limite_modo') as string) || 'vezes'
        const repeteAte = (formData.get('repete_ate') as string) || null
        const repeteVezes = (formData.get('repete_vezes') as string) || null
        const limite: LimiteRepeticao =
          limiteModo === 'indefinido'
            ? { modo: 'indefinido' }
            : limiteModo === 'ate' && repeteAte
              ? { modo: 'ate', ate: repeteAte }
              : { modo: 'vezes', vezes: repeteVezes ? Number(repeteVezes) : 8 }
        resultado = await criarEventoRapido({ ...campos, estudioId, repeticao, limite })
      }
      if ('error' in resultado) setErro(resultado.error)
      else aposSucesso()
    })
  }

  async function pararSerie() {
    if (!(modal.aberto && modal.modo === 'editar' && modal.evento.serie_id)) return
    if (
      !(await confirmar(
        'Parar esta série de vez? As próximas ocorrências já agendadas ficam desmarcadas (o histórico mantém-se); a série deixa de gerar mais.'
      ))
    ) {
      return
    }
    const serieId = modal.evento.serie_id
    iniciarTransicao(async () => {
      const resultado = await pararSerieRapido({ estudioSlug: slug, serieId })
      if ('error' in resultado) setErro(resultado.error)
      else aposSucesso()
    })
  }

  function guardarMotivo(motivo: string) {
    if (!(modal.aberto && modal.modo === 'editar')) return
    const { id, grupo_id } = modal.evento
    iniciarTransicao(async () => {
      const resultado = await guardarMotivoDesmarcacaoRapido({ estudioSlug: slug, id, grupoId: grupo_id, motivo })
      if ('error' in resultado) setErro(resultado.error)
      else aposSucesso()
    })
  }

  function desmarcar(contarComoRealizado: boolean, foiRemarcado: boolean, motivo: string) {
    if (!(modal.aberto && modal.modo === 'editar')) return
    const { id, grupo_id } = modal.evento
    iniciarTransicao(async () => {
      const resultado = await desmarcarEventoRapido({
        estudioSlug: slug,
        id,
        grupoId: grupo_id,
        motivo,
        contarComoRealizado,
        foiRemarcado,
      })
      if ('error' in resultado) setErro(resultado.error)
      else aposSucesso()
    })
  }

  function reativar() {
    if (!(modal.aberto && modal.modo === 'editar')) return
    const { id, grupo_id } = modal.evento
    iniciarTransicao(async () => {
      const resultado = await reativarEventoRapido({ estudioSlug: slug, id, grupoId: grupo_id })
      if ('error' in resultado) setErro(resultado.error)
      else aposSucesso()
    })
  }

  function apagar(escopo: EscopoApagar) {
    if (!(modal.aberto && modal.modo === 'editar')) return
    const { id, grupo_id, serie_id, data } = modal.evento
    iniciarTransicao(async () => {
      const resultado = await apagarEventoRapido({
        estudioSlug: slug,
        id,
        grupoId: grupo_id,
        serieId: serie_id,
        data,
        escopo,
      })
      if ('error' in resultado) setErro(resultado.error)
      else aposSucesso()
    })
  }

  const porDia: Record<string, EventoComNomes[]> = {}
  for (const e of eventos) {
    const lista = porDia[e.data] ?? []
    lista.push(e)
    porDia[e.data] = lista
  }

  function abrirParaEditar(evento: EventoComNomes) {
    // Conta só de leitura: a Agenda é para ver, nada se abre nem edita.
    if (somenteLeitura) return
    const grupo = evento.grupo_id ? eventos.filter((e) => e.grupo_id === evento.grupo_id) : [evento]
    setModal({ aberto: true, modo: 'editar', evento, grupo })
  }

  return (
    <>
      {/* Erros de arrastar/mover (com a janela fechada não havia onde os ver). */}
      {(erro || edicaoAulas.erro) && !modal.aberto && (
        <div
          role="alert"
          className="mt-1.5 flex items-start justify-between gap-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
        >
          <span>{erro || edicaoAulas.erro}</span>
          <button
            type="button"
            onClick={() => {
              setErro(null)
              edicaoAulas.limparErro()
            }}
            className="shrink-0 text-xs font-semibold underline"
          >
            Fechar
          </button>
        </div>
      )}
      <GrelhaInterativa
        dias={dias}
        estudioId={estudioId}
        diasFechados={diasFechados}
        aulas={aulas}
        porDia={porDia}
        onMover={mover}
        onRedimensionar={redimensionar}
        onClickVazio={(dia, horaInicio, duracaoMin) =>
          setModal({ aberto: true, modo: 'criar', data: dia, horaInicio, duracaoMin })
        }
        onAbrirEvento={abrirParaEditar}
        onMoverAula={edicaoAulas.moverAula}
        onRedimensionarAula={edicaoAulas.redimensionarAula}
        onAbrirAula={(a) => router.push(a.href)}
        pxPorMinuto={pxPorMinuto}
        zoomIndice={zoomIndice}
        onZoomIndiceChange={setZoomIndice}
        somenteLeitura={somenteLeitura}
      />

      {edicaoAulas.dialogo}

      {pedidoSerie && (
        <PerguntaSerie
          pedido={pedidoSerie}
          evento={eventos.find((e) => e.id === pedidoSerie.id) ?? null}
          onEscolher={(escopo) => aplicarArrasto(pedidoSerie, escopo)}
          onCancelar={() => setPedidoSerie(null)}
        />
      )}

      {modal.aberto && (
        <EventoModalOverlay
          modal={modal}
          clientes={clientes}
          outroEstudio={outroEstudio}
          clientesOutroEstudio={clientesOutroEstudio}
          leads={leads}
          pts={pts}
          estudioId={estudioId}
          erro={erro}
          aPendente={aPendente}
          slug={slug}
          onFechar={fechar}
          onSubmeter={aoSubmeter}
          onDesmarcar={desmarcar}
          onGuardarMotivo={guardarMotivo}
          onReativar={reativar}
          onApagar={apagar}
          onPararSerie={pararSerie}
          somenteLeitura={somenteLeitura}
        />
      )}
    </>
  )
}

// A grelha mostra o dia inteiro, das 00h00 às 24h00 — cada evento fica
// posicionado exatamente à sua hora e minuto (não há blocos fixos de
// meia hora a condicionar onde um evento pode ficar).
const GRADE_HORA_INICIO = 0
const GRADE_HORA_FIM = 24
const HORAS_GRADE = Array.from(
  { length: GRADE_HORA_FIM - GRADE_HORA_INICIO + 1 },
  (_, i) => GRADE_HORA_INICIO + i
)
const DURACAO_MIN_MINIMA = 5

// A grelha abre sempre a mostrar a partir desta hora (em vez do topo,
// meia-noite) — ninguém treina de madrugada, por isso não faz sentido
// começar a ver aí por omissão.
const HORA_INICIAL_VISIVEL = 6

type EventoPosicionado = {
  evento: EventoComNomes
  grupo: EventoComNomes[]
  coluna: number
  colunas: number
  largura: number
  recuo: number
  nivel: number
  extra: number
  coberto: boolean
}

// Um treino em simultâneo tem uma linha por pessoa — todas com o mesmo
// grupo_id — mas só deve ocupar UM bloco na grelha (com todos os nomes),
// em vez de aparecerem lado a lado como se fossem eventos diferentes.
function representantesDoDia(eventosDia: EventoComNomes[]): { evento: EventoComNomes; grupo: EventoComNomes[] }[] {
  const vistos = new Set<string>()
  const resultado: { evento: EventoComNomes; grupo: EventoComNomes[] }[] = []
  for (const e of eventosDia) {
    if (vistos.has(e.id)) continue
    if (e.grupo_id) {
      const grupo = eventosDia.filter((x) => x.grupo_id === e.grupo_id)
      grupo.forEach((x) => vistos.add(x.id))
      resultado.push({ evento: e, grupo })
    } else {
      vistos.add(e.id)
      resultado.push({ evento: e, grupo: [e] })
    }
  }
  return resultado
}

// Dispõe os eventos do dia (ver lib/data/agendaLayout.ts): sobrepostos
// lado a lado, a alargar para o espaço livre; desmarcados por trás.
// As aulas de grupo entram na mesma disposição (ficam ao lado dos
// treinos à mesma hora, porque a sala é a mesma).
function disporEventosDoDia(
  eventosDia: EventoComNomes[],
  aulasDia: AulaNaAgenda[] = []
): { eventos: EventoPosicionado[]; aulas: (AulaNaAgenda & PosicaoBloco)[] } {
  const representantes = representantesDoDia(eventosDia)
  const porId = new Map(representantes.map((r) => [r.evento.id, r]))
  const aulaPorId = new Map(aulasDia.map((a) => [`aula:${a.id}`, a]))
  const posicoes = disporBlocos([
    ...representantes.map((r) => {
      const inicio = minutosDoDia(r.evento.hora_inicio)
      return { id: r.evento.id, inicio, fim: inicio + r.evento.duracao_min, cancelado: r.evento.estado === 'Cancelado' }
    }),
    ...aulasDia.map((a) => {
      const inicio = minutosDoDia(a.hora_inicio)
      return { id: `aula:${a.id}`, inicio, fim: inicio + a.duracao_min, cancelado: a.cancelada }
    }),
  ])
  return {
    eventos: posicoes.filter((p) => porId.has(p.id)).map((p) => ({ ...porId.get(p.id)!, ...p })),
    // (A aula por último: o "id" da posição traz o prefixo "aula:", e o
    // que interessa a quem arrasta e grava é o id verdadeiro da aula.)
    aulas: posicoes.filter((p) => aulaPorId.has(p.id)).map((p) => ({ ...p, ...aulaPorId.get(p.id)! })),
  }
}

// Arredondado aos 10 minutos aqui, na origem — para a caixa que
// acompanha o rato, a pré-visualização e a hora final gravada serem
// sempre exatamente o mesmo valor (nunca a pré-visualização encostar a
// uma hora redonda e a marcação ficar gravada uns minutos ao lado).
function minutoNoClique(clienteY: number, rectTop: number, pxPorMinuto: number) {
  const minutosExatos = (clienteY - rectTop) / pxPorMinuto
  const minutos = Math.round(minutosExatos / 10) * 10
  return Math.max(0, Math.min(GRADE_HORA_FIM * 60 - 10, minutos))
}

// Ao mover um evento, o início nunca pode sair da grelha nem empurrar o
// fim para fora dela.
function limitarInicio(inicioMin: number, duracaoMin: number) {
  return Math.max(0, Math.min(GRADE_HORA_FIM * 60 - duracaoMin, inicioMin))
}

// Um só arrasto de cada vez — a criar um evento novo (a partir de um
// espaço vazio), a redimensionar um existente (a partir de uma pega) ou
// a mover um existente (a partir do meio) — pode atravessar colunas
// (dias) diferentes, por isso vive aqui, não em cada coluna. Em ref
// (não state): o mousemove no window tem de ler sempre o valor mais
// recente sem obrigar a re-subscrever os listeners a cada pixel.
// O que se arrasta: um evento da Agenda ou uma aula de grupo — para a
// grelha é só um bloco com dia, hora e duração.
export type BlocoArrastavel = { id: string; data: string; hora_inicio: string; duracao_min: number; aula?: boolean }
const blocoDaAula = (a: AulaNaAgenda): BlocoArrastavel => ({ id: a.id, data: a.data, hora_inicio: a.hora_inicio, duracao_min: a.duracao_min, aula: true })

type Arrasto =
  | { tipo: 'criar'; dia: string; inicioMin: number }
  | { tipo: 'redimensionar'; evento: BlocoArrastavel; pega: 'topo' | 'fundo' }
  // "offsetMin" guarda a quantos minutos do início do evento é que o
  // rato agarrou (ex.: evento às 17h00, clicado a meio, às 17h20 → 20)
  // para o bloco se deslocar mantendo esse ponto fixo sob o rato, em
  // vez de "saltar" para o início do evento ficar sempre sob o rato.
  // "toque": movimento iniciado com o dedo (manter e arrastar), tratado
  // pelos eventos de toque em vez dos do rato.
  | { tipo: 'mover'; evento: BlocoArrastavel; offsetMin: number; toque?: boolean }

// Gestos de toque (tablet/telemóvel) num evento ou num espaço vazio.
type GestosToque = {
  onTouchStart: (e: React.TouchEvent) => void
  onTouchMove: (e: React.TouchEvent) => void
  onTouchEnd: (e: React.TouchEvent) => void
  onTouchCancel: () => void
}
const TOQUE_LONGO_MS = 350
const TOQUE_FOLGA_PX = 10

export function GrelhaInterativa({
  dias,
  estudioId,
  porDia,
  onMover,
  onRedimensionar,
  onClickVazio,
  onAbrirEvento,
  pxPorMinuto,
  zoomIndice,
  onZoomIndiceChange,
  somenteLeitura,
  diasFechados,
  aulas,
  onMoverAula,
  onRedimensionarAula,
  onAbrirAula,
  duracaoClique = 40,
  mapaDeAulas = false,
  classeAltura = 'h-[calc(100vh-200px)] min-h-[360px]',
}: {
  dias: string[]
  estudioId: number
  diasFechados: Record<string, string>
  aulas: AulaNaAgenda[]
  porDia: Record<string, EventoComNomes[]>
  onMover: (id: string, dia: string, horaInicio: string) => void
  onRedimensionar: (id: string, horaInicio: string, duracaoMin: number) => void
  onClickVazio: (dia: string, horaInicio: string, duracaoMin: number) => void
  onAbrirEvento: (evento: EventoComNomes) => void
  pxPorMinuto: number
  zoomIndice: number
  onZoomIndiceChange: (indice: number) => void
  somenteLeitura: boolean
  // Aulas de grupo editáveis como os treinos: arrastar para mover, puxar
  // o topo/fundo para esticar, botão direito (ou tocar) para abrir. Sem
  // estes três, a aula é só um atalho para a página dela.
  onMoverAula?: (id: string, dia: string, horaInicio: string) => void
  onRedimensionarAula?: (id: string, horaInicio: string, duracaoMin: number) => void
  onAbrirAula?: (aula: AulaNaAgenda) => void
  // Duração de um clique simples num espaço vazio (40 min nos treinos).
  duracaoClique?: number
  // A grelha é o mapa das aulas de grupo (muda só os textos de ajuda).
  mapaDeAulas?: boolean
  classeAltura?: string
}) {
  const aulasEditaveis = !somenteLeitura && !!onMoverAula && !!onRedimensionarAula && !!onAbrirAula
  // Um só dia (vista Dia) ocupa a largura toda; a semana continua a
  // precisar de largura mínima para as 7 colunas não ficarem espremidas.
  const colunas = `repeat(${dias.length}, 1fr)`
  const largura = dias.length > 1 ? 'min-w-[760px]' : 'min-w-[260px]'
  const alturaGrade = GRADE_HORA_FIM * 60 * pxPorMinuto

  const colRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const arrastoRef = useRef<Arrasto | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  // Hoje, na data deste computador — para o círculo no cabeçalho do dia.
  const [hojeIso] = useState(() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })

  // Ao abrir (ou mudar de dia/semana), a grelha começa logo a partir
  // das HORA_INICIAL_VISIVEL — nunca à meia-noite, onde não há nada.
  useEffect(() => {
    if (scrollRef.current) {
      // 10px de folga, para a etiqueta da primeira hora se ler inteira.
      scrollRef.current.scrollTop = Math.max(0, HORA_INICIAL_VISIVEL * 60 * pxPorMinuto - 10)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dias.join(',')])

  const [previa, setPrevia] = useState<{ dia: string; inicioMin: number; fimMin: number } | null>(null)
  const [arrastandoId, setArrastandoId] = useState<string | null>(null)
  // Toque em curso (tablet/telemóvel): onde começou, se já se mexeu (é
  // um deslizar da página, não um toque) e o temporizador do "manter".
  const toqueRef = useRef<{ x: number; y: number; mexeu: boolean; temporizador: ReturnType<typeof setTimeout> | null } | null>(null)
  // Quando foi o último toque — os browsers simulam eventos de rato a
  // seguir a um toque; com isto ignoram-se (a hora ao lado do "cursor" e
  // o menu do botão direito que o Android abre ao manter o dedo).
  const ultimoToqueRef = useRef(0)
  // (compara-se a hora do próprio evento, a mesma "régua" nos de toque e nos de rato)
  const foiToque = (quando: number) => quando - ultimoToqueRef.current < 1200
  // Um evento só fica com as pegas de redimensionar ativas depois de um
  // clique a selecioná-lo — sem isto, a pega (que é maior do que a
  // risca visível, de propósito) ficava sempre pronta a agarrar, e
  // tentar criar um evento novo logo a seguir a outro (ex.: às 7h40,
  // encostado a um das 7h-7h40) acabava sempre por redimensionar o
  // anterior em vez de criar um novo.
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null)
  // Hora sob o rato — acompanha sempre o cursor (ao contrário da régua
  // antiga, fixa na coluna da esquerda), tanto em repouso como durante
  // qualquer arrasto, arredondada aos 10 minutos.
  const [cursor, setCursor] = useState<{ x: number; y: number; minuto: number; cruz: boolean } | null>(null)

  // A cruz só aparece onde um clique cria um evento: na grelha vazia (ou
  // durante o arrasto de criação), nunca por cima de um bloco — aí o
  // cursor é a mão de arrastar.
  const mostraCruz = useCallback(
    (alvo: EventTarget | null, aCriar: boolean) =>
      !somenteLeitura &&
      (aCriar ||
        !(alvo instanceof Element && (alvo.closest('button') || alvo.closest('[data-fechado]') || alvo.closest('[data-aula]')))),
    [somenteLeitura]
  )

  function registarRef(dia: string) {
    return (el: HTMLDivElement | null) => {
      colRefs.current[dia] = el
    }
  }

  const localizar = useCallback(
    (clientX: number, clientY: number): { dia: string; minuto: number } | null => {
      // Só conta a parte da grelha que está mesmo à vista. As colunas têm
      // a altura das 24 horas e continuam "por trás" do cabeçalho e dos
      // filtros quando a grelha está rolada — sem este limite, a hora
      // acompanhava o rato para fora da agenda.
      const visivel = scrollRef.current?.getBoundingClientRect()
      if (visivel && (clientY < visivel.top || clientY > visivel.bottom || clientX < visivel.left || clientX > visivel.right)) {
        return null
      }
      for (const dia of dias) {
        const el = colRefs.current[dia]
        if (!el) continue
        const rect = el.getBoundingClientRect()
        if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
          return { dia, minuto: minutoNoClique(clientY, rect.top, pxPorMinuto) }
        }
      }
      return null
    },
    [dias, pxPorMinuto]
  )

  useEffect(() => {
    function mover(e: MouseEvent) {
      atualizar(e.clientX, e.clientY, e.target, !foiToque(e.timeStamp))
    }

    function atualizar(clientX: number, clientY: number, alvo: EventTarget | null, comCursor: boolean) {
      const loc = localizar(clientX, clientY)
      const arrasto = arrastoRef.current
      if (!comCursor) {
        // toque: não há cursor para acompanhar
      } else if (loc) {
        setCursor({ x: clientX, y: clientY, minuto: loc.minuto, cruz: mostraCruz(alvo, arrasto?.tipo === 'criar') })
      } else if (!arrasto) {
        // Fora da grelha e sem nenhum arrasto em curso — a hora some,
        // em vez de ficar presa no sítio onde o rato saiu (ex.: por
        // cima da barra de filtros, ou depois de rolar a grelha).
        setCursor(null)
      }

      if (!arrasto || !loc) return

      if (arrasto.tipo === 'criar') {
        setPrevia({
          dia: arrasto.dia,
          inicioMin: Math.min(arrasto.inicioMin, loc.minuto),
          fimMin: Math.max(arrasto.inicioMin, loc.minuto),
        })
      } else if (arrasto.tipo === 'redimensionar') {
        const inicioOriginal = minutosDoDia(arrasto.evento.hora_inicio)
        const fimOriginal = inicioOriginal + arrasto.evento.duracao_min
        if (arrasto.pega === 'topo') {
          setPrevia({
            dia: arrasto.evento.data,
            inicioMin: Math.min(loc.minuto, fimOriginal - DURACAO_MIN_MINIMA),
            fimMin: fimOriginal,
          })
        } else {
          setPrevia({
            dia: arrasto.evento.data,
            inicioMin: inicioOriginal,
            fimMin: Math.max(loc.minuto, inicioOriginal + DURACAO_MIN_MINIMA),
          })
        }
      } else {
        const novoInicio = limitarInicio(loc.minuto - arrasto.offsetMin, arrasto.evento.duracao_min)
        setPrevia({ dia: loc.dia, inicioMin: novoInicio, fimMin: novoInicio + arrasto.evento.duracao_min })
      }
    }

    function cancelarArrasto() {
      arrastoRef.current = null
      setPrevia(null)
      setArrastandoId(null)
    }

    function soltar(e: MouseEvent) {
      soltarEm(e.clientX, e.clientY)
    }

    function soltarEm(clientX: number, clientY: number) {
      const arrasto = arrastoRef.current
      if (!arrasto) return
      arrastoRef.current = null
      setPrevia(null)
      setArrastandoId(null)
      const loc = localizar(clientX, clientY)
      if (!loc) return

      if (arrasto.tipo === 'criar') {
        const inicio = Math.min(arrasto.inicioMin, loc.minuto)
        const fim = Math.max(arrasto.inicioMin, loc.minuto)
        const duracaoArrastada = fim - inicio
        onClickVazio(arrasto.dia, minutosParaHora(inicio), duracaoArrastada >= 15 ? duracaoArrastada : duracaoClique)
        return
      }

      if (arrasto.tipo === 'redimensionar') {
        const inicioOriginal = minutosDoDia(arrasto.evento.hora_inicio)
        const fimOriginal = inicioOriginal + arrasto.evento.duracao_min
        const novoInicio = arrasto.pega === 'topo' ? Math.min(loc.minuto, fimOriginal - DURACAO_MIN_MINIMA) : inicioOriginal
        const novoFim = arrasto.pega === 'fundo' ? Math.max(loc.minuto, inicioOriginal + DURACAO_MIN_MINIMA) : fimOriginal
        if (novoInicio !== inicioOriginal || novoFim !== fimOriginal) {
          const redimensionar = arrasto.evento.aula ? onRedimensionarAula : onRedimensionar
          redimensionar?.(arrasto.evento.id, minutosParaHora(novoInicio), novoFim - novoInicio)
        }
        return
      }

      const inicioOriginal = minutosDoDia(arrasto.evento.hora_inicio)
      const novoInicioMover = limitarInicio(loc.minuto - arrasto.offsetMin, arrasto.evento.duracao_min)
      if (loc.dia !== arrasto.evento.data || novoInicioMover !== inicioOriginal) {
        const mover = arrasto.evento.aula ? onMoverAula : onMover
        mover?.(arrasto.evento.id, loc.dia, minutosParaHora(novoInicioMover))
      }
    }

    // Esc cancela um arrasto em curso (criar, mover ou redimensionar) sem
    // gravar nada — tal como no Google Calendar.
    function aoPressionarTecla(e: KeyboardEvent) {
      if (e.key === 'Escape' && arrastoRef.current) cancelarArrasto()
    }

    // Toque: depois de "manter" o dedo num evento (ver gestosEvento), o
    // arrasto segue o dedo. Só com preventDefault é que a página deixa
    // de deslizar por baixo — por isso estes ouvintes não são "passive".
    const arrastoPorToque = () => {
      const a = arrastoRef.current
      return a?.tipo === 'mover' && a.toque ? a : null
    }
    function toqueMover(e: TouchEvent) {
      if (!arrastoPorToque()) return
      e.preventDefault()
      const t = e.touches[0]
      if (!t) return
      // Perto do topo/fundo da grelha, ela desliza sozinha para se poder
      // largar o evento numa hora que não estava à vista.
      const caixa = scrollRef.current
      if (caixa) {
        const r = caixa.getBoundingClientRect()
        if (t.clientY < r.top + 48) caixa.scrollTop -= 14
        else if (t.clientY > r.bottom - 48) caixa.scrollTop += 14
      }
      atualizar(t.clientX, t.clientY, e.target, false)
    }
    function toqueSoltar(e: TouchEvent) {
      if (!arrastoPorToque()) return
      e.preventDefault()
      const t = e.changedTouches[0]
      if (t) soltarEm(t.clientX, t.clientY)
      else cancelarArrasto()
    }
    function toqueCancelado() {
      if (arrastoPorToque()) cancelarArrasto()
    }

    window.addEventListener('mousemove', mover)
    window.addEventListener('mouseup', soltar)
    window.addEventListener('keydown', aoPressionarTecla)
    window.addEventListener('touchmove', toqueMover, { passive: false })
    window.addEventListener('touchend', toqueSoltar, { passive: false })
    window.addEventListener('touchcancel', toqueCancelado)
    return () => {
      window.removeEventListener('mousemove', mover)
      window.removeEventListener('mouseup', soltar)
      window.removeEventListener('keydown', aoPressionarTecla)
      window.removeEventListener('touchmove', toqueMover)
      window.removeEventListener('touchend', toqueSoltar)
      window.removeEventListener('touchcancel', toqueCancelado)
    }
  }, [localizar, onClickVazio, onRedimensionar, onMover, onRedimensionarAula, onMoverAula, duracaoClique, mostraCruz])

  function aoMoverRatoEmRepouso(e: React.MouseEvent) {
    if (arrastoRef.current || foiToque(e.timeStamp)) return
    const loc = localizar(e.clientX, e.clientY)
    if (loc) setCursor({ x: e.clientX, y: e.clientY, minuto: loc.minuto, cruz: mostraCruz(e.target, false) })
  }

  // Deslizar a grelha (roda do rato ou gesto) nunca dispara "mousemove"
  // — sem isto, a hora ficava presa no sítio onde o rato estava antes
  // de rolar, já sem corresponder a nenhuma linha visível. Recalcula-se
  // para o mesmo ponto do ecrã (o rato não se moveu, só o conteúdo por
  // baixo), ou esconde-se se esse ponto deixou de estar em cima da
  // grelha.
  function aoRolarGrelha() {
    if (arrastoRef.current) return
    setCursor((atual) => {
      if (!atual) return atual
      const loc = localizar(atual.x, atual.y)
      return loc ? { ...atual, minuto: loc.minuto } : null
    })
  }

  function iniciarCriacao(dia: string) {
    return (e: React.MouseEvent) => {
      if (e.button !== 0) return
      setSelecionadoId(null)
      const loc = localizar(e.clientX, e.clientY)
      const inicioMin = loc?.minuto ?? 0
      arrastoRef.current = { tipo: 'criar', dia, inicioMin }
      setPrevia({ dia, inicioMin, fimMin: inicioMin })
    }
  }

  function iniciarRedimensionamento(evento: BlocoArrastavel, pega: 'topo' | 'fundo') {
    return (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      arrastoRef.current = { tipo: 'redimensionar', evento, pega }
      setPrevia({
        dia: evento.data,
        inicioMin: minutosDoDia(evento.hora_inicio),
        fimMin: minutosDoDia(evento.hora_inicio) + evento.duracao_min,
      })
    }
  }

  function iniciarMovimento(evento: BlocoArrastavel) {
    return (e: React.MouseEvent) => {
      if (e.button !== 0) return
      e.stopPropagation()
      setSelecionadoId(evento.id)
      const inicioOriginal = minutosDoDia(evento.hora_inicio)
      const loc = localizar(e.clientX, e.clientY)
      // Quantos minutos do início do evento é que o rato agarrou — para
      // o bloco se deslocar mantendo esse ponto fixo sob o rato, em vez
      // de "saltar" com o início do evento sempre colado ao cursor.
      const offsetMin = loc ? loc.minuto - inicioOriginal : 0
      arrastoRef.current = { tipo: 'mover', evento, offsetMin }
      setArrastandoId(evento.id)
      setPrevia({
        dia: evento.data,
        inicioMin: minutosDoDia(evento.hora_inicio),
        fimMin: minutosDoDia(evento.hora_inicio) + evento.duracao_min,
      })
    }
  }

  // A ordem para editar passa a ser dada com o botão direito — o
  // esquerdo fica livre só para arrastar/mover, sem abrir nada ao
  // simplesmente clicar.
  function aoAbrirContexto(evento: EventoComNomes) {
    return (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      // Com o dedo, "manter" serve para arrastar; editar é só tocar.
      if (e.type === 'contextmenu' && foiToque(e.timeStamp)) return
      onAbrirEvento(evento)
    }
  }

  // ── Toque (tablet/telemóvel) ────────────────────────────────────────
  // Tocar num evento abre-o para editar; manter o dedo (um instante) e
  // arrastar move-o; tocar num espaço vazio cria um evento de 40 min.
  // Deslizar o dedo continua a deslizar a grelha, como sempre.
  function limparToque() {
    if (toqueRef.current?.temporizador) clearTimeout(toqueRef.current.temporizador)
    toqueRef.current = null
  }

  function comecarToque(e: React.TouchEvent, aoManter?: (x: number, y: number) => void) {
    ultimoToqueRef.current = e.timeStamp
    if (e.touches.length !== 1) {
      limparToque()
      return
    }
    const { clientX: x, clientY: y } = e.touches[0]
    if (toqueRef.current?.temporizador) clearTimeout(toqueRef.current.temporizador)
    toqueRef.current = { x, y, mexeu: false, temporizador: aoManter ? setTimeout(() => aoManter(x, y), TOQUE_LONGO_MS) : null }
  }

  function seguirToque(e: React.TouchEvent) {
    const t = toqueRef.current
    const dedo = e.touches[0]
    if (!t || !dedo || t.mexeu) return
    if (Math.abs(dedo.clientX - t.x) > TOQUE_FOLGA_PX || Math.abs(dedo.clientY - t.y) > TOQUE_FOLGA_PX) {
      // Mexeu antes do tempo de "manter": é um deslizar da página.
      t.mexeu = true
      if (t.temporizador) clearTimeout(t.temporizador)
      t.temporizador = null
    }
  }

  // Botão direito numa aula de grupo: abre-a (com o dedo, é só tocar).
  function aoAbrirContextoAula(aula: AulaNaAgenda) {
    return (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (e.type === 'contextmenu' && foiToque(e.timeStamp)) return
      onAbrirAula?.(aula)
    }
  }

  function gestosEvento(evento: BlocoArrastavel, podeMover: boolean, aoTocar: () => void): GestosToque {
    return {
      // (Sem stopPropagation: os ouvintes da janela que seguem o arrasto
      // precisam de receber estes eventos. A coluna ignora toques que
      // começam dentro de um evento — ver gestosColuna.)
      onTouchStart: (e) => {
        comecarToque(
          e,
          podeMover
            ? (x, y) => {
                const inicioOriginal = minutosDoDia(evento.hora_inicio)
                const loc = localizar(x, y)
                arrastoRef.current = { tipo: 'mover', evento, offsetMin: loc ? loc.minuto - inicioOriginal : 0, toque: true }
                setSelecionadoId(evento.id)
                setArrastandoId(evento.id)
                setPrevia({ dia: evento.data, inicioMin: inicioOriginal, fimMin: inicioOriginal + evento.duracao_min })
                if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(12)
              }
            : undefined
        )
      },
      onTouchMove: seguirToque,
      onTouchEnd: (e) => {
        ultimoToqueRef.current = e.timeStamp
        const t = toqueRef.current
        const emArrasto = arrastoRef.current?.tipo === 'mover' && arrastoRef.current.toque
        limparToque()
        // A arrastar: quem larga é o ouvinte da janela (toqueSoltar).
        if (emArrasto || !t || t.mexeu) return
        // Toque simples: abre o evento. preventDefault evita o clique
        // simulado que viria a seguir.
        e.preventDefault()
        aoTocar()
      },
      onTouchCancel: limparToque,
    }
  }

  function gestosColuna(dia: string): GestosToque {
    const noVazio = (alvo: EventTarget | null) => !(alvo instanceof Element && alvo.closest('button, a, [data-fechado], [data-aula]'))
    return {
      onTouchStart: (e) => {
        if (noVazio(e.target)) comecarToque(e)
        else ultimoToqueRef.current = e.timeStamp
      },
      onTouchMove: seguirToque,
      onTouchEnd: (e) => {
        ultimoToqueRef.current = e.timeStamp
        const t = toqueRef.current
        limparToque()
        if (!t || t.mexeu || !noVazio(e.target)) return
        const loc = localizar(t.x, t.y)
        if (!loc) return
        e.preventDefault()
        setSelecionadoId(null)
        onClickVazio(dia, minutosParaHora(loc.minuto), duracaoClique)
      },
      onTouchCancel: limparToque,
    }
  }

  // O sítio na barra de cima da Agenda onde ficam a ajuda e o zoom.
  const [alvoFerramentas, setAlvoFerramentas] = useState<HTMLElement | null>(null)
  const [ajudaAberta, setAjudaAberta] = useState(false)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAlvoFerramentas(document.getElementById('agenda-ferramentas'))
  }, [])
  const ferramentas = (
    <>
        {/* Instruções de uso: dica ao passar o rato; com o dedo (onde as
          dicas não aparecem) tocar abre a mesma explicação numa folha. */}
      <button
        type="button"
        onClick={() => setAjudaAberta(true)}
        aria-label={mapaDeAulas ? 'Como usar o mapa de aulas' : 'Como usar a Agenda'}
        title={
          somenteLeitura
            ? mapaDeAulas ? 'A tua conta só pode ver as aulas.' : 'A tua conta só pode ver a Agenda.'
            : mapaDeAulas
              ? 'A hora acompanha sempre o rato (de 10 em 10 min); clica e arrasta num espaço vazio para criar uma aula com essa duração (um clique simples usa a duração habitual do serviço); arrasta o meio de uma aula para a mover; clica uma vez numa aula para depois a poder encurtar/alongar pelo topo ou fundo; botão direito ou duplo clique para a abrir; Esc cancela um arrasto a meio. No tablet: toca para abrir, mantém o dedo e arrasta para mover.'
              : 'A hora acompanha sempre o rato (de 10 em 10 min); clica e arrasta num espaço vazio para criar com essa duração (um clique simples usa 40 min); arrasta o meio de um evento para o mover; clica uma vez num evento para depois poder encurtar/alongar pelo topo ou fundo; botão direito num evento para o editar; Esc cancela um arrasto a meio. As aulas de grupo mexem-se da mesma maneira. No tablet: toca para abrir, mantém o dedo e arrasta para mover.'
        }
        className="barra-item barra-icone cursor-help"
      >
        <HelpCircle className="h-4 w-4" />
      </button>
      <FolhaInferior aberta={ajudaAberta} aoFechar={() => setAjudaAberta(false)} titulo={mapaDeAulas ? 'Como usar o mapa de aulas' : 'Como usar a Agenda'}>
        <div className="space-y-4 px-2 pb-2 text-[15px] leading-snug">
          {somenteLeitura ? (
            <p className="text-muted">{mapaDeAulas ? 'A tua conta só pode ver as aulas.' : 'A tua conta só pode ver a Agenda.'}</p>
          ) : mapaDeAulas ? (
            <>
              <div>
                <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">No tablet ou telemóvel</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-5">
                  <li><strong>Tocar numa aula</strong> abre-a: inscritos, presenças, alterar e apagar.</li>
                  <li><strong>Manter o dedo e arrastar</strong> muda-a de hora ou de dia.</li>
                  <li><strong>Tocar num espaço vazio</strong> cria uma aula a essa hora.</li>
                  <li>Deslizar o dedo percorre a grelha, como sempre.</li>
                </ul>
              </div>
              <div>
                <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">No computador</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-5">
                  <li><strong>Botão direito</strong> ou <strong>duplo clique</strong> numa aula para a abrir.</li>
                  <li><strong>Arrastar</strong> o meio de uma aula para a mover; clicar uma vez e puxar o topo ou o fundo para a encurtar ou alongar.</li>
                  <li><strong>Clicar e arrastar</strong> num espaço vazio cria uma aula com essa duração.</li>
                  <li><strong>Esc</strong> cancela um arrasto a meio.</li>
                </ul>
              </div>
              <p className="text-muted">
                Numa aula que se repete todas as semanas, a mudança pergunta sempre se é só para essa aula, para essa e as seguintes, ou para
                todas.
              </p>
            </>
          ) : (
            <>
              <div>
                <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">No tablet ou telemóvel</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-5">
                  <li><strong>Tocar num evento</strong> abre-o para editar ou desmarcar.</li>
                  <li><strong>Manter o dedo e arrastar</strong> muda-o de hora ou de dia.</li>
                  <li><strong>Tocar num espaço vazio</strong> cria um evento de 40 minutos a essa hora.</li>
                  <li>Deslizar o dedo percorre a grelha, como sempre.</li>
                </ul>
              </div>
              <div>
                <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">No computador</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-5">
                  <li><strong>Botão direito</strong> num evento para o editar.</li>
                  <li><strong>Arrastar</strong> o meio de um evento para o mover; clicar uma vez e puxar o topo ou o fundo para o encurtar ou alongar.</li>
                  <li><strong>Clicar e arrastar</strong> num espaço vazio cria com essa duração (um clique simples usa 40 minutos).</li>
                  <li><strong>Esc</strong> cancela um arrasto a meio.</li>
                </ul>
              </div>
              <p className="text-muted">As aulas de grupo (a azul e a rosa) mexem-se da mesma maneira.</p>
            </>
          )}
        </div>
      </FolhaInferior>
      {/* Zoom da grelha: − 100% + */}
      <div className="flex shrink-0 items-center">
        <button type="button" onClick={() => onZoomIndiceChange(Math.max(0, zoomIndice - 1))} disabled={zoomIndice === 0} title="Diminuir zoom" aria-label="Diminuir zoom" className="barra-item barra-icone">
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="w-9 text-center text-[11px] font-semibold text-muted tabular-nums max-sm:hidden pointer-coarse:w-11 pointer-coarse:text-xs">
          {Math.round((pxPorMinuto / NIVEIS_ZOOM[ZOOM_OMISSAO]) * 100)}%
        </span>
        <button
          type="button"
          onClick={() => onZoomIndiceChange(Math.min(NIVEIS_ZOOM.length - 1, zoomIndice + 1))}
          disabled={zoomIndice === NIVEIS_ZOOM.length - 1}
          title="Aumentar zoom"
          aria-label="Aumentar zoom"
          className="barra-item barra-icone"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </>
  )

  return (
    <div
      className="mt-1 overflow-x-auto"
      onMouseLeave={() => {
        if (!arrastoRef.current) setCursor(null)
      }}
      onScroll={aoRolarGrelha}
    >
      {/* Ajuda e zoom: vão para a barra de cima da Agenda (ao lado da
          pesquisa e do "+ Evento"), para a grelha começar mais acima. Se
          essa barra não existir, ficam aqui por cima da grelha. */}
      {alvoFerramentas ? (
        createPortal(ferramentas, alvoFerramentas)
      ) : (
        <div className="mb-1 flex items-center justify-end gap-1.5">{ferramentas}</div>
      )}
      <div className={largura}>
        <div className="grid" style={{ gridTemplateColumns: `48px ${colunas}` }}>
          <div />
          {/* Cabeçalho de cada dia como no Calendário do iPhone/iPad: o
              dia da semana em pequeno e o número do dia em grande; hoje
              leva o número dentro de um círculo. O mês e o ano já estão
              no título da barra. */}
          {dias.map((d, i) => {
            const fechado = diasFechados[d]
            const eHoje = d === hojeIso
            return (
              <div
                key={d}
                title={fechado ? `Estúdio fechado — ${fechado}` : fmt(d)}
                className={`flex flex-col items-center rounded-t-lg px-1 pt-1 pb-1 ${
                  fechado ? 'bg-[#fef3c6] text-[#7b3306] dark:bg-[#461901] dark:text-[#fee685]' : 'text-foreground'
                }`}
              >
                <span className={`text-[10px] leading-none font-semibold tracking-[0.08em] uppercase ${fechado || eHoje ? '' : 'text-muted'}`}>
                  {dias.length > 1 ? DIAS_SEMANA[i] : DIAS_SEMANA[(new Date(`${d}T00:00:00`).getDay() + 6) % 7]}
                </span>
                <span
                  className={`mt-1 flex h-7 min-w-7 items-center justify-center rounded-full px-1 text-[17px] leading-none font-semibold tabular-nums ${
                    eHoje ? 'bg-brand text-black' : ''
                  }`}
                >
                  {Number(d.slice(8, 10))}
                </span>
                {fechado && <span className="mt-0.5 text-[9px] leading-none font-bold tracking-wide uppercase">Fechado</span>}
              </div>
            )
          })}
        </div>
        <div
          ref={scrollRef}
          onMouseMove={aoMoverRatoEmRepouso}
          onScroll={aoRolarGrelha}
          className={`${classeAltura} overflow-y-auto rounded-b-xl border border-border-subtle`}
        >
          <div className="grid" style={{ gridTemplateColumns: `48px ${colunas}`, height: alturaGrade }}>
            <div className="relative text-[10px] text-muted">
              {HORAS_GRADE.map((h) => (
                <div
                  key={h}
                  className="absolute right-1 -translate-y-1/2"
                  style={{ top: h * 60 * pxPorMinuto }}
                >
                  {String(h).padStart(2, '0')}:00
                </div>
              ))}
            </div>
            {dias.map((dia) => (
              <ColunaDia
                key={dia}
                dia={dia}
                estudioId={estudioId}
                eventos={porDia[dia] ?? []}
                registarRef={registarRef(dia)}
                onIniciarCriacao={iniciarCriacao(dia)}
                onIniciarRedimensionamento={iniciarRedimensionamento}
                onIniciarMovimento={iniciarMovimento}
                onAbrirContexto={aoAbrirContexto}
                onAbrirEvento={onAbrirEvento}
                onAbrirContextoAula={aulasEditaveis ? aoAbrirContextoAula : undefined}
                onAbrirAula={onAbrirAula}
                gestosEvento={gestosEvento}
                gestosColuna={somenteLeitura || diasFechados[dia] ? undefined : gestosColuna(dia)}
                arrastandoId={arrastandoId}
                selecionadoId={selecionadoId}
                previa={previa?.dia === dia ? previa : null}
                pxPorMinuto={pxPorMinuto}
                somenteLeitura={somenteLeitura}
                fechado={diasFechados[dia] ?? null}
                aulas={aulas.filter((a) => a.data === dia)}
              />
            ))}
          </div>
        </div>
      </div>

      {/* A hora segue o cursor em qualquer sítio da grelha — posição
          fixa ao ecrã, por isso não é afetada pelo scroll interno. */}
      {cursor?.cruz && (
        <>
          <span
            className="pointer-events-none fixed z-30 bg-black"
            style={{
              left: cursor.x - (CRUZ_TAMANHO - 1) / 2,
              top: cursor.y - CRUZ_ESPESSURA / 2,
              width: CRUZ_TAMANHO,
              height: CRUZ_ESPESSURA,
            }}
          />
          <span
            className="pointer-events-none fixed z-30 bg-black"
            style={{
              left: cursor.x - CRUZ_ESPESSURA / 2,
              top: cursor.y - (CRUZ_TAMANHO - 1) / 2,
              width: CRUZ_ESPESSURA,
              height: CRUZ_TAMANHO,
            }}
          />
        </>
      )}
      {cursor && (
        <div
          className="pointer-events-none fixed z-30 text-[11px] font-semibold whitespace-nowrap text-black"
          style={{ left: cursor.x + 14, top: cursor.y - 10 }}
        >
          {minutosParaHora(cursor.minuto)}
        </div>
      )}
    </div>
  )
}

function ColunaDia({
  dia,
  eventos,
  estudioId,
  registarRef,
  onIniciarCriacao,
  onIniciarRedimensionamento,
  onIniciarMovimento,
  onAbrirContexto,
  onAbrirEvento,
  onAbrirContextoAula,
  onAbrirAula,
  gestosEvento,
  gestosColuna,
  arrastandoId,
  selecionadoId,
  previa,
  pxPorMinuto,
  somenteLeitura,
  fechado,
  aulas,
}: {
  dia: string
  // Motivo, quando o estúdio está fechado neste dia: não se cria nada.
  fechado: string | null
  aulas: AulaNaAgenda[]
  eventos: EventoComNomes[]
  estudioId: number
  registarRef: (el: HTMLDivElement | null) => void
  onIniciarCriacao: (e: React.MouseEvent) => void
  onIniciarRedimensionamento: (evento: BlocoArrastavel, pega: 'topo' | 'fundo') => (e: React.MouseEvent) => void
  onIniciarMovimento: (evento: BlocoArrastavel) => (e: React.MouseEvent) => void
  onAbrirContexto: (evento: EventoComNomes) => (e: React.MouseEvent) => void
  onAbrirEvento: (evento: EventoComNomes) => void
  // Só quando as aulas são editáveis (senão a aula é um simples atalho).
  onAbrirContextoAula?: (aula: AulaNaAgenda) => (e: React.MouseEvent) => void
  onAbrirAula?: (aula: AulaNaAgenda) => void
  gestosEvento: (evento: BlocoArrastavel, podeMover: boolean, aoTocar: () => void) => GestosToque
  gestosColuna?: GestosToque
  arrastandoId: string | null
  selecionadoId: string | null
  previa: { inicioMin: number; fimMin: number } | null
  pxPorMinuto: number
  somenteLeitura: boolean
}) {
  // Também usada para a linha da hora atual (só na coluna de hoje) —
  // por isso atualiza-se ao minuto, não só devagar.
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    const intervalo = setInterval(() => setAgora(Date.now()), 60_000)
    return () => clearInterval(intervalo)
  }, [])
  const disposicao = disporEventosDoDia(eventos, aulas)
  const dataAgora = new Date(agora)
  const minutoAgora = dataAgora.getHours() * 60 + dataAgora.getMinutes()
  const diaLocal = `${dataAgora.getFullYear()}-${String(dataAgora.getMonth() + 1).padStart(2, '0')}-${String(dataAgora.getDate()).padStart(2, '0')}`
  // O dia de hoje no relógio do aparelho (a data UTC trocava de dia à
  // meia-noite de Londres, não à de Lisboa, no horário de verão).
  const ehHoje = dia === diaLocal
  // O plano de treino cobra-se até amanhã (ver controloInstrutores).
  const dataAmanha = new Date(dataAgora.getFullYear(), dataAgora.getMonth(), dataAgora.getDate() + 1)
  const amanhaLocal = `${dataAmanha.getFullYear()}-${String(dataAmanha.getMonth() + 1).padStart(2, '0')}-${String(dataAmanha.getDate()).padStart(2, '0')}`
  return (
    <div
      ref={registarRef}
      onMouseDown={somenteLeitura || fechado ? undefined : onIniciarCriacao}
      {...gestosColuna}
      data-fechado={fechado ? '' : undefined}
      className="relative border-l border-border-subtle bg-surface transition-colors select-none"
      // Sem cursor do sistema na grelha vazia: a cruz é desenhada pela
      // página (sempre preta).
      style={somenteLeitura || fechado ? undefined : { cursor: 'none' }}
    >
      {fechado && (
        <div
          className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(135deg,rgba(217,119,6,.10)_0_8px,transparent_8px_16px)]"
          aria-hidden
        >
          <div
            className="absolute inset-x-1 rounded bg-[#fef3c6]/90 px-1.5 py-1 text-center text-[11px] font-semibold text-[#7b3306] dark:bg-[#461901]/90 dark:text-[#fee685]"
            style={{ top: HORA_INICIAL_VISIVEL * 60 * pxPorMinuto + 12 }}
          >
            Fechado — {fechado}
          </div>
        </div>
      )}
      {HORAS_GRADE.map((h) => (
        <div
          key={h}
          className="absolute inset-x-0 border-t border-border-subtle/60"
          style={{ top: h * 60 * pxPorMinuto }}
        />
      ))}
      {previa && (
        <div
          className="pointer-events-none absolute inset-x-1 overflow-hidden rounded-[7px] border-2 border-dashed border-brand bg-brand/20 px-1 py-0.5"
          style={{
            top: previa.inicioMin * pxPorMinuto,
            height: Math.max((previa.fimMin - previa.inicioMin) * pxPorMinuto, 4),
          }}
        >
          <span className="block truncate text-[12px] font-bold text-brand">
            {minutosParaHora(previa.inicioMin)}–{minutosParaHora(previa.fimMin)}
          </span>
        </div>
      )}
      {disposicao.aulas.map((a) => {
        const util = `(100% - ${a.recuo * ABA_CANCELADO}px)`
        const cheia = a.inscritos >= a.lotacao
        const fimAula = horaFim(a.hora_inicio, a.duracao_min)
        const passada = dia < diaLocal || (dia === diaLocal && minutosDoDia(a.hora_inicio) + a.duracao_min <= minutoAgora)
        const resumo = `Aula de grupo · ${a.servicoNome} · ${a.hora_inicio.slice(0, 5)}–${fimAula} · ${
          a.cancelada ? 'cancelada' : `${a.inscritos}/${a.lotacao} inscritos`
        }${a.instrutorNome ? ` · ${a.instrutorNome}` : ''}`
        const cores =
          a.servicoChave === 'pilates'
            ? // Pilates (rosa-lilás) e Treino Acompanhado (azul claro), em
              // hexadecimal para manterem a cor (ver COR_BLOCO).
              'border-[#f0abfc] border-l-[#d946ef] bg-[#fdf4ff] text-[#4a044e] hover:bg-[#fae8ff]'
            : 'border-[#7dd3fc] border-l-[#0ea5e9] bg-[#f0f9ff] text-[#082f49] hover:bg-[#e0f2fe]'
        const estilo = {
          top: minutosDoDia(a.hora_inicio) * pxPorMinuto,
          height: Math.max(a.duracao_min * pxPorMinuto, ALTURA_MIN_BLOCO) - 2,
          left: `calc(${util} * ${a.coluna / a.colunas} + 1px)`,
          width: `calc(${util} * ${(a.largura + a.extra) / a.colunas} - 2px)`,
          zIndex: a.cancelada ? a.nivel : 10 + a.coluna,
        }
        const conteudo = (
          <span className="block h-full overflow-hidden px-1.5 py-0.5">
            <span className="flex items-center justify-between gap-1">
              <span className="truncate font-semibold">{a.servicoNome}</span>
              <span className={`shrink-0 rounded-full px-1 font-bold ${cheia ? 'bg-red-200 text-red-800' : 'bg-white/70 dark:bg-black/30'}`}>
                {a.cancelada ? '—' : `${a.inscritos}/${a.lotacao}`}
              </span>
            </span>
            <span className="block truncate">
              {a.hora_inicio.slice(0, 5)} – {fimAula}
              {a.instrutorNome ? ` · ${a.instrutorNome}` : ''}
            </span>
          </span>
        )
        // Sem edição (conta só de leitura, ou a grelha não a pediu): a
        // aula é um simples atalho para a página dela.
        if (!onAbrirContextoAula || !onAbrirAula) {
          return (
            <NextLink
              key={`aula-${a.id}`}
              href={a.href}
              data-aula=""
              onMouseDown={(e) => e.stopPropagation()}
              title={`${resumo} · clica para abrir a aula`}
              className={`absolute overflow-hidden rounded-[7px] border-l-[3px] text-left text-[11px] leading-tight transition-colors ${cores} ${
                a.cancelada ? 'opacity-50 line-through' : passada ? 'opacity-[.72] hover:opacity-100' : ''
              }`}
              style={{ ...estilo, cursor: 'pointer' }}
            >
              {conteudo}
            </NextLink>
          )
        }
        // Editável como um treino: arrastar o meio move-a, um clique
        // seleciona-a (para esticar pelo topo/fundo), botão direito,
        // duplo clique ou um toque abrem-na.
        const bloco = blocoDaAula(a)
        const emArrasto = arrastandoId === a.id
        const emSelecionado = selecionadoId === a.id
        return (
          <button
            key={`aula-${a.id}`}
            type="button"
            data-aula=""
            draggable={false}
            title={
              a.cancelada
                ? `${resumo} · clica para abrir`
                : emSelecionado
                  ? 'Arrasta para mover · puxa o topo/fundo para encurtar/alongar · botão direito ou duplo clique para abrir'
                  : `${resumo} · arrasta para mover · botão direito ou duplo clique para abrir`
            }
            onMouseDown={a.cancelada ? (e) => e.stopPropagation() : onIniciarMovimento(bloco)}
            onClick={a.cancelada ? onAbrirContextoAula(a) : undefined}
            onDoubleClick={a.cancelada ? undefined : onAbrirContextoAula(a)}
            onContextMenu={onAbrirContextoAula(a)}
            {...gestosEvento(bloco, !a.cancelada, () => onAbrirAula(a))}
            className={`group absolute rounded-[7px] border-l-[3px] text-left text-[11px] leading-tight transition-[opacity,background-color] select-none ${cores} ${
              a.cancelada
                ? 'cursor-pointer opacity-50 line-through'
                : emArrasto
                  ? 'cursor-grabbing opacity-30'
                  : `cursor-grab ${passada ? 'opacity-[.72] hover:opacity-100' : ''}`
            } ${emSelecionado ? 'ring-2 ring-brand ring-offset-1' : ''}`}
            style={{ ...estilo, WebkitTouchCallout: 'none' }}
          >
            {conteudo}
            <span
              onMouseDown={emSelecionado && !a.cancelada ? onIniciarRedimensionamento(bloco, 'topo') : undefined}
              className={`absolute inset-x-0 -top-1.5 flex h-3.5 items-start justify-center ${
                emSelecionado && !a.cancelada ? 'cursor-ns-resize' : 'pointer-events-none'
              }`}
            >
              {!a.cancelada && <span className="mt-1 h-0.5 w-5 rounded-full bg-current opacity-0 group-hover:opacity-70" />}
            </span>
            <span
              onMouseDown={emSelecionado && !a.cancelada ? onIniciarRedimensionamento(bloco, 'fundo') : undefined}
              className={`absolute inset-x-0 -bottom-1.5 flex h-3.5 items-end justify-center ${
                emSelecionado && !a.cancelada ? 'cursor-ns-resize' : 'pointer-events-none'
              }`}
            >
              {!a.cancelada && <span className="mb-1 h-0.5 w-5 rounded-full bg-current opacity-0 group-hover:opacity-70" />}
            </span>
          </button>
        )
      })}
      {disposicao.eventos.map(({ evento, grupo, coluna, colunas, largura, recuo, nivel, extra, coberto }) => {
        const inicioMin = minutosDoDia(evento.hora_inicio)
        const emArrasto = arrastandoId === evento.id
        const emSelecionado = selecionadoId === evento.id
        const numerosSocio = numerosSocioEvento(grupo)
        const pagamentos = pagamentosEmFaltaEvento(grupo)
        const avisos = alertasEvento(grupo)
        const nota = notaDoEvento(grupo)
        const faltas = faltasDeControlo(grupo, amanhaLocal)
        // Os sinais do controlo só aparecem onde ainda se pode agir — de
        // hoje em diante ("sem plano" cobra-se até amanhã, por isso fica
        // em hoje e amanhã). Nos dias que já passaram enchiam a grelha de
        // vermelho sem servirem para nada; o total continua na linha de
        // resumo por cima da grelha e no relatório dos instrutores.
        const sinalPlano = dia >= diaLocal ? faltas.plano : null
        const sinalInstrutor = dia >= diaLocal ? faltas.instrutor : null
        const cancelado = evento.estado === 'Cancelado'
        // Check-in no tablet de algum dos clientes deste bloco.
        const chegadas = grupo
          .filter((g) => g.checkin_em)
          .map(
            (g) =>
              `${g.cliente?.nome_preferido || g.cliente?.nome?.split(' ')[0] || 'Cliente'} chegou às ${new Date(g.checkin_em!).toLocaleTimeString('pt-PT', {
                timeZone: 'Europe/Lisbon',
                hour: '2-digit',
                minute: '2-digit',
              })}`
          )
        // Os eventos que já terminaram ficam ligeiramente desvanecidos
        // (bem menos do que os desmarcados); ao passar o rato voltam à
        // cor toda.
        const passado =
          !cancelado && (dia < diaLocal || (dia === diaLocal && inicioMin + evento.duracao_min <= minutoAgora))
        const altura = Math.max(evento.duracao_min * pxPorMinuto, ALTURA_MIN_BLOCO) - 2
        const fim = horaFim(evento.hora_inicio, evento.duracao_min)
        const rotulo = rotuloEvento(grupo, estudioId)
        // Porque foi desmarcado — lê-se ao passar o rato por cima.
        const motivo = cancelado ? ` · Motivo: ${evento.motivo_cancelamento?.trim() || 'não registado'}` : ''
        // Espaço útil à esquerda das abas dos desmarcados que ficam por
        // trás deste bloco.
        const util = `(100% - ${recuo * ABA_CANCELADO}px)`
        return (
          <button
            key={evento.id}
            type="button"
            draggable={false}
            title={
              somenteLeitura
                ? `${cancelado ? 'Desmarcado · ' : ''}${rotulo} · ${evento.hora_inicio.slice(0, 5)}–${fim}${motivo}`
                : cancelado
                  ? `Desmarcado · ${rotulo} · ${evento.hora_inicio.slice(0, 5)}–${fim}${motivo} · clica para ver`
                  : emSelecionado
                    ? 'Arrasta para mover · puxa o topo/fundo para encurtar/alongar · botão direito para editar'
                    : `${faltas.instrutor ? '⚠ Sem instrutor · ' : ''}${faltas.plano ? `⚠ ${faltas.plano} · ` : ''}${chegadas.length ? `✓ ${chegadas.join(', ')} (check-in) · ` : ''}${rotulo} · ${evento.hora_inicio.slice(0, 5)}–${fim}${numerosSocio ? ` · sócio ${numerosSocio}` : ''} · arrasta para mover · botão direito para editar`
            }
            // Conta só de leitura: o bloco é só para ver — sem clique,
            // sem botão direito, sem arrastar (o nome e as horas aparecem
            // ao passar o rato). Nas outras contas, um desmarcado abre
            // logo os dados com um clique (não se arrasta); o mousedown
            // não passa à coluna, para não criar um evento.
            tabIndex={somenteLeitura ? -1 : undefined}
            aria-disabled={somenteLeitura || undefined}
            onMouseDown={
              somenteLeitura ? undefined : cancelado ? (e) => e.stopPropagation() : onIniciarMovimento(evento)
            }
            onClick={somenteLeitura ? undefined : cancelado ? onAbrirContexto(evento) : undefined}
            onContextMenu={somenteLeitura ? undefined : onAbrirContexto(evento)}
            {...(somenteLeitura ? {} : gestosEvento(evento, !cancelado, () => onAbrirEvento(evento)))}
            className={`group absolute rounded-[7px] text-left transition-[opacity,background-color,color] select-none ${
              somenteLeitura
                ? '!cursor-default'
                : cancelado
                  ? 'cursor-pointer'
                  : emArrasto
                    ? 'cursor-grabbing opacity-30'
                    : 'cursor-grab'
            } ${
              // Já terminou: fica "tingido", como os eventos passados no
              // Calendário do iPhone — fundo claro da mesma cor, uma barra
              // da cor à esquerda e letra escura (lê-se bem, ao contrário
              // de letra branca sobre uma cor desmaiada). Não é
              // transparente, para não se verem as linhas da grelha nem
              // os blocos vizinhos através dele. Ao passar o rato volta à
              // cor cheia.
              cancelado
                ? ''
                : passado
                  ? `bg-[color-mix(in_srgb,var(--cor-bloco)_24%,white)] text-[color-mix(in_srgb,var(--cor-bloco)_50%,black)] shadow-[inset_3px_0_0_var(--cor-bloco)] ${
                      somenteLeitura ? '' : 'hover:bg-(--cor-bloco) hover:text-(--cor-letra)'
                    }`
                  : 'bg-(--cor-bloco) text-(--cor-letra)'
            } ${emSelecionado ? 'ring-2 ring-brand ring-offset-1' : ''} ${
              cancelado ? 'hover:!z-30 hover:!text-zinc-700 hover:shadow-lg' : ''
            }`}
            style={{
              // iPad: manter o dedo não abre o menu/lupa do sistema.
              WebkitTouchCallout: 'none',
              // Pequeno espaço (calc) entre blocos vizinhos — horizontal
              // (colunas lado a lado) e vertical (altura 2px mais curta
              // do que o espaço disponível) — para nunca ficarem
              // encostados uns aos outros, ao estilo Google Calendar.
              top: inicioMin * pxPorMinuto,
              height: altura,
              left: `calc(${util} * ${coluna / colunas} + 1px)`,
              width: `calc(${util} * ${(largura + extra) / colunas} - 2px)`,
              // Desmarcados por trás de tudo (entre si pela ordem das
              // abas); ativos por cima; ao passar o rato na aba, o
              // desmarcado vem para a frente (hover:z-30 acima).
              // Entre ativos, a coluna da direita fica por cima (escadinha).
              zIndex: cancelado ? nivel : 5 + coluna,
              ...(cancelado
                ? { background: COR_BLOCO_CANCELADO }
                : ({
                    '--cor-bloco': COR_BLOCO[evento.tipo] ?? COR_BLOCO.Treino,
                    '--cor-letra': COR_LETRA_BLOCO[evento.tipo] ?? '#FFFFFF',
                  } as React.CSSProperties)),
              ...(cancelado ? { color: COR_TEXTO_CANCELADO } : {}),
              // Só o desmarcado tem contorno (quase invisível) e a margem
              // direita num rosa suave — é a aba que fica à vista por
              // trás dos outros. Os ativos não têm contorno nenhum.
              ...(cancelado
                ? { border: `1px solid ${COR_CONTORNO_CANCELADO}`, borderRight: `3px solid ${COR_ABA_CANCELADO}` }
                : {}),
              // Cliente já fez check-in no tablet: barra verde à esquerda.
              ...(!cancelado && chegadas.length ? { boxShadow: 'inset 4px 0 0 #16a34a' } : {}),
            }}
          >
            {/* Conteúdo num wrapper à parte, só este com overflow-hidden
                (para o texto truncar) — o botão em si fica sem isso, para
                as pegas de redimensionar poderem crescer um pouco para
                fora da borda sem ficarem cortadas. Reserva-se espaço à
                direita (pr-6) para o nº de sócio (canto inferior
                direito) nunca ficar por cima do texto truncado. */}
            {/* Texto adaptado à altura do bloco, como no Google Calendar:
                com espaço, nome numa linha e horário por baixo; num
                bloco baixo, tudo numa só linha ("Nome, 08:40"). Assim o
                texto nunca fica cortado a meio, seja qual for o zoom. */}
            <span
              className={`block h-full overflow-hidden rounded-[7px] px-[7px] ${
                cancelado ? `line-through ${coberto ? 'opacity-0 group-hover:opacity-100' : ''}` : ''
              } ${altura >= 34 ? 'py-[3px]' : altura >= 22 ? 'py-px' : ''}`}
            >
              {altura >= 34 ? (
                <>
                  <span className="block truncate text-[12px] leading-[15px] font-semibold tracking-[-0.005em]">{rotulo}</span>
                  {/* Bloco estreito (vários ao mesmo tempo): só a hora de
                      início, em vez de um intervalo cortado a meio. */}
                  {/* A linha da hora fica só na parte do bloco que nunca é
                      tapada pelo vizinho (a "escadinha" passa por baixo
                      dele); é essa largura que decide o formato. */}
                  <span className="@container block" style={{ width: `${(100 * largura) / (largura + extra)}%` }}>
                    <span className="block truncate text-[11px] leading-[13px] font-normal opacity-80">
                      {evento.hora_inicio.slice(0, 5)}
                      <span className="hidden @[80px]:inline"> – {fim}</span>
                    </span>
                  </span>
                </>
              ) : (
                <span
                  className={`block truncate font-semibold ${
                    altura >= 22 ? 'text-[12px] leading-[18px]' : 'text-[10px] leading-[14px]'
                  }`}
                >
                  {rotulo}
                  <span className="font-normal opacity-80">, {evento.hora_inicio.slice(0, 5)}</span>
                </span>
              )}
            </span>
            {/* Sinais no canto superior direito, numa só fila (da direita
                para a esquerda): pagamentos em falta (euro), alerta da ficha
                (triângulo), nota, e os dois do
                controlo dos instrutores — treino sem instrutor e sem plano de
                treino, ambos a vermelho (são alertas; distinguem-se pelo
                ícone, ou pela bolinha cheia/vazia). Num bloco estreito
                (vários treinos à mesma hora) os do controlo passam a
                bolinhas, para não taparem o nome. */}
            {(pagamentos || avisos || nota || sinalInstrutor || sinalPlano) && (
              <span className="@container pointer-events-none absolute inset-0">
                <span className="pointer-events-auto absolute top-[3px] right-[3px] flex flex-row-reverse items-center gap-[3px]">
                  {pagamentos && (
                    <span title={pagamentos} aria-label={pagamentos} data-sinal="pagamento" className="rounded-full bg-white p-[2px]">
                      <Euro className="h-3 w-3 text-red-600" strokeWidth={2.75} />
                    </span>
                  )}
                  {avisos && (
                    <span title={avisos} aria-label={avisos} className="rounded-full bg-white p-[2px]">
                      <TriangleAlert className="h-3 w-3 text-red-600" strokeWidth={2.5} />
                    </span>
                  )}
                  {nota && (
                    <span title={`Nota: ${nota}`} aria-label={`Nota: ${nota}`} className="rounded-full bg-white p-[2px]">
                      <StickyNote className="h-3 w-3 text-[#2563eb]" strokeWidth={2.5} />
                    </span>
                  )}
                  {sinalPlano && (
                    <span title={sinalPlano} aria-label={sinalPlano} data-sinal="plano">
                      <span className="block h-[9px] w-[9px] rounded-full border-2 border-red-600 bg-white @[96px]:hidden" />
                      <span className="hidden rounded-full bg-white p-[2px] @[96px]:block">
                        <ClipboardX className="h-3 w-3 text-red-600" strokeWidth={2.5} />
                      </span>
                    </span>
                  )}
                  {sinalInstrutor && (
                    <span title={sinalInstrutor} aria-label={sinalInstrutor} data-sinal="instrutor">
                      <span className="block h-[9px] w-[9px] rounded-full bg-red-600 ring-1 ring-white @[96px]:hidden" />
                      <span className="hidden rounded-full bg-white p-[2px] @[96px]:block">
                        <UserX className="h-3 w-3 text-red-600" strokeWidth={2.5} />
                      </span>
                    </span>
                  )}
                </span>
              </span>
            )}
            {/* Pegas de redimensionar, ao estilo Google Calendar — zona de
                clique bem maior do que a risca visível (que só aparece ao
                passar o rato), para não ser preciso acertar em poucos
                pixéis exatos. Só ficam clicáveis depois de o evento estar
                selecionado (um clique antes): como esta zona ultrapassa a
                própria caixa do evento, sem isto intercetava sempre o
                clique de quem estava só a tentar criar um evento novo logo
                a seguir a este (ex.: às 7h40, encostado a um das 7h-7h40) —
                com "pointer-events-none" enquanto não selecionado, esse
                clique passa à coluna por baixo e cria o evento novo em vez
                de redimensionar este. */}
            <span
              onMouseDown={
                emSelecionado && !somenteLeitura ? onIniciarRedimensionamento(evento, 'topo') : undefined
              }
              className={`absolute inset-x-0 -top-1.5 flex h-3.5 items-start justify-center ${
                emSelecionado && !somenteLeitura ? 'cursor-ns-resize' : 'pointer-events-none'
              }`}
            >
              {!cancelado && <span className="mt-1 h-0.5 w-5 rounded-full bg-current opacity-0 group-hover:opacity-70" />}
            </span>
            <span
              onMouseDown={
                emSelecionado && !somenteLeitura ? onIniciarRedimensionamento(evento, 'fundo') : undefined
              }
              className={`absolute inset-x-0 -bottom-1.5 flex h-3.5 items-end justify-center ${
                emSelecionado && !somenteLeitura ? 'cursor-ns-resize' : 'pointer-events-none'
              }`}
            >
              {!cancelado && <span className="mb-1 h-0.5 w-5 rounded-full bg-current opacity-0 group-hover:opacity-70" />}
            </span>
          </button>
        )
      })}
      {/* Linha da hora atual, ao estilo Google Calendar — só na coluna
          de hoje, por cima dos eventos, a acompanhar "agora" (atualiza
          ao minuto). */}
      {ehHoje && (
        <div
          className="pointer-events-none absolute inset-x-0 z-10 flex -translate-y-1/2 items-center"
          style={{ top: minutoAgora * pxPorMinuto }}
        >
          <span className="-ml-1 h-2 w-2 shrink-0 rounded-full bg-red-600" />
          <span className="h-px flex-1 bg-red-600" />
        </div>
      )}
    </div>
  )
}
