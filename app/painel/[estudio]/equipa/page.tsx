import Link from '@/components/LinkRapido'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug } from '@/lib/data/estudios'
import { getSessaoAtual, papeisDaSessao } from '@/lib/data/sessao'
import { idsContasPartilhadas } from '@/lib/data/contasPartilhadas'
import { alternarAcesso, eliminarDaEquipa, mudarPapel } from './actions'
import ConfirmarAcao from '@/components/ConfirmarAcao'
import SubmitButton from '@/components/SubmitButton'
import type { Papel } from '@/lib/supabase/database.types'

const PAPEIS: Papel[] = ['admin', 'studio_manager', 'master_trainer', 'comercial', 'pt']

export default async function EquipaPage({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string }>
  searchParams: Promise<{ error?: string; ok?: string }>
}) {
  const { estudio: slug } = await params
  const { error, ok } = await searchParams
  const supabase = await createClient()

  const [estudio, { data: perfis }, sessao, partilhadas] = await Promise.all([
    getEstudioPorSlug(supabase, slug),
    supabase.from('perfis').select('id, nome, papel, ativo').is('eliminado_em', null).order('nome'),
    getSessaoAtual(),
    idsContasPartilhadas(),
  ])
  // Só a administração elimina — e nunca as contas do negócio nem a própria.
  const { ehAdmin } = papeisDaSessao(sessao)
  const podeEliminar = (id: string) => ehAdmin && id !== sessao.userId && !partilhadas.has(id)
  if (!estudio) {
    notFound()
  }

  const [{ data: acessos }, { data: todosAcessos }] = await Promise.all([
    supabase.from('perfis_estudios').select('perfil_id').eq('estudio_id', estudio.id),
    supabase.from('perfis_estudios').select('perfil_id'),
  ])

  const idsComAcesso = new Set((acessos ?? []).map((a) => a.perfil_id))
  const idsComAlgumAcesso = new Set((todosAcessos ?? []).map((a) => a.perfil_id))

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8">
      <h1 className="mt-3 text-[26px] font-semibold tracking-[-0.022em] sm:text-[28px] text-foreground">
        Equipa — {estudio.nome}
      </h1>
      

      <Link
        href={`/painel/${slug}/equipa/operacional`}
        className="mt-3 inline-block rounded-full border border-border-strong bg-surface px-4 py-2 text-sm font-bold hover:bg-foreground/[.08]"
      >
        Painel operacional
      </Link>

      {error && (
        <p role="alert" className="mt-4 aviso aviso-erro">
          {error}
        </p>
      )}

      {ok === 'eliminado' && (
        <p role="status" className="mt-4 aviso aviso-sucesso">Instrutor eliminado. O histórico dele (escalas, horas, férias e ausências) ficou guardado.</p>
      )}

      <div className="mt-6 flex flex-col gap-2">
        {(perfis ?? []).map((p) => {
          const temAcesso = idsComAcesso.has(p.id)
          const porAprovar = !idsComAlgumAcesso.has(p.id)
          return (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface shadow-card p-3"
            >
              <div>
                <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                  {p.nome}
                  {porAprovar && (
                    <span className="etiqueta etiqueta-atencao">
                      Por aprovar
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted">{!p.ativo && 'inativo'}</p>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <form action={mudarPapel} className="flex items-center gap-1">
                  <input type="hidden" name="estudio_slug" value={slug} />
                  <input type="hidden" name="perfil_id" value={p.id} />
                  <select
                    name="papel"
                    defaultValue={p.papel}
                    aria-label={`Papel de ${p.nome}`}
                    className="campo campo-denso w-auto"
                  >
                    {PAPEIS.map((papel) => (
                      <option key={papel} value={papel}>
                        {papel}
                      </option>
                    ))}
                  </select>
                  <SubmitButton
                    pendingText="A guardar…"
                    className="botao botao-secundario botao-pequeno"
                  >
                    Guardar
                  </SubmitButton>
                </form>
                <form action={alternarAcesso}>
                  <input type="hidden" name="estudio_slug" value={slug} />
                  <input type="hidden" name="estudio_id" value={estudio.id} />
                  <input type="hidden" name="perfil_id" value={p.id} />
                  <input type="hidden" name="tem_acesso" value={temAcesso ? '1' : '0'} />
                  <SubmitButton
                    pendingText="A atualizar…"
                    className={`botao botao-pequeno ${temAcesso ? 'botao-secundario' : 'botao-primario'}`}
                  >
                    {temAcesso ? 'Remover acesso' : 'Dar acesso'}
                  </SubmitButton>
                </form>
                {podeEliminar(p.id) && (
                  <ConfirmarAcao
                    action={eliminarDaEquipa}
                    confirmacao={`Eliminar ${p.nome} de vez? Não dá para desfazer.\n\nSai da equipa e a conta de acesso é apagada (deixa de poder entrar e o email fica livre). As escalas passadas, o registo de horas, as férias e as ausências ficam guardados no histórico.\n\nSe só queres que deixe de entrar neste estúdio, usa "Remover acesso".`}
                  >
                    <input type="hidden" name="estudio_slug" value={slug} />
                    <input type="hidden" name="perfil_id" value={p.id} />
                    <button
                      type="submit"
                      className="botao botao-perigo-suave botao-pequeno"
                    >
                      Eliminar de vez
                    </button>
                  </ConfirmarAcao>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {(perfis ?? []).length === 0 && (
        <div className="vazio mt-6">
          Ainda não há ninguém registado.
        </div>
      )}
    </div>
  )
}
