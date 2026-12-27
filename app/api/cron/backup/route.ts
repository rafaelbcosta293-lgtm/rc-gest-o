import { gzipSync } from 'node:zlib'
import { put } from '@vercel/blob'
import { createAdminClient } from '@/lib/supabase/admin'
import { todasAsLinhas } from '@/lib/supabase/todasAsLinhas'

export const dynamic = 'force-dynamic'
// Lê dezenas de milhares de linhas (auditoria, pagamentos…).
export const maxDuration = 300

// Rede de segurança própria enquanto o projeto Supabase estiver no
// plano gratuito, que não inclui nenhuma cópia de segurança
// automática — chamada uma vez por dia pelo pg_cron da BD (job "backup",
// ver supabase/migrations/20261227170000_backup_no_pg_cron.sql).
// Desde 27/12/2026 grava comprimido (backups/AAAA-MM-DD.json.gz, ~7× mais
// pequeno); as cópias anteriores ficam como estavam (.json).
// Guarda-se no Vercel Blob (serviço à parte da Supabase, com o seu
// próprio token — "rc-gestao-backups", acesso privado) para a cópia
// continuar a existir mesmo que a conta/projeto Supabase seja
// comprometido. Lista fixa das tabelas de base (não views, que são
// sempre derivadas destas) — atualizar aqui sempre que uma migration
// acrescentar uma tabela nova.
// Tabela → coluna(s) da chave primária, para ler tudo por páginas numa
// ordem estável (a API devolve no máximo 1000 linhas por pedido — sem
// isto, tabelas grandes como pagamentos e auditoria ficavam cortadas).
const TABELAS: Record<string, string[]> = {
  activities: ['id'],
  agenda_eventos: ['id'],
  agenda_series: ['id'],
  alert_rules: ['id'],
  alerts: ['id'],
  auditoria: ['id'],
  ausencias: ['id'],
  avaliacoes: ['id'],
  avisos_horario: ['perfil_id', 'estudio_id', 'semana'],
  categorias: ['id'],
  cenarios_simulador: ['id'],
  checklist_modelo: ['id'],
  checklist_registos: ['id'],
  checklist_respostas: ['id'],
  clientes: ['id'],
  clientes_sem_agendamento: ['cliente_id'],
  clientes_saidas: ['id'],
  equipa_documentos: ['id'],
  equipa_faltas: ['id'],
  config: ['chave'],
  config_assiduidade: ['perfil_id'],
  despesa_categorias: ['id'],
  dias_fechados: ['id'],
  servicos: ['id'],
  clientes_servicos: ['cliente_id', 'servico_id'],
  aulas_horario: ['id'],
  aulas: ['id'],
  aulas_inscricoes: ['id'],
  treinos_historico: ['estudio_id', 'data'],
  despesa_subcategorias: ['id'],
  despesas: ['id'],
  despesas_recorrentes: ['id'],
  envios_aniversario: ['id'],
  escalas: ['id'],
  estado_sms_gateway: ['estudio_id'],
  estudios: ['id'],
  eventos: ['id'],
  exercicios: ['id'],
  exercicios_categorias: ['exercicio_id', 'categoria_id'],
  fechos_caixa: ['id'],
  fechos_horario: ['id'],
  ferias_bloqueios: ['id'],
  goals: ['id'],
  kpi_snapshots_daily: ['id'],
  lead_contactos: ['id'],
  lead_stage_history: ['id'],
  leads: ['id'],
  lembretes: ['id'],
  lembretes_feitos: ['lembrete_id', 'data'],
  marcos_empresa: ['id'],
  marketing_costs: ['id'],
  outros_caixa: ['id'],
  pagamentos: ['id'],
  pedidos_fatura: ['id'],
  faturacao_recebimentos: ['id'],
  pedidos_ferias: ['id'],
  perfis: ['id'],
  perfis_estudios: ['perfil_id', 'estudio_id'],
  planos: ['id'],
  presencas: ['id'],
  produto_categorias: ['id'],
  produtos: ['id'],
  receitas_outras: ['id'],
  registos_horario: ['id'],
  registos_pt: ['id'],
  saidas_caixa: ['id'],
  sessao_exercicios: ['id'],
  sessoes: ['id'],
  tarefas: ['id'],
  tarefas_comentarios: ['id'],
}

export async function GET(request: Request) {
  // Chamada pelo pg_cron da BD (com o segredo da sincronização da app do
  // cliente, guardado no Vault) ou à mão com CRON_SECRET.
  const segredos = [process.env.CRON_SECRET, process.env.APP_CLIENTES_CRON_SECRET].filter(Boolean)
  const recebido = request.headers.get('authorization')
  if (!segredos.some((s) => recebido === `Bearer ${s}`)) {
    return new Response('unauthorized', { status: 401 })
  }

  const admin = createAdminClient()
  const tabelas: Record<string, unknown[]> = {}

  for (const [tabela, chave] of Object.entries(TABELAS)) {
    const { data, error } = await todasAsLinhas<unknown>(
      (de, ate) => {
        let q = admin.from(tabela).select('*')
        for (const coluna of chave) q = q.order(coluna)
        return q.range(de, ate)
      },
      { emParalelo: 4 }
    )
    if (error) {
      return Response.json({ error: `${tabela}: ${error.message}` }, { status: 500 })
    }
    tabelas[tabela] = data
  }

  const hoje = new Date().toISOString().slice(0, 10)
  const conteudo = JSON.stringify({ geradoEm: new Date().toISOString(), tabelas })

  // Comprimido: o JSON repete muito os nomes das colunas (~35 MB → ~5 MB).
  // Para abrir: gunzip, ou duplo clique (Mac) / 7-Zip (Windows).
  const comprimido = gzipSync(conteudo, { level: 9 })

  const resultado = await put(`backups/${hoje}.json.gz`, comprimido, {
    // O armazenamento "rc-gestao-backups" é privado: a cópia tem dados
    // pessoais dos clientes e nunca pode ficar num URL público.
    access: 'private',
    contentType: 'application/gzip',
    addRandomSuffix: false,
    allowOverwrite: true,
  })

  const linhas = Object.values(tabelas).reduce((n, t) => n + t.length, 0)
  return Response.json({
    ok: true,
    ficheiro: resultado.pathname,
    tabelas: Object.keys(TABELAS).length,
    linhas,
    bytes: comprimido.length,
    bytesSemCompressao: Buffer.byteLength(conteudo),
  })
}
