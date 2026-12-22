import SeparadoresAdmin from '@/components/painel/SeparadoresAdmin'
import { CabecalhoDefinicoes, ListaDefinicoes, botaoCompacto } from '@/components/ListaDefinicoes'
import TituloSeccao from '@/components/TituloSeccao'
import { createClient } from '@/lib/supabase/server'
import { getEstudios, filtrarPorEstudio } from '@/lib/data/estudios'
import { EMAIL_GERAL, EMAIL_POR_ESTUDIO } from '@/lib/data/acessos'
import { resolverIdPorEmail } from './dados'
import { definirPasswordEstudio, corrigirAcessoEstudio } from './actions'
import SubmitButton from '@/components/SubmitButton'
import PasswordInput from '@/components/PasswordInput'
import { getSessaoAtual, papeisDaSessao } from '@/lib/data/sessao'
import GestaoEquipa from './GestaoEquipa'
import type { SupabaseClient } from '@supabase/supabase-js'

const MENSAGENS_OK: Record<string, string> = {
  'perfil-criado': 'Perfil de instrutor criado (sem acesso à app).',
  'conta-criada': 'Conta criada — o instrutor já pode entrar com o email e a palavra-passe indicados.',
  guardado: 'Alterações guardadas. As permissões novas aplicam-se no próximo login (ou dentro de uma hora).',
  'acesso-criado': 'Acesso criado — o instrutor já pode entrar na app.',
  'acesso-atualizado': 'Acesso atualizado.',
  'acesso-removido': 'Acesso retirado. O perfil mantém-se.',
  desativado: 'Instrutor desativado.',
  reativado: 'Instrutor reativado — escolhe os estúdios onde trabalha.',
  eliminado: 'Instrutor eliminado. O histórico dele (escalas, horas, férias e ausências) ficou guardado.',
}

type LigacaoEstudio = { estudio_id: number; estudio: { nome: string } | null }

async function acessoAtual(supabase: SupabaseClient, email: string) {
  const idUtilizador = await resolverIdPorEmail(email)
  if (!idUtilizador) {
    return { encontrada: false as const, ligados: [] as { id: number; nome: string }[] }
  }
  const { data, error } = await supabase
    .from('perfis_estudios')
    .select('estudio_id, estudio:estudios!estudio_id(nome)')
    .eq('perfil_id', idUtilizador)
  if (error) {
    throw new Error(error.message)
  }
  const ligados = ((data ?? []) as unknown as LigacaoEstudio[]).map((l) => ({
    id: l.estudio_id,
    nome: l.estudio?.nome ?? '?',
  }))
  return { encontrada: true as const, ligados }
}

export default async function ContasEstudiosPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sucesso?: string; sucessoAcesso?: string; estudio?: string; ok?: string }>
}) {
  const { error, sucesso, sucessoAcesso, estudio: estudioParam, ok } = await searchParams
  const supabase = await createClient()
  const [todosEstudios, sessao] = await Promise.all([getEstudios(supabase), getSessaoAtual()])
  const estudios = filtrarPorEstudio(todosEstudios, estudioParam)
  const { ehAdmin } = papeisDaSessao(sessao)

  // A conta da Coordenação é a mesma para os estúdios todos, por isso
  // aparece sempre, com ou sem filtro de estúdio.
  const idsTodosEstudios = todosEstudios.map((e) => e.id)
  const coordenacao = await acessoAtual(supabase, EMAIL_GERAL)
  const coordenacaoCompleta =
    coordenacao.encontrada && idsTodosEstudios.every((id) => coordenacao.ligados.some((l) => l.id === id))

  const comAcesso = await Promise.all(
    estudios.map(async (estudio) => {
      const email = EMAIL_POR_ESTUDIO[estudio.slug]
      if (!email) return null
      const acesso = await acessoAtual(supabase, email)
      return { estudio, email, acesso }
    })
  )

  return (
    <div className="definicoes-densas mx-auto max-w-4xl px-4 py-5">
      <CabecalhoDefinicoes titulo="Acessos" separadores={<SeparadoresAdmin grupo="acessos" ativo="contas" />} />

      <TituloSeccao cor="vermelho">Contas partilhadas</TituloSeccao>

      {sucesso && (
        <p className="mt-2 rounded-md bg-teal-50 px-3 py-2 text-sm text-teal-700 dark:bg-teal-950 dark:text-teal-300">
          {sucesso === 'criada'
            ? 'Conta criada — já dá para entrar com esse email e a palavra-passe que escreveste.'
            : 'Palavra-passe atualizada — já dá para entrar com ela.'}
        </p>
      )}
      {sucessoAcesso && (
        <p className="mt-2 rounded-md bg-teal-50 px-3 py-2 text-sm text-teal-700 dark:bg-teal-950 dark:text-teal-300">
          Acesso corrigido.
        </p>
      )}
      {ok && MENSAGENS_OK[ok] && (
        <p className="mt-2 rounded-md bg-teal-50 px-3 py-2 text-sm text-teal-700 dark:bg-teal-950 dark:text-teal-300">
          {MENSAGENS_OK[ok]}
        </p>
      )}
      {error && (
        <p className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}

      <ListaDefinicoes>
        <LinhaConta
          nome="Coordenação"
          email={EMAIL_GERAL}
          idBase="coordenacao"
          textoBotao={coordenacao.encontrada ? 'Guardar' : 'Criar conta'}
          estado={
            !coordenacao.encontrada ? (
              <span className="text-red-700 dark:text-red-400">Ainda não existe — defina uma palavra-passe para a criar</span>
            ) : coordenacaoCompleta ? (
              <span className="text-teal-700 dark:text-teal-400">✓ Coordenação e {coordenacao.ligados.map((l) => l.nome).join(' + ')}</span>
            ) : (
              <span className="text-amber-700 dark:text-amber-400">Não está ligada a todos os estúdios — guarde a palavra-passe outra vez</span>
            )
          }
        />
        {comAcesso.map((item) => {
          if (!item) return null
          const { estudio, email, acesso } = item
          const correto = acesso.encontrada && acesso.ligados.length === 1 && acesso.ligados[0].id === estudio.id
          return (
            <LinhaConta
              key={estudio.id}
              nome={estudio.nome}
              email={email}
              idBase={estudio.slug}
              textoBotao={acesso.encontrada ? 'Guardar' : 'Criar conta'}
              estado={
                !acesso.encontrada ? (
                  <span className="text-red-700 dark:text-red-400">Ainda não existe — defina uma palavra-passe para a criar</span>
                ) : correto ? (
                  <span className="text-teal-700 dark:text-teal-400">✓ Ligada só a {estudio.nome}</span>
                ) : (
                  <span className="text-amber-700 dark:text-amber-400">
                    {acesso.ligados.length === 0
                      ? 'Não está ligada a nenhum estúdio'
                      : `Ligada a: ${acesso.ligados.map((l) => l.nome).join(', ')} (devia ser só ${estudio.nome})`}
                  </span>
                )
              }
              extra={
                acesso.encontrada && !correto ? (
                  <form action={corrigirAcessoEstudio}>
                    <input type="hidden" name="email" value={email} />
                    <input type="hidden" name="estudio_id" value={estudio.id} />
                    <SubmitButton
                      pendingText="A corrigir…"
                      className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300"
                    >
                      Ligar só a {estudio.nome}
                    </SubmitButton>
                  </form>
                ) : undefined
              }
            />
          )
        })}
      </ListaDefinicoes>

      {ehAdmin && <GestaoEquipa estudios={todosEstudios.map((e) => ({ id: e.id, nome: e.nome }))} />}
    </div>
  )
}

// Uma conta partilhada numa linha: nome, email e estado; a mudança de
// palavra-passe abre por baixo só quando se carrega em "Mudar".
function LinhaConta({
  nome,
  email,
  idBase,
  estado,
  extra,
  textoBotao,
}: {
  nome: string
  email: string
  idBase: string
  estado: React.ReactNode
  extra?: React.ReactNode
  textoBotao: string
}) {
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 hover:bg-brand/[.04] [&::-webkit-details-marker]:hidden">
        <div className="min-w-0 flex-1 basis-56">
          <p className="text-sm font-medium text-foreground">
            {nome} <span className="ml-1 font-mono text-xs font-normal text-muted">{email}</span>
          </p>
          <p className="text-xs">{estado}</p>
        </div>
        {extra}
        <span className={botaoCompacto}>
          <span className="group-open:hidden">Mudar palavra-passe</span>
          <span className="hidden group-open:inline">Fechar</span>
        </span>
      </summary>
      <form action={definirPasswordEstudio} className="grid gap-3 border-t border-border-subtle bg-black/[.02] px-3 py-1.5 sm:grid-cols-[1fr_1fr_auto] sm:items-end dark:bg-white/[.02]">
        <input type="hidden" name="email" value={email} />
        <PasswordInput id={`password-${idBase}`} name="password" label="Nova palavra-passe" autoComplete="new-password" minLength={6} />
        <PasswordInput id={`confirmPassword-${idBase}`} name="confirmPassword" label="Confirmar" autoComplete="new-password" minLength={6} />
        <SubmitButton pendingText="A guardar…" className="rounded-full bg-brand px-4 py-2 text-sm font-bold text-black hover:bg-brand-strong">
          {textoBotao}
        </SubmitButton>
      </form>
    </details>
  )
}
