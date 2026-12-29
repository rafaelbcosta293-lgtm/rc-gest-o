import Link from '@/components/LinkRapido'
import { CheckCircle2 } from 'lucide-react'
import CabecalhoPagina from '@/components/painel/CabecalhoPagina'
import { Suspense } from 'react'
import { createClient } from '@/lib/supabase/server'
import { getEstudios } from '@/lib/data/estudios'
import { fmt } from '@/lib/data/presencas'
import { areaBloqueada } from '@/lib/data/gate'
import { desbloquearCoordenacao } from '../actions'
import { corEstudio } from '@/lib/data/constantes'
import { segurosPorPagar } from '@/lib/data/clientes'
import PortaSenha from '@/components/PortaSenha'
import type {
  Cliente,
  ClienteSemTreino,
  EstadoPagamento,
  Estudio,
  LeadParada,
  ReavaliacaoPendente,
} from '@/lib/supabase/database.types'

type ClienteSeguro = Pick<Cliente, 'id' | 'nome' | 'inicio_contrato'>

export default async function CoordenacaoPendenciasPage({
  searchParams,
}: {
  searchParams: Promise<{ erroSenha?: string }>
}) {
  const sp = await searchParams

  const supabase = await createClient()

  if (await areaBloqueada(supabase, 'coordenacao')) {
    return (
      <PortaSenha
        titulo="Coordenação — Pendências"
        destino="/painel/coordenacao/pendencias"
        action={desbloquearCoordenacao}
        erro={sp.erroSenha}
      />
    )
  }

  const estudios = await getEstudios(supabase)

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <CabecalhoPagina titulo="Pendências" voltar={{ href: '/painel/coordenacao', rotulo: 'Resumo' }} />

      <div className="mt-6 grid grid-cols-1 gap-x-6 gap-y-8 lg:grid-cols-2">
        {estudios.map((estudio) => (
          <section key={estudio.id}>
            <div className="flex flex-wrap items-center gap-2 [&>*]:whitespace-nowrap">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ background: corEstudio(estudio.slug).cor }}
              />
              <h2 className="text-[17px] font-semibold tracking-tight text-foreground">{estudio.nome}</h2>
            </div>
            <Suspense fallback={<EsqueletoEstudio />}>
              <PendenciasEstudio estudio={estudio} />
            </Suspense>
          </section>
        ))}
      </div>
    </div>
  )
}

function EsqueletoEstudio() {
  return <div className="esqueleto mt-3 h-24 rounded-2xl" />
}

async function PendenciasEstudio({ estudio }: { estudio: Pick<Estudio, 'id' | 'slug'> }) {
  const slug = estudio.slug
  const supabase = await createClient()

  const [
    { data: leadsParadasData },
    { data: reavaliacoesData },
    { data: pagamentosData },
    { data: semTreinoData },
    { data: clientesAtivosData },
  ] = await Promise.all([
    supabase
      .from('v_leads_paradas')
      .select('*')
      .eq('estudio_id', estudio.id)
      .order('dias_sem_contacto', { ascending: false }),
    supabase
      .from('v_reavaliacoes_pendentes')
      .select('*')
      .eq('estudio_id', estudio.id)
      .eq('precisa_atencao', true),
    supabase.from('v_estado_pagamento').select('*').eq('estudio_id', estudio.id).eq('em_dia', false),
    supabase
      .from('v_clientes_sem_treino_recente')
      .select('*')
      .eq('estudio_id', estudio.id)
      .gt('dias_sem_treino', 7),
    supabase
      .from('clientes')
      .select('id, nome, inicio_contrato')
      .eq('estudio_id', estudio.id)
      .eq('estado', 'Ativo')
      .eq('cliente_pt', true)
      .eq('teste', false),
  ])

  const leadsParadas = (leadsParadasData ?? []) as LeadParada[]
  const reavaliacoes = (reavaliacoesData ?? []) as ReavaliacaoPendente[]
  const pagamentosAtrasados = (pagamentosData ?? []) as EstadoPagamento[]

  // "Sem treino há mais de 7 dias" é calculado agora; "sem evento no
  // Google Calendar" vem da cache que o job diário (app/api/cron/retencao)
  // escreveu — por isso é uma segunda consulta, dependente da primeira.
  const candidatosInativos = (semTreinoData ?? []) as ClienteSemTreino[]
  const idsCandidatos = candidatosInativos.map((c) => c.cliente_id)
  const { data: semAgendamentoData } = idsCandidatos.length
    ? await supabase.from('clientes_sem_agendamento').select('cliente_id').in('cliente_id', idsCandidatos)
    : { data: [] }
  const idsSemAgendamento = new Set((semAgendamentoData ?? []).map((d) => d.cliente_id))
  const clientesInativos = candidatosInativos.filter((c) => idsSemAgendamento.has(c.cliente_id))

  const agora = new Date()
  const clientesAtivos = (clientesAtivosData ?? []) as ClienteSeguro[]
  const idsClientesAtivos = clientesAtivos.map((c) => c.id)
  const { data: segurosPagosData, error: erroSegurosPagos } = idsClientesAtivos.length
    ? await supabase
        .from('pagamentos_ativos')
        .select('cliente_id, data_pagamento')
        .in('cliente_id', idsClientesAtivos)
        .eq('inclui_seguro', true)
    : { data: [], error: null }
  if (erroSegurosPagos) {
    throw new Error(erroSegurosPagos.message)
  }
  const { data: reativacoesData, error: erroReativacoesSeguro } = idsClientesAtivos.length
    ? await supabase
        .from('pagamentos_ativos')
        .select('cliente_id, data_pagamento')
        .in('cliente_id', idsClientesAtivos)
        .eq('inclui_reativacao', true)
    : { data: [], error: null }
  if (erroReativacoesSeguro) {
    throw new Error(erroReativacoesSeguro.message)
  }
  const segurosARenovar = segurosPorPagar(clientesAtivos, agora, segurosPagosData ?? [], reativacoesData ?? [])

  const total = leadsParadas.length + reavaliacoes.length + pagamentosAtrasados.length + clientesInativos.length + segurosARenovar.length
  if (total === 0) {
    return (
      <p className="vazio">
        <CheckCircle2 aria-hidden />
        Nada pendente — tudo em dia.
      </p>
    )
  }

  return (
    // Uma lista só, com fio fino entre linhas. A cor fica no valor, com
    // ponto: mel por omissão, rubi só na dívida e acima de 21 dias.
    <div className="cartao mt-3 flex flex-col overflow-hidden p-0 sm:p-0">
      {leadsParadas.map((l) => (
        <Linha
          key={`lead-${l.id}`}
          href={`/painel/${slug}/leads/${l.id}`}
          texto={`${l.nome} · lead parada`}
          valor={`${l.dias_sem_contacto} dias sem contacto`}
          grave={l.dias_sem_contacto > LIMIAR_DIAS}
        />
      ))}
      {reavaliacoes.map((r) => (
        <Linha
          key={`reav-${r.cliente_id}`}
          href={`/painel/${slug}/avaliacoes/${r.cliente_id}`}
          texto={`${r.nome} · reavaliação`}
          valor={r.ultima_avaliacao ? `última em ${fmt(r.ultima_avaliacao)}` : 'nunca avaliado'}
        />
      ))}
      {pagamentosAtrasados.map((p) => (
        <Linha
          key={`pag-${p.cliente_id}`}
          href={`/painel/${slug}/pagamentos/${p.cliente_id}`}
          texto={`${p.nome} · pagamento`}
          valor={p.valido_ate ? `venceu em ${fmt(p.valido_ate)}` : 'sem pagamentos'}
          grave
        />
      ))}
      {clientesInativos.map((c) => (
        <Linha
          key={`inativo-${c.cliente_id}`}
          href={`/painel/${slug}/clientes/${c.cliente_id}`}
          texto={`${c.nome} · Cliente Inativo / Sem Agendamento`}
          valor={`${c.dias_sem_treino} dias sem treinar`}
          grave={c.dias_sem_treino > LIMIAR_DIAS}
        />
      ))}
      {segurosARenovar.map((c) => (
        <Linha
          key={`seguro-${c.id}`}
          href={`/painel/${slug}/pagamentos/${c.id}`}
          texto={`${c.nome} · renovação de seguro`}
          valor={`em dívida desde ${fmt(c.dataRenovacao)}`}
        />
      ))}
    </div>
  )
}

// Acima disto (dias sem contacto ou sem treinar), o valor passa a rubi.
const LIMIAR_DIAS = 21

function Linha({ href, texto, valor, grave = false }: { href: string; texto: string; valor: string; grave?: boolean }) {
  return (
    <Link href={href} className="linha-lista flex items-center justify-between gap-3 border-border-subtle px-3.5 py-2.5 text-sm not-first:border-t">
      <span className="min-w-0 text-foreground">{texto}</span>
      <span className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-medium ${grave ? 'text-erro' : 'text-atencao'}`}>
        <span className={`h-1.5 w-1.5 rounded-full ${grave ? 'bg-erro-cheio' : 'bg-atencao-cheio'}`} aria-hidden />
        {valor}
      </span>
    </Link>
  )
}
