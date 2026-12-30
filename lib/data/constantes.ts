import {
  UsersRound,
  Dumbbell,
  CalendarCheck2,
  CalendarDays,
  Gauge,
  Megaphone,
  CreditCard,
  KeyRound,
  AlarmClock,
  BellRing,
  Target,
  type LucideIcon,
  Timer,
  Palmtree,
  ListTodo,
  Users,
  Salad, MessageSquare, Package
} from 'lucide-react'
import { IconeGrupo, IconePilates } from '@/components/icones'
import { CANAIS_LEAD, CANAL_WALK_IN } from './relatorioComercial'

// Paleta única da app: cada família de cor tem sempre o mesmo par
// fundo/texto, esteja onde estiver (alertas, estados, leads, secções,
// instrutores). Antes havia duas variantes de âmbar/laranja ligeiramente
// diferentes a competir lado a lado — unificado para a app parecer um
// sistema só, não vários painéis pintados à parte.
//
// Cores próprias por família (decisão do Rafael, 28 dez 2026: acabou a
// "paleta reduzida"). Os valores são variáveis do tema (app/globals.css):
// trocam sozinhos entre o claro (Areia do Deserto) e o escuro (Gala
// Nogueira), com a letra a ≥ 4,5:1 sobre o fundo. Servem em "style"
// (background, color, stroke); não são hexadecimais, por isso não se
// lhes junta transparência à mão (usar color-mix).
//   verde = salva (bom) · teal = verde-água (bom, mais calmo) · ambar = mel
//   (atenção) · laranja = terracota · vermelho = rubi (erro) · azul =
//   petróleo (informação) · roxo = nogueira · areia = bege · neutro = pedra.
export const PALETA = {
  teal: { bg: 'var(--pal-teal-fundo)', tx: 'var(--pal-teal)' },
  roxo: { bg: 'var(--nogueira-fundo)', tx: 'var(--nogueira)' },
  azul: { bg: 'var(--info-fundo)', tx: 'var(--info)' },
  laranja: { bg: 'var(--pal-laranja-fundo)', tx: 'var(--pal-laranja)' },
  ambar: { bg: 'var(--atencao-fundo)', tx: 'var(--atencao)' },
  verde: { bg: 'var(--sucesso-fundo)', tx: 'var(--sucesso)' },
  vermelho: { bg: 'var(--erro-fundo)', tx: 'var(--erro)' },
  areia: { bg: 'var(--areia)', tx: 'var(--nogueira)' },
  neutro: { bg: 'var(--pal-neutro-fundo)', tx: 'var(--muted)' },
} as const

// A única exceção: nos Horários a cor identifica a pessoa (quem está em
// cada turno), por isso os instrutores mantêm as cores de sempre.
const CORES_PESSOAS = {
  teal: { bg: '#DFF5F3', tx: '#0D7D7C' },
  roxo: { bg: '#EBE6F8', tx: '#5B3FA0' },
  azul: { bg: '#E2EEFC', tx: '#1D5FA8' },
  laranja: { bg: '#FCE8DA', tx: '#B6560F' },
  ambar: { bg: '#FDF0DC', tx: '#A5690A' },
  verde: { bg: '#E1F5EA', tx: '#157347' },
  vermelho: { bg: '#FBE4E3', tx: '#B3261E' },
  neutro: { bg: '#EEF1F5', tx: '#5B6472' },
} as const

// Cores por estúdio, só para a interface (a lista de estúdios em si vem
// da base de dados, tabela "estudios"). Um estúdio novo que não esteja
// aqui usa a cor por omissão.
// Fátima é o ouro da marca; Leiria passa a nogueira (28 dez 2026; antes
// era cinzento, que não se distinguia do texto secundário). São as séries
// 1 e 3 dos gráficos, em variáveis do tema: o ponto do estúdio fica a
// ≥ 3:1 sobre o cartão, no claro e no escuro.
const CORES_ESTUDIO: Record<string, { cor: string; bg: string }> = {
  fatima: { cor: 'var(--serie-1)', bg: 'var(--atencao-fundo)' },
  leiria: { cor: 'var(--serie-3)', bg: 'var(--nogueira-fundo)' },
}
const COR_ESTUDIO_OMISSAO = { cor: 'var(--neutro-grafico)', bg: 'var(--pal-neutro-fundo)' }

export function corEstudio(slug: string) {
  return CORES_ESTUDIO[slug] ?? COR_ESTUDIO_OMISSAO
}

// Cor de cada estúdio só para traços de gráfico: a paleta "RC Luxo" da
// auditoria (ver lib/data/coresGrafico.ts), em variáveis do tema, para
// cada um ter o tom certo no claro e no escuro. Fátima = ouro (série 1),
// Leiria = nogueira (série 3): ΔE 15 no claro e no escuro, também para
// daltónicos, e ≥ 3:1 sobre o cartão.
export const CORES_GRAFICO_ESTUDIO: Record<string, string> = {
  fatima: 'var(--serie-1)',
  leiria: 'var(--serie-3)',
}
const COR_GRAFICO_OMISSAO = 'var(--neutro-grafico)'

export function corGraficoEstudio(slug: string) {
  return CORES_GRAFICO_ESTUDIO[slug] ?? COR_GRAFICO_OMISSAO
}

// Telemóvel físico de cada estúdio — uma página web não consegue fazer
// esse telemóvel tocar sozinho a partir de outro aparelho (isso só com
// um serviço de chamadas pago, tipo Twilio, a fazer de ponte); por
// pedido do dono, mostra-se só o número certo para ligar à mão a
// partir desse telemóvel.
export const TELEFONE_ESTUDIO: Record<string, string> = {
  fatima: '+351 913 188 090',
  leiria: '+351 913 188 080',
}

export const ALERTAS = {
  Nenhum: { ...PALETA.verde, dot: 'var(--fraco)', label: 'Sem alertas' },
  Lesão: { ...PALETA.vermelho, dot: PALETA.vermelho.tx, label: 'Lesão' },
  Doença: { ...PALETA.vermelho, dot: PALETA.vermelho.tx, label: 'Doença' },
  'Prova/Evento': { ...PALETA.roxo, dot: PALETA.roxo.tx, label: 'Prova a chegar' },
  Limitação: { ...PALETA.vermelho, dot: PALETA.vermelho.tx, label: 'Limitação' },
} as const

export type AlertaTipo = keyof typeof ALERTAS

// Tipos de nota que o PT deixa no fim de um treino, e a cor com que cada
// uma aparece: a gravidade lê-se pela cor. Lesão e doença a vermelho,
// excelente a verde; normal, ajuste e prova/evento ficam na cor do ecrã
// (sem destaque).
export const TIPOS_NOTA = ['Normal', 'Ajuste', 'Excelente', 'Lesão', 'Doença', 'Prova/Evento'] as const
export type TipoNota = (typeof TIPOS_NOTA)[number]

const ESTILO_NOTA_NEUTRA = { caixa: 'bg-foreground/[.05] text-foreground', botao: 'border-border-strong bg-foreground/[.07] text-foreground' }
const ESTILOS_NOTA: Partial<Record<TipoNota, { caixa: string; botao: string }>> = {
  Excelente: { caixa: 'bg-sucesso-fundo text-sucesso', botao: 'border-sucesso-cheio bg-sucesso-fundo text-sucesso' },
  Lesão: { caixa: 'bg-erro-fundo text-erro', botao: 'border-erro-cheio bg-erro-fundo text-erro' },
  Doença: { caixa: 'bg-erro-fundo text-erro', botao: 'border-erro-cheio bg-erro-fundo text-erro' },
}

// "caixa": fundo e texto de onde a nota aparece; "botao": o botão do
// tipo escolhido no formulário do treino.
export function estiloDaNota(tipo: string | null | undefined) {
  return ESTILOS_NOTA[tipo as TipoNota] ?? ESTILO_NOTA_NEUTRA
}

// Uma nota sem tipo guardado (treinos antigos) conta como Normal.
export function tipoDaNota(tipo: string | null | undefined): TipoNota {
  return (TIPOS_NOTA as readonly string[]).includes(tipo ?? '') ? (tipo as TipoNota) : 'Normal'
}

export const CORREU = {
  'Muito bem': PALETA.verde,
  Bem: PALETA.teal,
  Razoável: PALETA.ambar,
  Difícil: PALETA.laranja,
  Interrompido: PALETA.vermelho,
} as const

// Nas presenças (pedido do Rafael, 18 de dezembro de 2026), presente é
// verde e qualquer falta, avisada ou não, é vermelha, para se perceber
// logo pelas cores.
export const PRESENCAS = {
  Presente: PALETA.verde,
  Faltou: PALETA.vermelho,
  'Faltou (avisou)': PALETA.vermelho,
  Remarcado: PALETA.neutro,
} as const

// Ativo só vale com o pagamento em dia — qualquer atraso passa logo a
// Pendente (atribuído pelo cron diário, ver app/api/cron/estado-clientes),
// e aos 60 dias sem pagar passa a Inativo. Suspenso é só para casos
// específicos (saúde ou outras) e é sempre manual — nunca atribuído
// nem retirado automaticamente. Nenhum destes estados afeta
// agendamentos ou o envio de mensagens.
export const ESTADOS_CLIENTE = {
  Ativo: { ...PALETA.verde, label: 'Ativo' },
  Pendente: { ...PALETA.vermelho, label: 'Pendente' },
  Suspenso: { ...PALETA.areia, label: 'Suspenso' },
  Inativo: { ...PALETA.neutro, label: 'Inativo' },
} as const

// Ordem = ordem do funil (ver docs/ESPECIFICACAO_CRM_ANALITICA.md §3) —
// várias páginas usam Object.keys(ESTADOS_LEAD) para a ordem do Kanban
// e dos filtros, por isso a ordem aqui importa tanto quanto a cor.
export const ESTADOS_LEAD = {
  Nova: PALETA.azul,
  Contactada: PALETA.areia,
  Qualificada: PALETA.ambar,
  'Experimental agendada': PALETA.roxo,
  'Experimental realizada': PALETA.teal,
  'Falhou a experimental': PALETA.vermelho,
  'Proposta / Em decisão': PALETA.laranja,
  Ganha: PALETA.verde,
  Perdida: PALETA.neutro,
} as const

export const TIPOS_CONTACTO = ['Telefone', 'WhatsApp', 'Email', 'Presencial', 'Mensagem redes'] as const

// Origens que se podem escolher numa lead: os canais do relatório
// comercial (lib/data/relatorioComercial.ts), "Walk-in" (que pede o tipo
// de walk-in) e "Outra", que deixa escrever à mão. As entradas
// automáticas continuam a escrever "Meta Ads" e "Website"; canalDaOrigem
// junta-as ao canal certo ("Formulário Meta", "Landing page").
export const ORIGENS_LEAD = [...CANAIS_LEAD, CANAL_WALK_IN, 'Outra'] as const

// Objetivo que uma lead indica — só um, tanto ao agendar uma sessão
// experimental (CamposSessaoExperimental.tsx) como na ficha da lead
// (LeadForm.tsx). "Outro" deixa sempre escrever à mão um objetivo que
// não esteja na lista.
export const OBJETIVOS_LEAD = [
  'Perda de peso',
  'Hipertrofia',
  'Tonificação',
  'Bem estar',
  'Alívio de Dores',
  'Reabilitação',
  'Correção Postural e Mobilidade',
  'Alto Rendimento',
  'Gestão de Stress / Disciplina',
  'Pré ou Pós-Parto',
  'Envelhecimento Ativo',
  'Outro',
] as const

// Uma cor por instrutor na grelha de horários, para se ver quem trabalha
// só de olhar. As cores de quem já as tem definidas são fixas (pelo
// primeiro nome); os restantes recebem, pela ordem da lista, as cores
// que sobram — nunca uma das fixas.
const CASTANHO_CLARO = { bg: '#F2E8DA', tx: '#9A7A52' } as const
const CORES_FIXAS_INSTRUTOR: Record<string, { bg: string; tx: string }> = {
  carolina: CORES_PESSOAS.laranja,
  miguel: CORES_PESSOAS.azul,
  rafael: CASTANHO_CLARO,
}
const PALETA_INSTRUTORES = [CORES_PESSOAS.teal, CORES_PESSOAS.roxo, CORES_PESSOAS.verde, CORES_PESSOAS.vermelho, CORES_PESSOAS.ambar, CORES_PESSOAS.neutro] as const

const primeiroNome = (nome: string) =>
  nome
    .trim()
    .split(/\s+/)[0]
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

// Cores de uma lista de instrutores, pela mesma ordem.
export function coresInstrutores(nomes: string[]): { bg: string; tx: string }[] {
  let livre = 0
  return nomes.map((nome) => CORES_FIXAS_INSTRUTOR[primeiroNome(nome)] ?? PALETA_INSTRUTORES[livre++ % PALETA_INSTRUTORES.length])
}

export const BLOCOS = ['Aquecimento', 'Principal', 'Acessório', 'Final'] as const
export type BlocoTipo = (typeof BLOCOS)[number]

export const BLOCO_COR: Record<BlocoTipo, string> = {
  Aquecimento: PALETA.teal.tx,
  Principal: 'var(--foreground)',
  Acessório: PALETA.roxo.tx,
  Final: PALETA.verde.tx,
}

type Modulo = {
  id: string
  nome: string
  // Nome curto para a barra de separadores do telemóvel — alguns nomes
  // completos ("Abertura / Fecho") não cabem por baixo de um ícone.
  curto?: string
  icone: LucideIcon
  cor: keyof typeof PALETA
  desc: string
  pronto: boolean
  restrito?: 'admin' | 'gestao'
}

// Ordem pedida para os menus: Clientes (com Treinos, Avaliações,
// Presenças e Pagamentos lá dentro), Agenda, Tarefas, Alertas, Abertura /
// Fecho, Leads (com Objetivos lá dentro) e Instrutores (Escalas, Registo
// de Horas e Férias). Na barra do computador as subpastas só aparecem ao
// passar o rato pela pasta; no telemóvel aparecem todas seguidas, por
// esta ordem.
export const MODULOS: Modulo[] = [
  { id: 'clientes', nome: 'Clientes', icone: UsersRound, cor: 'teal', desc: 'Ficha completa de cada cliente, tudo num só sítio', pronto: true },
  { id: 'treinos', nome: 'Treinos', icone: Dumbbell, cor: 'roxo', desc: 'Planos, histórico e notas entre PTs', pronto: true },
  { id: 'avaliacoes', nome: 'Avaliações', icone: Gauge, cor: 'azul', desc: 'Avaliações, reavaliações e evolução', pronto: true },
  { id: 'presencas', nome: 'Presenças', icone: CalendarCheck2, cor: 'verde', desc: 'Quem treinou e quem faltou', pronto: true },
  { id: 'pagamentos', nome: 'Pagamentos', icone: CreditCard, cor: 'ambar', desc: 'Quem tem o pagamento em dia', pronto: true },
  { id: 'agenda', nome: 'Agenda', icone: CalendarDays, cor: 'roxo', desc: 'Treinos, avaliações e reuniões — dia, semana e mês', pronto: true },
  { id: 'aulas', nome: 'Aulas de grupo', curto: 'Aulas', icone: Users, cor: 'teal', desc: 'Resumo do Treino Acompanhado e do Pilates — horário, lotação e inscrições', pronto: true },
  { id: 'acompanhado', nome: 'Treino Acompanhado', curto: 'Acompanh.', icone: IconeGrupo, cor: 'azul', desc: 'Clientes, pagamentos em atraso, aulas e horário do Treino Acompanhado', pronto: true },
  { id: 'pilates', nome: 'Pilates', icone: IconePilates, cor: 'roxo', desc: 'Clientes, pagamentos em atraso, aulas e horário do Pilates', pronto: true },
  { id: 'nutricao', nome: 'Nutrição', icone: Salad, cor: 'verde', desc: 'Horas disponíveis da nutricionista e consultas marcadas', pronto: true },
  { id: 'tarefas', nome: 'Tarefas', icone: ListTodo, cor: 'azul', desc: 'O que há para fazer na empresa, quem trata e até quando', pronto: true },
  { id: 'alertas', nome: 'Alertas', icone: BellRing, cor: 'vermelho', desc: 'Leads, clientes e pagamentos que precisam de atenção agora', pronto: true },
  { id: 'mensagens', nome: 'Mensagens', icone: MessageSquare, cor: 'vermelho', desc: 'Lembretes por SMS: o que falta enviar e reenviar quando o telemóvel falha', pronto: true },
  { id: 'inventario', nome: 'Inventário', icone: Package, cor: 'neutro', desc: 'Contagem dos consumíveis do estúdio', pronto: true },
  { id: 'checklist', nome: 'Abertura / Fecho', curto: 'Checklist', icone: KeyRound, cor: 'neutro', desc: 'Checklist diária do estúdio', pronto: true },
  { id: 'leads', nome: 'Leads', icone: Megaphone, cor: 'laranja', desc: 'Contactos, origem e seguimento', pronto: true },
  { id: 'objetivos', nome: 'Resultados', icone: Target, cor: 'verde', desc: 'Objetivos do mês, relatório, retenção e comercial', pronto: true },
  { id: 'horarios', nome: 'Horários', icone: AlarmClock, cor: 'vermelho', desc: 'Escala da semana e ausências da equipa', pronto: true },
  { id: 'assiduidade', nome: 'Registo de Horas', curto: 'Horas', icone: Timer, cor: 'azul', desc: 'Entradas e saídas diárias, horas extra e fecho do mês', pronto: true },
  { id: 'ferias', nome: 'Férias', icone: Palmtree, cor: 'teal', desc: 'Mapa de férias anual, pedidos e aprovação', pronto: true },
]

// Coordenação e Administração deixaram de ser por estúdio — passaram a
// uma página combinada (Fátima + Leiria juntas), acessível a partir de
// /painel (só para admin), não daqui. Ficam de fora desta lista para
// não aparecerem (nem, já agora, como links partidos) na navegação de
// cada estúdio.
