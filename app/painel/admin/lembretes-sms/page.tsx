import Link from '@/components/LinkRapido'
import { CabecalhoDefinicoes, ListaDefinicoes, LinhaDefinicao } from '@/components/ListaDefinicoes'
import { createClient } from '@/lib/supabase/server'
import { areaBloqueada } from '@/lib/data/gate'
import { getEstudios } from '@/lib/data/estudios'
import { desbloquearAdmin } from '../actions'
import { somarDias } from '@/lib/data/horarios'
import {
  CHAVE_TEMPLATE_LEMBRETE,
  CHAVE_TEMPLATE_LEMBRETE_SABADO,
  TEMPLATE_LEMBRETE_OMISSAO,
  VARIAVEIS_TEMPLATE_LEMBRETE,
  nomeDiaSemana,
  templateSabadoDerivado,
  dataDeAmanhaEmLisboa,
  preencherTemplateLembrete,
} from '@/lib/data/lembretesSms'
import PortaSenha from '@/components/PortaSenha'
import TituloSeccao from '@/components/TituloSeccao'
import { emCrise as gatewayEmCrise } from '@/lib/data/smsGateway'
import { carregarEstadoMensagens } from '@/lib/data/estadoMensagens'
import TemplateForm from './TemplateForm'
import TesteSmsForm from './TesteSmsForm'
import Ajuda from '@/components/Ajuda'

export default async function LembretesSmsPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string
    erroSenha?: string
    erroTeste?: string
    testeEnviado?: string
    guardado?: string
  }>
}) {
  const {
    error,
    erroSenha,
    erroTeste,
    testeEnviado,
    guardado,
  } = await searchParams

  const supabase = await createClient()

  if (await areaBloqueada(supabase, 'admin')) {
    return (
      <PortaSenha
        titulo="Administração — Lembretes SMS"
        destino="/painel/admin/lembretes-sms"
        action={desbloquearAdmin}
        erro={erroSenha}
      />
    )
  }

  const amanha = dataDeAmanhaEmLisboa()
  const estudios = await getEstudios(supabase)

  const [{ data: configData }, estadosPorEstudio] = await Promise.all([
    supabase.from('config').select('chave, valor').in('chave', [CHAVE_TEMPLATE_LEMBRETE, CHAVE_TEMPLATE_LEMBRETE_SABADO]),
    Promise.all(estudios.map(async (estudio) => ({ estudio, ...(await carregarEstadoMensagens(supabase, estudio)) }))),
  ])

  const valorConfig = (chave: string) => (configData ?? []).find((c) => c.chave === chave)?.valor?.trim() || null
  const template = valorConfig(CHAVE_TEMPLATE_LEMBRETE) ?? TEMPLATE_LEMBRETE_OMISSAO
  const templateSabado = valorConfig(CHAVE_TEMPLATE_LEMBRETE_SABADO)
  const textoPreview = preencherTemplateLembrete(template, {
    nome: 'Nome de Teste',
    data: amanha,
    horaInicio: '10:00:00',
  })
  // Pré-visualização do de sábado com a próxima segunda-feira.
  let proximaSegunda = amanha
  while (nomeDiaSemana(proximaSegunda) !== 'segunda-feira') proximaSegunda = somarDias(proximaSegunda, 1)
  const textoPreviewSabado = preencherTemplateLembrete(template, {
    nome: 'Nome de Teste',
    data: proximaSegunda,
    horaInicio: '10:00:00',
    naoEAmanha: true,
    templateSabado,
  })

  return (
    <div className="definicoes-densas mx-auto max-w-3xl px-4 py-5">
      <CabecalhoDefinicoes titulo="Textos SMS" />
      <Ajuda className="mt-1">
        Todos os dias às 10:00, avisa por SMS quem tem alguma coisa marcada para o dia seguinte: treinos, avaliações,
        sessões experimentais e visitas, e as aulas de grupo (Treino Acompanhado, Pilates) em que a pessoa está
        inscrita. A mensagem é a mesma para todos — onde o modelo diz “o seu treino”, passa a dizer “a sua
        avaliação”, “a sua aula de Pilates”, etc. Volta a passar pela
        agenda perto do meio-dia, a meio da tarde e ao fim do dia para enviar os lembretes das marcações feitas
        entretanto (ou os que falharam) — quem já recebeu não recebe outra vez. Se o telemóvel não responder, cada
        passagem tenta de novo sozinha (3 vezes, com cerca de 1 minuto entre elas) e, se continuar sem resposta,
        aparece logo o aviso vermelho. Cada estúdio envia pelo seu próprio telemóvel, e a equipa de cada um
        acompanha e reenvia em Alertas → Mensagens.
      </Ajuda>

      {error && (
        <p className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}

      {/* O acompanhamento diário (o que falta enviar, falhas, reenviar)
          passou para cada estúdio, em Alertas → Mensagens, para a equipa
          tratar sozinha (pedido do Rafael, 22 dez 2026). Aqui fica só um
          resumo com o caminho para lá, e o texto das mensagens. */}
      <TituloSeccao cor="teal">Em cada estúdio</TituloSeccao>
      <ListaDefinicoes>
        {estadosPorEstudio.map(({ estudio, estado, naoEnviadas }) => {
          const crise = gatewayEmCrise(estado)
          return (
            <Link key={estudio.slug} href={`/painel/${estudio.slug}/mensagens`} className="block hover:bg-brand/[.04]">
              <LinhaDefinicao
                rotulo={estudio.nome}
                detalhe={`${naoEnviadas.length} não enviada${naoEnviadas.length === 1 ? '' : 's'} · ${crise ? 'telemóvel com falhas' : 'telemóvel a funcionar'}`}
              >
                <span className={`text-xs font-semibold ${crise ? 'text-red-600 dark:text-red-400' : 'text-[#7a5f14] dark:text-brand'}`}>Mensagens →</span>
              </LinhaDefinicao>
            </Link>
          )
        })}
      </ListaDefinicoes>

      <ListaDefinicoes className="!mt-2">
        <Link href="/painel/admin/lembretes-sms/numero-cliente" className="block hover:bg-brand/[.04]">
          <LinhaDefinicao rotulo="SMS com o nº de cliente" detalhe="Mensagem única para o check-in no tablet">
            <span className="text-xs font-semibold text-[#7a5f14] dark:text-brand">Abrir →</span>
          </LinhaDefinicao>
        </Link>
      </ListaDefinicoes>

      <TituloSeccao cor="roxo">Modelos da mensagem</TituloSeccao>
      <p className="mt-1 text-xs text-muted">Partilhados pelos dois estúdios.</p>
      <div className="mt-2 flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface px-3 py-2">
        <div>
          <p className="text-sm font-bold text-foreground">Mensagem padrão (todos os dias, para o dia seguinte)</p>
          <p className="text-xs text-muted">Enviada às 10:00 a quem tem treino amanhã.</p>
        </div>
        {guardado === 'diario' && <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">Modelo padrão guardado.</p>}
        <TemplateForm valorInicial={template} tipo="diario" />
        <PreVisualizacao texto={textoPreview} />

        <div className="mt-2 border-t border-border-subtle pt-4">
          <p className="text-sm font-bold text-foreground">Mensagem de sábado (referente à segunda-feira)</p>
          <p className="text-xs text-muted">Enviada ao sábado a quem treina na segunda. Vazia usa a mensagem padrão.</p>
        </div>
        {guardado === 'sabado' && <p className="text-xs font-semibold text-teal-700 dark:text-teal-400">Modelo de sábado guardado.</p>}
        <TemplateForm valorInicial={templateSabado ?? templateSabadoDerivado(template)} tipo="sabado" placeholder={templateSabadoDerivado(template)} />
        <PreVisualizacao texto={textoPreviewSabado} />

        <div className="rounded-lg bg-brand/[.06] px-3 py-2 text-xs text-muted">
          <p className="font-semibold text-foreground">Variáveis disponíveis:</p>
          <ul className="mt-1.5 flex flex-col gap-0.5">
            {VARIAVEIS_TEMPLATE_LEMBRETE.map((v) => (
              <li key={v.variavel}>
                <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-900">{v.variavel}</code> → {v.descricao}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <TituloSeccao cor="azul">Enviar SMS de teste</TituloSeccao>
      {erroTeste && (
        <p className="mt-2 rounded-md bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950 dark:text-red-300">
          {erroTeste}
        </p>
      )}
      {testeEnviado && (
        <p className="mt-2 rounded-md bg-teal-50 px-3 py-2 text-xs text-teal-700 dark:bg-teal-950 dark:text-teal-300">
          SMS de teste enviado pelo telemóvel de {estudios.find((e) => e.slug === testeEnviado)?.nome ?? testeEnviado}.
        </p>
      )}
      <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {estudios.map((estudio) => (
          <div key={estudio.slug} className="flex flex-col gap-2 rounded-xl border border-border-subtle bg-surface p-2.5">
            <p className="text-sm font-bold text-foreground">{estudio.nome}</p>
            <TesteSmsForm estudioSlug={estudio.slug} textoInicial={textoPreview} />
          </div>
        ))}
      </div>
    </div>
  )
}

function PreVisualizacao({ texto }: { texto: string }) {
  return (
    <div className="rounded-lg border border-border-subtle bg-black/20 px-3 py-2 text-xs">
      <p className="font-semibold text-muted">Pré-visualização</p>
      <p className="mt-1 whitespace-pre-line text-foreground">{texto}</p>
    </div>
  )
}
