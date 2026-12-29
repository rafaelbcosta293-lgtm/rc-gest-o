import Link from '@/components/LinkRapido'
import { ArrowLeft, ExternalLink, Tablet } from 'lucide-react'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug } from '@/lib/data/estudios'
import { getSessaoAtual, papeisDaSessao } from '@/lib/data/sessao'
import CopiarTexto from '@/components/CopiarTexto'
import ConfirmarAcao from '@/components/ConfirmarAcao'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { slugEstudioDoEmailPartilhado } from '@/lib/data/acessos'
import { dispositivoAutorizado } from '@/lib/data/dispositivo'
import { createAdminClient } from '@/lib/supabase/admin'
import { criarPostoCheckin, desativarPostoCheckin } from './actions'

type Posto = { id: string; nome: string; token: string; criado_em: string }

export default async function TabletCheckinPage({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string }>
  searchParams: Promise<{ error?: string }>
}) {
  const { estudio: slug } = await params
  const { error } = await searchParams
  const supabase = await createClient()
  const [estudio, sessao] = await Promise.all([getEstudioPorSlug(supabase, slug), getSessaoAtual()])
  if (!estudio) notFound()
  const { ehGestao } = papeisDaSessao(sessao)

  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? ''
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https')
  const base = `${proto}://${host}`

  const hoje = hojeEmLisboa()
  const [{ data: postosData }, { data: checkinsHoje }] = await Promise.all([
    ehGestao
      ? supabase.from('checkin_postos').select('id, nome, token, criado_em').eq('estudio_id', estudio.id).is('revogado_em', null).order('criado_em')
      : Promise.resolve({ data: [] as Posto[] }),
    supabase
      .from('presencas')
      .select('id, cliente:clientes!inner(estudio_id)')
      .eq('origem', 'checkin')
      .eq('data', hoje)
      .eq('cliente.estudio_id', estudio.id),
  ])

  const postos = (postosData ?? []) as Posto[]

  // A conta do próprio estúdio, num equipamento que o dono autorizou
  // (Administração → Acessos), abre o check-in com um botão, sem precisar
  // do link. Essa conta não lê a tabela dos links (só a gestão), por isso
  // o link vem do servidor, e só depois destas duas verificações.
  let linkDoEstudio: string | null = null
  let equipamentoAutorizado = false
  const contaDoEstudio = !ehGestao && slugEstudioDoEmailPartilhado(sessao.email) === slug
  if (contaDoEstudio) {
    equipamentoAutorizado = await dispositivoAutorizado(slug)
    if (equipamentoAutorizado) {
      const { data } = await createAdminClient()
        .from('checkin_postos')
        .select('token')
        .eq('estudio_id', estudio.id)
        .is('revogado_em', null)
        .order('criado_em')
        .limit(1)
        .maybeSingle()
      if (data?.token) linkDoEstudio = `/checkin/${data.token}`
    }
  }

  return (
    // "data-sem-ponte": os botões do tablet ficam com o aspeto de antes.
    <div data-sem-ponte className="mx-auto max-w-3xl px-4 py-6 sm:py-8">
      <Link href={`/painel/${slug}/presencas`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Presenças
      </Link>
      <h1 className="mt-3 flex items-center gap-2 text-[26px] leading-tight font-semibold tracking-[-0.022em] sm:text-[28px] text-foreground">
        <Tablet className="h-7 w-7" /> Tablet de check-in
      </h1>
      <p className="mt-1 text-sm text-muted">
        {estudio.nome} · Hoje:{' '}
        <strong className="text-foreground">{(checkinsHoje ?? []).length}</strong> check-in{(checkinsHoje ?? []).length === 1 ? '' : 's'}.
      </p>

      {error && <p role="alert" className="aviso aviso-erro mt-4">{error}</p>}

      {contaDoEstudio ? (
        linkDoEstudio ? (
          <section className="mt-6 rounded-xl border border-border-subtle bg-surface p-5 shadow-card">
            <a href={linkDoEstudio} className="botao botao-primario w-full py-4 text-base sm:w-auto sm:px-8">
              <Tablet className="h-5 w-5" /> Abrir o check-in
            </a>
            <p className="mt-3 text-sm text-muted">
              Depois de abrir, prenda o ecrã nessa página (Android: &quot;Fixar app&quot;; iPad: &quot;Acesso guiado&quot;) para os clientes
              não chegarem à app da equipa.
            </p>
          </section>
        ) : (
          <p className="mt-6 rounded-xl border border-border-subtle bg-surface p-4 text-sm text-muted">
            {equipamentoAutorizado
              ? 'Ainda não há link do tablet neste estúdio. Peça à gestão para o criar.'
              : 'Este equipamento não está autorizado para o estúdio. A autorização faz-se em Administração → Acessos.'}
          </p>
        )
      ) : !ehGestao ? (
        <p className="mt-6 rounded-xl border border-border-subtle bg-surface p-4 text-sm text-muted">
          Só a gestão pode criar ou ver o link do tablet.
        </p>
      ) : (
        <>
          <section className="mt-6 space-y-3">
            {postos.length === 0 && (
              <p className="vazio">
                Ainda não há nenhum tablet configurado neste estúdio.
              </p>
            )}
            {postos.map((p) => {
              const url = `${base}/checkin/${p.token}`
              return (
                <div key={p.id} className="rounded-xl border border-border-subtle bg-surface p-4 shadow-card">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-foreground">{p.nome}</p>
                    <ConfirmarAcao
                      action={desativarPostoCheckin}
                      confirmacao="Desativar este link? O tablet deixa de conseguir registar presenças até lhe pôr um link novo."
                    >
                      <input type="hidden" name="estudio_slug" value={slug} />
                      <input type="hidden" name="id" value={p.id} />
                      <button type="submit" className="botao botao-perigo-suave botao-pequeno">
                        Desativar link
                      </button>
                    </ConfirmarAcao>
                  </div>
                  <p className="mt-2 break-all rounded-lg bg-background px-3 py-2 font-mono text-xs text-muted">{url}</p>
                  <div className="mt-2 flex flex-wrap gap-3 text-sm">
                    <CopiarTexto texto={url} rotulo="Copiar link" className="font-semibold text-foreground underline decoration-brand decoration-2 underline-offset-2" />
                    <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-foreground underline decoration-brand decoration-2 underline-offset-2">
                      Abrir <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              )
            })}
            {postos.length === 0 && (
              <form action={criarPostoCheckin}>
                <input type="hidden" name="estudio_slug" value={slug} />
                <button type="submit" className="botao botao-principal">
                  Criar link do tablet
                </button>
              </form>
            )}
          </section>

          {/* Recolhido: só se lê uma vez, ao montar o tablet. */}
          <details className="abre-suave mt-8 rounded-xl border border-border-subtle bg-surface p-4 text-sm text-foreground shadow-card">
            <summary className="cursor-pointer font-semibold">Como pôr o tablet a funcionar</summary>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-muted">
              <li>
                No tablet, abra o link acima <strong className="text-foreground">num separador anónimo</strong> (Chrome: menu ⋮ → &quot;Novo
                separador anónimo&quot;) ou noutro browser onde a conta do estúdio <strong className="text-foreground">não</strong> tenha sessão
                iniciada. Assim os clientes nunca chegam à app da equipa.
              </li>
              <li>
                Prenda o ecrã nessa página:
                <ul className="mt-1 list-disc space-y-1 pl-5">
                  <li>
                    <strong className="text-foreground">Android</strong>: Definições → Segurança → &quot;Fixar app&quot; (ou &quot;Afixar
                    ecrã&quot;); depois, em Apps recentes, toque no ícone do browser → &quot;Fixar&quot;. Para sair, mantenha premidos Voltar
                    + Apps recentes (pede o PIN do tablet).
                  </li>
                  <li>
                    <strong className="text-foreground">iPad</strong>: Definições → Acessibilidade → &quot;Acesso guiado&quot; → ativar e
                    definir um código; na página, carregue 3 vezes no botão lateral/início → Iniciar.
                  </li>
                </ul>
              </li>
              <li>A página mostra só um teclado numérico — nunca nomes nem dados de clientes.</li>
              <li>
                Se a mensalidade não estiver em dia, a presença não fica registada: o tablet diz a data em que expirou e pede para aguardar
                pelo instrutor, e aparece um aviso no topo da app do estúdio até o pagamento ser registado. Depois de registado o pagamento,
                o cliente volta a fazer o check-in e já fica registado.
              </li>
              <li>
                Aceita o número de quem tem um treino ou aula marcados <strong className="text-foreground">de 30 min antes do início até 30 min depois do fim</strong>
                . Escreve-se só a parte dos números (ex.: F26345 → 26345).
              </li>
              <li>Se o link for parar a quem não devia, carregue em &quot;Desativar link&quot; e crie um novo.</li>
            </ol>
          </details>
        </>
      )}
    </div>
  )
}
