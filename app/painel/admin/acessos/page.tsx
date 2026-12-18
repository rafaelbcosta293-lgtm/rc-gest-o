import Link from '@/components/LinkRapido'
import { ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { areaBloqueada, chaveConfigSenha } from '@/lib/data/gate'
import { ESTUDIOS_COM_CONTA_PARTILHADA, chaveAtivoDispositivo, dispositivoAutorizado } from '@/lib/data/dispositivo'
import { CHAVES_ZSGO } from '@/lib/data/configZsgo'
import { desbloquearAdmin } from '../actions'
import {
  guardarConfigZsgo,
  guardarSenha,
  alternarRestricaoDispositivo,
  autorizarEsteComputadorAction,
  removerAutorizacaoEsteComputadorAction,
} from './actions'
import PortaSenha from '@/components/PortaSenha'
import SubmitButton from '@/components/SubmitButton'
import TituloSeccao from '@/components/TituloSeccao'
import Ajuda from '@/components/Ajuda'

const inputCls = 'rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-brand'
const botaoCls = 'rounded-full border border-border-strong px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-brand/[.08]'
const NOME_ESTUDIO: Record<string, string> = { fatima: 'Fátima', leiria: 'Leiria' }

// Acessos e faturação: as definições delicadas, numa página à parte dos
// Serviços / Produtos (pedido do Rafael, 18 de dezembro de 2026): as
// passwords de Administração e Coordenação, os computadores autorizados
// das contas dos estúdios e a ligação ao ZS Go (métodos e artigos).
export default async function AcessosPage({ searchParams }: { searchParams: Promise<{ error?: string; erroSenha?: string; ok?: string }> }) {
  const { error, erroSenha, ok } = await searchParams
  const supabase = await createClient()

  if (await areaBloqueada(supabase, 'admin')) {
    return <PortaSenha titulo="Administração" destino="/painel/admin/acessos" action={desbloquearAdmin} erro={erroSenha} />
  }

  const { data: configData, error: erroConfig } = await supabase
    .from('config')
    .select('chave, valor')
    .or(`chave.like.zsgo_%,${ESTUDIOS_COM_CONTA_PARTILHADA.map((s) => `chave.eq.${chaveAtivoDispositivo(s)}`).join(',')}`)
  if (erroConfig) throw new Error(erroConfig.message)
  const config = new Map((configData ?? []).map((c) => [c.chave as string, (c.valor as string | null) ?? '']))

  const dispositivos = await Promise.all(
    ESTUDIOS_COM_CONTA_PARTILHADA.map(async (slug) => ({
      slug,
      ativo: !!config.get(chaveAtivoDispositivo(slug)!),
      autorizado: await dispositivoAutorizado(slug),
    }))
  )

  const CampoZsgo = ({ chave, label }: { chave: string; label: string }) => (
    <form action={guardarConfigZsgo} className="flex flex-col gap-1.5 rounded-xl border border-border-subtle bg-surface p-3">
      <input type="hidden" name="chave" value={chave} />
      <label htmlFor={`zsgo-${chave}`} className="text-xs font-medium text-muted">
        {label}
        {!config.get(chave) && <span className="ml-1.5 font-semibold text-amber-700 dark:text-amber-300">· por preencher</span>}
      </label>
      <div className="flex items-end gap-2">
        <input id={`zsgo-${chave}`} type="text" name="valor" defaultValue={config.get(chave) ?? ''} className={`${inputCls} min-w-0 flex-1 font-mono`} />
        <SubmitButton pendingText="…" className={botaoCls}>
          Guardar
        </SubmitButton>
      </div>
    </form>
  )

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Link href="/painel/admin" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Administração
      </Link>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground">Acessos e faturação</h1>

      {error && <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}
      {ok && !error && <p className="mt-4 rounded-md bg-teal-50 px-3 py-2 text-sm text-teal-700 dark:bg-teal-950 dark:text-teal-300">Guardado.</p>}

      <TituloSeccao cor="vermelho">Passwords de acesso</TituloSeccao>
      <p className="mt-2 text-xs text-muted">Em branco não altera a password atual.</p>
      <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {(
          [
            ['admin', 'Password de Administração'],
            ['coordenacao', 'Password de Coordenação'],
          ] as const
        ).map(([area, rotulo]) => (
          <form key={area} action={guardarSenha} className="flex flex-col gap-1.5 rounded-xl border border-border-subtle bg-surface p-3">
            <input type="hidden" name="chave" value={chaveConfigSenha(area)} />
            <label className="text-xs font-medium text-muted">{rotulo}</label>
            <div className="flex items-end gap-2">
              <input type="password" name="senha" placeholder="Nova password" autoComplete="new-password" className={`${inputCls} flex-1`} />
              <SubmitButton pendingText="…" className={botaoCls}>
                Guardar
              </SubmitButton>
            </div>
          </form>
        ))}
      </div>

      <TituloSeccao cor="vermelho">Computadores autorizados (contas de Fátima/Leiria)</TituloSeccao>
      <Ajuda className="mt-2">
        Restringe a conta partilhada de cada estúdio a computadores já autorizados aqui — para a password do estúdio não
        servir para entrar fora dele (ex.: em casa). Autoriza primeiro todos os computadores desse estúdio antes de ativar a
        restrição, para a equipa não ficar de repente sem conseguir entrar.
      </Ajuda>
      <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {dispositivos.map(({ slug, ativo, autorizado }) => (
          <div key={slug} className="flex flex-col gap-2 rounded-xl border border-border-subtle bg-surface p-3">
            <span className="text-xs font-medium text-muted">{NOME_ESTUDIO[slug]}</span>
            <p className="text-xs text-muted">
              Restrição: <strong>{ativo ? 'ativa' : 'desativada'}</strong> · Este computador: <strong>{autorizado ? 'autorizado' : 'não autorizado'}</strong>
            </p>
            <form action={autorizado ? removerAutorizacaoEsteComputadorAction : autorizarEsteComputadorAction}>
              <input type="hidden" name="estudio" value={slug} />
              <SubmitButton pendingText="…" className={botaoCls}>
                {autorizado ? 'Remover autorização deste computador' : 'Autorizar este computador'}
              </SubmitButton>
            </form>
            <form action={alternarRestricaoDispositivo} className="flex items-center gap-2">
              <input type="hidden" name="estudio" value={slug} />
              <label className="flex flex-1 items-center gap-1.5 text-xs text-muted">
                <input type="checkbox" name="ativo" defaultChecked={ativo} />
                Exigir computador autorizado para esta conta
              </label>
              <SubmitButton pendingText="…" className={botaoCls}>
                Guardar
              </SubmitButton>
            </form>
          </div>
        ))}
      </div>

      <TituloSeccao cor="roxo">Faturação (ZS Go)</TituloSeccao>
      <Ajuda className="mt-2">
        Os códigos que o ZS Go usa para cada forma de pagamento e para cada artigo. Copia-os do ZS Go tal e qual. Uma fatura
        com um código por preencher fica com &quot;Rever&quot; e não sai em lote.
      </Ajuda>
      <p className="mt-3 text-sm font-semibold text-foreground">Métodos de pagamento</p>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {CHAVES_ZSGO.filter((c) => c.grupo === 'metodos').map((c) => (
          <CampoZsgo key={c.chave} chave={c.chave} label={c.label} />
        ))}
      </div>
      <p className="mt-4 text-sm font-semibold text-foreground">Artigos</p>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {CHAVES_ZSGO.filter((c) => c.grupo === 'artigos').map((c) => (
          <CampoZsgo key={c.chave} chave={c.chave} label={c.label} />
        ))}
      </div>
    </div>
  )
}
