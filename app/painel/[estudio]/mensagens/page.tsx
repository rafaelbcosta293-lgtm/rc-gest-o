import { notFound } from 'next/navigation'
import Link from '@/components/LinkRapido'
import { MessageSquareWarning, PhoneOff, Smartphone } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug } from '@/lib/data/estudios'
import { carregarEstadoMensagens } from '@/lib/data/estadoMensagens'
import { emCrise } from '@/lib/data/smsGateway'
import StatCard from '@/components/StatCard'
import SubmitButton from '@/components/SubmitButton'
import Ajuda from '@/components/Ajuda'
import { reenviarLembretesDoEstudio } from './actions'

// Mensagens (lembretes por SMS) de cada estúdio. Saiu da Administração
// para a equipa do estúdio poder acompanhar e resolver sozinha: quando o
// telemóvel falha aparece a faixa vermelha e o alerta, e aqui vê-se o que
// ficou por enviar e reenvia-se (pedido do Rafael, 22 dez 2026). O texto
// das mensagens continua só na Administração.
export default async function MensagensPage({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string }>
  searchParams: Promise<{ enviados?: string; rejeitados?: string; porEnviar?: string; offline?: string; erro?: string }>
}) {
  const { estudio: slug } = await params
  const sp = await searchParams
  const supabase = await createClient()
  const estudio = await getEstudioPorSlug(supabase, slug)
  if (!estudio) notFound()
  const { estado, naoEnviadas, aEsperar, parabensAEsperar, falhas } = await carregarEstadoMensagens(supabase, estudio)
  const crise = emCrise(estado)
  const quando = (iso: string) => new Date(iso).toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon', dateStyle: 'short', timeStyle: 'short' })
  const dia = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('pt-PT', { weekday: 'short', day: 'numeric', month: 'short' })
  const nSemNumero = naoEnviadas.filter((m) => m.motivo === 'sem_numero').length
  const nNaoSaiu = naoEnviadas.length - nSemNumero

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <h1 className="text-[26px] font-semibold tracking-[-0.022em] sm:text-[28px] text-foreground">Mensagens</h1>
      <p className="mt-1 text-sm text-muted">
        {estudio.nome} · lembretes e parabéns por SMS
        {aEsperar > 0 ? ` · ${aEsperar} lembrete${aEsperar === 1 ? '' : 's'} saem às 10:00` : ''}
        {parabensAEsperar > 0 ? ` · ${parabensAEsperar} parabéns saem esta manhã` : ''}
      </p>

      {sp.erro && <p role="alert" className="mt-3 aviso aviso-erro">{sp.erro}</p>}
      {sp.enviados !== undefined && (
        <p role="status" className="mt-3 aviso aviso-sucesso">
          Reenvio feito: {sp.enviados} enviada(s), {sp.rejeitados ?? 0} recusada(s), {sp.porEnviar ?? 0} ainda por enviar
          {sp.offline === 'true' && ' · o telemóvel continua sem responder'}.
        </p>
      )}

      <div className="rc-cascata mt-4 grid grid-cols-2 gap-3">
        <StatCard icone={MessageSquareWarning} label="Não enviadas" valor={naoEnviadas.length} sufixo={naoEnviadas.length ? 'para tratar' : 'está tudo em dia'} />
        <StatCard
          icone={crise ? PhoneOff : Smartphone}
          label="Telemóvel de envio"
          valor={crise ? 'Com falhas' : 'A funcionar'}
          sufixo={crise && estado.ultima_falha_em ? `desde ${quando(estado.offline_desde ?? estado.ultima_falha_em)}` : undefined}
        />
      </div>

      {(crise || nNaoSaiu > 0) && (
        <div role="alert" className="aviso aviso-erro mt-4 block p-4">
          <p className="font-semibold">
            {crise ? 'O telemóvel que envia os SMS não está a responder.' : `${nNaoSaiu} mensage${nNaoSaiu === 1 ? 'm não saiu' : 'ns não saíram'}.`}
          </p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Confirme que o telemóvel está ligado, com bateria e com rede.</li>
            <li>Abra a app do gateway de SMS no telemóvel.</li>
            <li>Carregue em &quot;Reenviar&quot;.</li>
          </ol>
          {estado.ultimo_erro && crise && <p className="mt-2 font-mono text-xs break-words opacity-80">Erro: {estado.ultimo_erro}</p>}
          <form action={reenviarLembretesDoEstudio} className="mt-3">
            <input type="hidden" name="estudio_slug" value={slug} />
            <SubmitButton pendingText="A reenviar…" className="botao botao-principal botao-pequeno">
              Reenviar
            </SubmitButton>
          </form>
        </div>
      )}

      <section className="mt-6">
        <h2 className="text-base font-semibold tracking-tight text-foreground">Não enviadas</h2>
        {naoEnviadas.length === 0 ? (
          <p className="vazio mt-2">
            Não há mensagens por tratar.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface text-sm">
            {naoEnviadas.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-foreground">{m.nome}</p>
                  <p className="text-xs text-muted">
                    {m.tipo === 'parabens' ? (
                      <>parabéns de aniversário · hoje</>
                    ) : (
                      <>
                        lembrete: {m.oQue} · {dia(m.data)} às {m.hora}
                      </>
                    )}
                  </p>
                </div>
                {m.motivo === 'sem_numero' ? (
                  <>
                    <span className="etiqueta etiqueta-atencao">
                      Sem número válido
                    </span>
                    <Link
                      href={m.clienteId ? `/painel/${slug}/clientes/${m.clienteId}` : `/painel/${slug}/agenda?data=${m.data}`}
                      className="text-xs font-semibold text-accent hover:underline"
                    >
                      {m.clienteId ? 'Corrigir na ficha →' : 'Corrigir na Agenda →'}
                    </Link>
                  </>
                ) : (
                  <span className="etiqueta etiqueta-erro">Não saiu</span>
                )}
              </li>
            ))}
          </ul>
        )}
        {nSemNumero > 0 && <p className="mt-2 text-xs text-muted">Depois de corrigir o número, carregue em &quot;Reenviar&quot; ou espere pela próxima passagem.</p>}
        {nSemNumero > 0 && nNaoSaiu === 0 && !crise && (
          <form action={reenviarLembretesDoEstudio} className="mt-2">
            <input type="hidden" name="estudio_slug" value={slug} />
            <SubmitButton pendingText="A reenviar…" className="botao botao-principal botao-pequeno">
              Reenviar
            </SubmitButton>
          </form>
        )}
      </section>

      {falhas.length > 0 && (
        <section className="mt-6">
          <h2 className="text-base font-semibold tracking-tight text-foreground">Últimas falhas</h2>
          <ul className="mt-2 divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface text-xs">
            {falhas.map((f) => (
              <li key={f.ocorrido_em} className="px-3 py-2">
                <span className="text-muted">
                  {quando(f.ocorrido_em)} · {f.origem === 'aniversarios' ? 'aniversários' : f.origem === 'numero_cliente' ? 'nº de cliente' : 'lembretes'}:
                </span>{' '}
                <span className="font-mono break-words text-foreground">{f.mensagem}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Ajuda className="mt-6">
        Todos os dias às 10:00 sai um SMS para quem tem alguma coisa marcada no dia seguinte (treinos, avaliações,
        sessões experimentais, visitas e aulas de grupo). Volta a passar perto do meio-dia, a meio da tarde e ao fim do
        dia; quem já recebeu não recebe outra vez. Os parabéns de aniversário saem de manhã, a quem faz anos nesse dia.
        Aqui aparece quem ficou sem mensagem: sem número válido (corrija na
        ficha) ou porque o telemóvel não respondeu (resolva o telemóvel e carregue em &quot;Reenviar&quot;). Quando
        há mensagens por tratar, aparece um número ao lado de Mensagens no menu.
      </Ajuda>
    </div>
  )
}
