import Link from '@/components/LinkRapido'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug, getEquipaDoEstudio } from '@/lib/data/estudios'
import { ehContaFixa } from '@/lib/data/acessos'
import { TEXTO_CHECKLIST, itensEmFalta } from '@/lib/data/checklistPadrao'
import ConfirmarAcao from '@/components/ConfirmarAcao'
import { getSessaoAtual, papeisDaSessao } from '@/lib/data/sessao'
import { fmt } from '@/lib/data/presencas'
import { iniciarChecklist, criarItemModelo, atualizarItemModelo, removerItemModelo, aplicarChecklistPadrao } from './actions'
import SubmitButton from '@/components/SubmitButton'
import Ajuda from '@/components/Ajuda'
import ItemModeloForm from './ItemModeloForm'
import type { ChecklistModelo, TipoOperacao } from '@/lib/supabase/database.types'
import { hojeEmLisboa } from '@/lib/data/hoje'

const TIPOS: TipoOperacao[] = ['Abertura', 'Fecho']

type RegistoResumo = {
  id: string
  tipo: TipoOperacao
  data: string
  hora: string
  concluidos: number
  total: number
  pt: { nome: string } | null
}

export default async function ChecklistPage({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string }>
  searchParams: Promise<{ error?: string; ok?: string; registado?: string }>
}) {
  const { estudio: slug } = await params
  const { error, ok, registado } = await searchParams
  const hoje = hojeEmLisboa()

  const supabase = await createClient()
  const [estudio, sessao] = await Promise.all([getEstudioPorSlug(supabase, slug), getSessaoAtual()])
  if (!estudio) {
    notFound()
  }
  const { ehGestao } = papeisDaSessao(sessao)

  const [
    { data: deHoje, error: erroHoje },
    { data: recentes, error: erroRecentes },
    { data: modeloData, error: erroModelo },
    { data: fechoCaixaHoje, error: erroFechoCaixaHoje },
  ] = await Promise.all([
    supabase
      .from('checklist_registos')
      .select('id, tipo, data, hora, concluidos, total, pt:perfis!pt_id(nome)')
      .eq('estudio_id', estudio.id)
      .eq('data', hoje),
    supabase
      .from('checklist_registos')
      .select('id, tipo, data, hora, concluidos, total, pt:perfis!pt_id(nome)')
      .eq('estudio_id', estudio.id)
      .lt('data', hoje)
      .order('data', { ascending: false })
      .order('hora', { ascending: false })
      .limit(6),
    supabase.from('checklist_modelo').select('*').eq('ativo', true).order('ordem'),
    supabase.from('fechos_caixa').select('id').eq('estudio_id', estudio.id).eq('data', hoje).maybeSingle(),
  ])
  const equipa = await getEquipaDoEstudio(supabase, estudio.id)
  // Numa conta pessoal o responsável já vem escolhido (é a própria pessoa).
  const responsavelOmissao = !ehContaFixa(sessao.email) && equipa.some((p) => p.id === sessao.userId) ? sessao.userId! : ''

  if (erroHoje || erroRecentes || erroModelo || erroFechoCaixaHoje) {
    throw new Error((erroHoje ?? erroRecentes ?? erroModelo ?? erroFechoCaixaHoje)!.message)
  }

  const registosHoje = (deHoje ?? []) as unknown as RegistoResumo[]
  const modelo = (modeloData ?? []) as ChecklistModelo[]
  const historico = (recentes ?? []) as unknown as RegistoResumo[]
  const emFalta = TIPOS.reduce((s, t) => s + itensEmFalta(t, modelo.filter((m) => m.tipo === t)).length, 0)
  const fechoCaixaFeitoHoje = fechoCaixaHoje != null

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8">

      <h1 className="mt-3 text-[26px] leading-tight font-semibold tracking-[-0.022em] sm:text-[28px] text-foreground">
        Abertura / Fecho
      </h1>
      <p className="mt-1 text-sm text-muted">{estudio.nome}</p>
      <Ajuda className="mt-1">Checklist diária do estúdio. {TEXTO_CHECKLIST.Abertura.nota.split('.')[0]}.</Ajuda>

      {registado && (
        <p role="status" className="aviso aviso-sucesso mt-4">
          {registado} registad{registado === 'Abertura' ? 'a' : 'o'}. Obrigado!
        </p>
      )}
      {ok !== undefined && (
        <p role="status" className="aviso aviso-sucesso mt-4">
          {ok === '0' ? 'A checklist já tinha todos os itens do formulário.' : `Checklist atualizada: ${ok} itens acrescentados.`}
        </p>
      )}
      {error && (
        <p role="alert" className="aviso aviso-erro mt-4">
          {error}
        </p>
      )}

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {TIPOS.map((tipo) => {
          const registo = registosHoje.find((r) => r.tipo === tipo)
          return (
            <div
              key={tipo}
              className="rounded-2xl border border-border-subtle bg-surface shadow-card p-4"
            >
              <h2 className="font-semibold text-foreground">{tipo}</h2>
              {registo ? (
                <>
                  <p className="mt-1 text-sm text-muted">
                    {registo.concluidos} de {registo.total} feitos · {registo.hora.slice(0, 5)}
                    {registo.pt?.nome ? ` · ${registo.pt.nome.trim()}` : ''}
                  </p>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-foreground/[.06]">
                    <div
                      className={`rc-cresce-x h-full rounded-full ${registo.total && registo.concluidos >= registo.total ? 'bg-sucesso-cheio' : 'bg-brand'}`}
                      style={{
                        width: `${registo.total ? Math.round((registo.concluidos / registo.total) * 100) : 0}%`,
                      }}
                    />
                  </div>
                  <Link
                    href={`/painel/${slug}/checklist/${registo.id}`}
                    className="botao botao-principal mt-3"
                  >
                    {registo.concluidos >= registo.total ? 'Ver checklist' : 'Continuar'}
                  </Link>
                </>
              ) : (
                <form action={iniciarChecklist} className="mt-3">
                  <input type="hidden" name="estudio_slug" value={slug} />
                  <input type="hidden" name="estudio_id" value={estudio.id} />
                  <input type="hidden" name="tipo" value={tipo} />
                  <label className="mb-3 block text-xs font-medium text-muted">
                    Responsável
                    <select
                      name="responsavel_id"
                      required
                      defaultValue={responsavelOmissao}
                      className="mt-1 block w-full rounded-md border border-border-subtle bg-background px-2 py-1.5 text-sm text-foreground"
                    >
                      <option value="" disabled>
                        Quem está a fazer?
                      </option>
                      {equipa.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nome.trim()}
                        </option>
                      ))}
                    </select>
                  </label>
                  <SubmitButton
                    pendingText="A iniciar…"
                    className="botao botao-secundario"
                  >
                    Iniciar {tipo.toLowerCase()}
                  </SubmitButton>
                </form>
              )}
              {/* O fecho de caixa faz parte do fecho do dia (23 dez 2026):
                  deixou de ter cartão à parte. */}
              {tipo === 'Fecho' && (
                <div className="mt-4 flex items-center justify-between gap-3 border-t border-border-subtle pt-3">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Fecho de caixa</p>
                    <p className="text-xs text-muted">{fechoCaixaFeitoHoje ? 'Já registado hoje' : 'Ainda não registado hoje'}</p>
                  </div>
                  <Link
                    href={`/painel/${slug}/fecho-caixa`}
                    className={
                      fechoCaixaFeitoHoje
                        ? 'botao botao-secundario shrink-0'
                        : 'botao botao-principal shrink-0'
                    }
                  >
                    {fechoCaixaFeitoHoje ? 'Ver' : 'Registar'}
                  </Link>
                </div>
              )}
            </div>
          )
        })}

      </div>

      <h2 className="mt-8 text-xs font-semibold uppercase tracking-wider text-muted">
        Histórico recente
      </h2>
      {historico.length === 0 && (
        <div className="vazio mt-3">
          Ainda não há checklists de dias anteriores.
        </div>
      )}
      <div className="mt-3 flex flex-col gap-2">
        {historico.map((r) => (
          <Link
            key={r.id}
            href={`/painel/${slug}/checklist/${r.id}`}
            className="flex items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface shadow-card p-3 text-sm"
          >
            <span>
              {fmt(r.data)} · {r.tipo}
              {r.pt?.nome ? <span className="text-muted"> · {r.pt.nome.trim()}</span> : null}
            </span>
            <span className="text-xs text-muted">
              {r.concluidos} de {r.total} feitos
            </span>
          </Link>
        ))}
      </div>

      {ehGestao && (
        <details className="abre-suave mt-8 rounded-xl border border-border-subtle">
          <summary className="flex cursor-pointer items-center gap-1.5 p-4 text-xs font-semibold uppercase tracking-wider text-muted">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-nogueira" />
            Editar checklist
          </summary>
          <div className="flex flex-col gap-6 border-t border-border-subtle p-4">
            <p className="text-xs text-muted">Só muda as próximas checklists.</p>
            <div className="rounded-xl border border-border-subtle p-3">
              <p className="text-sm font-semibold text-foreground">Checklist oficial (formulário de Abertura/Fecho)</p>
              <p className="mt-0.5 text-xs text-muted">
                {emFalta > 0
                  ? `Faltam ${emFalta} itens do formulário nesta checklist.`
                  : 'Esta checklist já tem todos os itens do formulário.'}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {emFalta > 0 && (
                  <form action={aplicarChecklistPadrao}>
                    <input type="hidden" name="estudio_slug" value={slug} />
                    <input type="hidden" name="modo" value="acrescentar" />
                    <SubmitButton pendingText="A acrescentar…" className="botao botao-principal botao-pequeno">
                      Acrescentar os {emFalta} itens em falta
                    </SubmitButton>
                  </form>
                )}
                <ConfirmarAcao
                  action={aplicarChecklistPadrao}
                  confirmacao="Substituir a checklist atual pela do formulário? Os itens atuais que não estão no formulário deixam de aparecer nas próximas checklists."
                >
                  <input type="hidden" name="estudio_slug" value={slug} />
                  <input type="hidden" name="modo" value="substituir" />
                  <button type="submit" className="botao botao-secundario botao-pequeno">
                    Usar só a checklist do formulário
                  </button>
                </ConfirmarAcao>
              </div>
            </div>
            {TIPOS.map((tipo) => {
              const itens = modelo.filter((m) => m.tipo === tipo)
              return (
                <div key={tipo}>
                  <h3 className="text-sm font-semibold text-foreground">{tipo}</h3>
                  <div className="mt-2 flex flex-col gap-1.5">
                    {itens.map((m) => (
                      <ItemModeloForm
                        key={m.id}
                        estudioSlug={slug}
                        item={m}
                        atualizar={atualizarItemModelo}
                        remover={removerItemModelo}
                      />
                    ))}
                    {itens.length === 0 && (
                      <p className="text-xs text-muted">Sem itens ainda.</p>
                    )}
                  </div>
                  <form
                    action={criarItemModelo}
                    className="mt-2 flex flex-wrap items-center gap-1.5 rounded-md border border-dashed border-border-strong p-2"
                  >
                    <input type="hidden" name="estudio_slug" value={slug} />
                    <input type="hidden" name="tipo" value={tipo} />
                    <input
                      name="secao"
                      placeholder="Secção"
                      defaultValue="Geral"
                      className="campo campo-denso w-28"
                    />
                    <input
                      name="item"
                      required
                      placeholder="Novo item…"
                      className="campo campo-denso min-w-[160px] flex-1"
                    />
                    <SubmitButton
                      pendingText="…"
                      className="botao botao-principal botao-pequeno"
                    >
                      + Item
                    </SubmitButton>
                  </form>
                </div>
              )
            })}
          </div>
        </details>
      )}
    </div>
  )
}
