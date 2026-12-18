import type { BlocoTipo } from '@/lib/data/constantes'

export type Papel = 'admin' | 'studio_manager' | 'master_trainer' | 'pt' | 'comercial'

export type Estudio = {
  id: number
  slug: string
  nome: string
  endereco: string | null
  ativo: boolean
  codigo_socio: string
}

export type FechoCaixa = {
  id: string
  estudio_id: number
  data: string
  valor_numerario_dia: number
  saldo_anterior: number
  saidas_caixa_dia: number
  outros_entrada_dia: number
  outros_saida_dia: number
  valor_contado: number
  nota: string | null
  registado_por: string | null
  criado_em: string
  atualizado_em: string
}

export type TipoSaidaCaixa = 'Sangria' | 'Compra'

export type SaidaCaixa = {
  id: string
  estudio_id: number
  data: string
  tipo: TipoSaidaCaixa
  valor: number
  descricao: string | null
  registado_por: string | null
  criado_em: string
  anulado_em: string | null
  anulado_por: string | null
  motivo_anulacao: string | null
}

export type TipoMovimentoOutros = 'Entrada' | 'Saída'

export type OutroCaixa = {
  id: string
  estudio_id: number
  data: string
  tipo: TipoMovimentoOutros
  documento: string | null
  descricao: string | null
  valor: number
  registado_por: string | null
  criado_em: string
  anulado_em: string | null
  anulado_por: string | null
  motivo_anulacao: string | null
}

export type Perfil = {
  id: string
  nome: string
  papel: Papel
  telefone: string | null
  ativo: boolean
  saiu_em: string | null
  criado_em: string
}

export type EstadoCliente = 'Ativo' | 'Pendente' | 'Suspenso' | 'Inativo'
export type GeneroCliente = 'Masculino' | 'Feminino'

export type Cliente = {
  id: string
  estudio_id: number
  numero_socio: string | null
  nome: string
  nome_preferido: string | null
  telefone: string | null
  email: string | null
  nif: string | null
  // "morada" é a rua; o número fica à parte (para estatística).
  morada: string | null
  morada_numero: string | null
  codigo_postal: string | null
  cidade: string | null
  // Preenchidos quando a localidade foi escolhida da lista do país.
  concelho: string | null
  distrito: string | null
  pais: string | null
  nacionalidade: string | null
  cartao_cidadao: string | null
  profissao: string | null
  nascimento: string | null
  objetivo: string | null
  frequencia_semanal: number | null
  pt_principal_id: string | null
  genero: GeneroCliente | null
  estado: EstadoCliente
  estado_automatico: boolean
  // false = só faz outros serviços (aulas de grupo, nutrição): fica fora
  // de todas as métricas de PT.
  cliente_pt: boolean
  // Cliente fictício para testar a app do cliente: fica fora de todas as
  // estatísticas, contagens, alertas e SMS automáticos.
  teste?: boolean
  alerta: string
  alerta_detalhe: string | null
  evento: string | null
  evento_data: string | null
  inicio_contrato: string | null
  fim_experiencia: string | null
  saiu_em: string | null
  motivo_saida: string | null
  notas: string | null
  criado_em: string
}

export type Sessao = {
  id: string
  cliente_id: string
  pt_id: string | null
  estudio_id: number
  data: string
  foco: string | null
  correu: string | null
  nota_proxima: string
  tipo_nota: string | null
  validada_por: string | null
  validada_em: string | null
  // Treino da Agenda a que este plano pertence (null = sem treino associado).
  agenda_evento_id: string | null
  // Tipo de treino (ver lib/data/tiposTreino.ts).
  tipo_treino: string | null
  // O cliente vê este plano na app do cliente (ex.: o plano individual
  // de quem faz Treino Acompanhado).
  na_app: boolean
  criado_em: string
}

export type SessaoExercicio = {
  id: string
  sessao_id: string
  ordem: number
  bloco: BlocoTipo
  exercicio_id: string | null
  exercicio_nome: string
  series: string | null
  reps: string | null
  carga: string | null
  descanso: string | null
  nota: string | null
}

export type Categoria = {
  id: string
  parte: 'A' | 'B'
  nome: string
  nota: string | null
  ordem: number
  ativo: boolean
}

export type ExercicioCatalogo = {
  id: string
  nome: string
  notas: string | null
  ativo: boolean
}

export type TipoOperacao = 'Abertura' | 'Fecho'

export type ChecklistModelo = {
  id: string
  tipo: TipoOperacao
  secao: string
  item: string
  ordem: number
  ativo: boolean
}

export type ChecklistRegisto = {
  id: string
  estudio_id: number
  tipo: TipoOperacao
  data: string
  hora: string
  pt_id: string | null
  concluidos: number
  total: number
  ocorrencia: string | null
  criado_em: string
}

export type ChecklistResposta = {
  id: string
  registo_id: string
  secao: string
  item: string
  ok: boolean
}

// Nomes alinhados com o funil de 8 etapas da especificação do CRM
// (docs/ESPECIFICACAO_CRM_ANALITICA.md, secção 3) — os 6 estados
// antigos foram renomeados (Novo→Nova, Contactado→Contactada, "Visita
// marcada"→"Experimental agendada", "Visita feita"→"Experimental
// realizada", Convertido→Ganha, Perdido→Perdida) e 3 entraram de novo
// (Qualificada, "Falhou a experimental", "Proposta / Em decisão").
export type EstadoLead =
  | 'Nova'
  | 'Contactada'
  | 'Qualificada'
  | 'Experimental agendada'
  | 'Experimental realizada'
  | 'Falhou a experimental'
  | 'Proposta / Em decisão'
  | 'Ganha'
  | 'Perdida'

export type TemperaturaLead = 'Fria' | 'Morna' | 'Quente'

export type TipoContacto = 'Telefone' | 'WhatsApp' | 'Email' | 'Presencial' | 'Mensagem redes'

export type Lead = {
  id: string
  estudio_id: number
  nome: string
  telefone: string | null
  email: string | null
  origem: string | null
  campanha: string | null
  modalidade_interesse: string | null
  objetivo: string | null
  interesse: string | null
  disponibilidade: string | null
  walk_in: boolean
  // Só nos walk-ins: Passagem, Member-get-member ou Redes sociais.
  walk_in_tipo: string | null
  estado: EstadoLead
  temperatura: TemperaturaLead
  responsavel_id: string | null
  entrada: string
  proximo_contacto: string | null
  proximo_contacto_hora: string | null
  visita_data: string | null
  visita_hora: string | null
  visita_marcada_em: string | null
  fecho_em: string | null
  valor_potencial: number | null
  motivo_perda: string | null
  cliente_id: string | null
  nota: string | null
  external_id: string | null
  criado_em: string
}

export type LeadStageHistory = {
  id: string
  lead_id: string
  estado_anterior: EstadoLead | null
  estado_novo: EstadoLead
  mudado_por: string | null
  criado_em: string
}

export type TipoAtividade =
  | 'Chamada'
  | 'WhatsApp'
  | 'SMS'
  | 'Email'
  | 'Nota'
  | 'Experimental agendada'
  | 'Experimental realizada'
  | 'Experimental falhada'
  | 'Venda'
  | 'Pagamento'
  | 'Treino realizado'
  | 'Falta'
  | 'Desmarcação'
  | 'Avaliação'
  | 'Alteração de plano'
  | 'Suspensão'
  | 'Cancelamento'
  | 'Reativação'
  | 'Aniversário enviado'

export type Activity = {
  id: string
  estudio_id: number
  lead_id: string | null
  cliente_id: string | null
  tipo: TipoAtividade
  descricao: string | null
  metadados: Record<string, unknown>
  criado_por: string | null
  criado_em: string
}

export type Goal = {
  id: string
  estudio_id: number
  ano: number
  mes: number
  metrica: string
  meta: number
  criado_por: string | null
  criado_em: string
}

export type MarketingCost = {
  id: string
  estudio_id: number
  ano: number
  mes: number
  origem: string
  campanha: string | null
  custo: number
  criado_em: string
}

export type SeveridadeAlerta = 'Info' | 'Atenção' | 'Crítico'
export type EstadoAlerta = 'Novo' | 'Visto' | 'Resolvido' | 'Adiado'

export type AlertRule = {
  id: string
  chave: string
  nome: string
  descricao: string | null
  severidade_base: SeveridadeAlerta
  ativo: boolean
  limites: Record<string, unknown>
  criado_em: string
}

export type AlertaRegistado = {
  id: string
  estudio_id: number
  regra_chave: string | null
  severidade: SeveridadeAlerta
  titulo: string
  descricao: string | null
  lead_id: string | null
  cliente_id: string | null
  papel_destinatario: Papel | null
  perfil_destinatario: string | null
  estado: EstadoAlerta
  adiado_ate: string | null
  resolvido_em: string | null
  criado_em: string
  atualizado_em: string
}

export type KpiSnapshotDiario = {
  id: string
  estudio_id: number
  data: string
  metricas: Record<string, unknown>
  criado_em: string
}

export type AcaoAuditoria = 'INSERT' | 'UPDATE' | 'DELETE'

export type RegistoAuditoria = {
  id: string
  tabela: string
  registo_id: string
  acao: AcaoAuditoria
  dados_antigos: Record<string, unknown> | null
  dados_novos: Record<string, unknown> | null
  alterado_por: string | null
  criado_em: string
}

export type CenarioSimulador = {
  id: string
  nome: string
  entradas: Record<string, unknown>
  resultados: Record<string, unknown>
  criado_por: string | null
  criado_em: string
}

export type TipoMarcoEmpresa = 'Campanha' | 'Preço' | 'Equipa' | 'Meta' | 'Outro'

export type MarcoEmpresa = {
  id: string
  estudio_id: number | null
  tipo: TipoMarcoEmpresa
  titulo: string
  descricao: string | null
  data: string
  criado_por: string | null
  criado_em: string
}

export type LeadContacto = {
  id: string
  lead_id: string
  data: string
  tipo: TipoContacto
  resultado: string
  // Sinal estruturado de sucesso/insucesso, separado do "resultado" em
  // texto livre — fica null nos contactos registados antes desta
  // coluna existir (não há como saber ao certo).
  sucesso: boolean | null
  nota: string | null
  feito_por: string | null
  criado_em: string
}

export type QuadroDoDia = {
  leads_novas: number
  contactos: number
  contactos_sucesso: number
  sessoes_agendadas: number
  sessoes_para_hoje: number
  vendas: number
  valor_vendas: number
}

export type Escala = {
  id: string
  estudio_id: number
  data: string
  hora: number
  minuto: number
  pt_id: string
  criado_em: string
}

export type TipoAusencia = 'Férias' | 'Baixa' | 'Formação' | 'Outra'

export type Ausencia = {
  id: string
  pt_id: string
  inicio: string
  fim: string
  tipo: TipoAusencia
  nota: string | null
}

// Serviços do estúdio (Treino Personalizado, Treino Acompanhado, Pilates,
// Nutrição) — cada plano, pagamento, marcação, lead e despesa diz a qual
// pertence, para as métricas de cada um não se misturarem.
// 'virtual': aulas em vídeo na app do cliente (sem agenda nem aulas marcadas).
export type FormatoServico = 'individual' | 'grupo' | 'virtual'
export type Servico = {
  id: number
  chave: string
  nome: string
  formato: FormatoServico
  ordem: number
  ativo: boolean
  // Aulas de grupo: lugares por aula quando não se indica outro.
  lotacao_omissao: number | null
  // Aulas de grupo: as reservas pela app abrem estas horas antes da aula.
  reserva_abre_horas: number | null
}

export type Plano = {
  id: string
  servico_id: number
  nome: string
  valor: number
  sessoes_por_semana: number | null
  ativo: boolean
  ordem: number
  // Vazio = mensalidade; senão é uma taxa vendida com este preço.
  taxa: 'inscricao' | 'seguro' | 'reativacao' | null
}

export type Pagamento = {
  id: string
  cliente_id: string
  plano_id: string | null
  // Vem do plano (trigger na base de dados); sem plano = Treino Personalizado.
  servico_id: number
  valor: number
  desconto: number
  metodo: string | null
  data_pagamento: string
  valido_ate: string
  inclui_inscricao: boolean
  inclui_seguro: boolean
  inclui_reativacao: boolean
  // false = pagamento só de taxas/extras: conta em euros, não como
  // mensalidade (não põe ninguém "em dia").
  mensalidade: boolean
  // Quanto se pagou de cada taxa (dentro do "valor", que é o total).
  // Vazio nos pagamentos antigos, em que o "valor" era só a mensalidade.
  valor_inscricao: number | null
  valor_seguro: number | null
  valor_reativacao: number | null
  // Calculado pela base de dados: o total sem as taxas.
  valor_mensalidade: number
  nota: string | null
  // Mensalidade paga com um voucher de oferta (ver lib/data/vouchers.ts):
  // vale 0 € — o dinheiro contou no dia em que o voucher foi vendido — e
  // fica com o nome de quem o comprou.
  voucher: boolean
  voucher_oferecido_por: string | null
  registado_por: string | null
  criado_em: string
  anulado_em: string | null
  anulado_por: string | null
  motivo_anulacao: string | null
}

export type EstadoPagamento = {
  cliente_id: string
  estudio_id: number
  nome: string
  valido_ate: string | null
  em_dia: boolean
}

export type ConfigLinha = {
  chave: string
  valor: string | null
}

export type LeadParada = Lead & {
  ultimo_contacto: string | null
  dias_sem_contacto: number
}

export type ClienteSemTreino = {
  cliente_id: string
  estudio_id: number
  nome: string
  numero_socio: string | null
  ultima_presenca: string | null
  dias_sem_treino: number
}

export type ReavaliacaoPendente = {
  cliente_id: string
  estudio_id: number
  nome: string
  ultima_avaliacao: string | null
  proxima_reavaliacao: string | null
  dias_para_reavaliar: number | null
  precisa_atencao: boolean
}

export type RegistoPt = {
  id: string
  pt_id: string
  estudio_id: number
  data: string
  horas: number
  treinos_40: number
  treinos_60: number
  nota: string | null
  criado_em: string
}

export type EnvioAniversario = {
  id: string
  cliente_id: string
  ano: number
  enviado_em: string
  enviado_por: string | null
}

export type TipoEventoAgenda = 'Treino' | 'Sessão experimental' | 'Avaliação' | 'Reunião' | 'Outro'
export type EstadoEventoAgenda = 'Agendado' | 'Cancelado' | 'Concluído'

export type EventoAgenda = {
  id: string
  estudio_id: number
  servico_id: number
  cliente_id: string | null
  pt_id: string | null
  tipo: TipoEventoAgenda
  titulo: string | null
  data: string
  hora_inicio: string
  duracao_min: number
  estado: EstadoEventoAgenda
  serie_id: string | null
  grupo_id: string | null
  nota: string | null
  // Só nas sessões experimentais: 'Treino experimental' ou 'Visita de condições'.
  visita_tipo: string | null
  motivo_cancelamento: string | null
  foi_remarcado: boolean
  lembrete_enviado: boolean
  lembrete_enviado_em: string | null
  // Só preenchidos para "Sessão experimental" — a lead ainda não é
  // cliente, por isso não há cliente_id: lead_id liga aos dados dela, e
  // telefone fica guardado diretamente aqui para o lembrete SMS.
  lead_id: string | null
  telefone: string | null
  criado_por: string | null
  criado_em: string
}

export type RepeticaoSerieAgenda = 'semanal' | 'quinzenal'

// Modelo de uma série "indefinida" — guarda os dados precisos para o
// cron gerar mais ocorrências à frente, sem depender de nenhuma linha
// de agenda_eventos em concreto já existir.
export type AgendaSerie = {
  id: string
  estudio_id: number
  servico_id: number
  cliente_id: string | null
  pt_id: string | null
  tipo: TipoEventoAgenda
  titulo: string | null
  hora_inicio: string
  duracao_min: number
  repeticao: RepeticaoSerieAgenda
  nota: string | null
  ativa: boolean
  // Última data já gerada para esta série (o cron só gera depois dela).
  gerada_ate: string | null
  criado_por: string | null
  criado_em: string
}

export type EstadoSmsGateway = {
  estudio_id: number
  tentativas_falhadas: number
  ultima_falha_em: string | null
  offline_desde: string | null
  alerta_registado_em: string | null
  atualizado_em: string
  // A mensagem de erro da última falha (ver sms_gateway_falhas).
  ultimo_erro?: string | null
}

export type Avaliacao = {
  id: string
  cliente_id: string
  pt_id: string | null
  data: string
  peso_kg: number | null
  altura_cm: number | null
  massa_gorda_pct: number | null
  massa_gorda_kg: number | null
  massa_muscular_kg: number | null
  massa_magra_kg: number | null
  gordura_visceral: number | null
  hidratacao_pct: number | null
  metabolismo_kcal: number | null
  idade_metabolica: number | null
  densidade_ossea: number | null
  imc: number | null
  proxima_reavaliacao: string | null
  nota: string | null
  validada_por: string | null
  criado_em: string
}
