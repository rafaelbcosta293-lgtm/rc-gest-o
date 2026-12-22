import SeparadoresAdmin from '@/components/painel/SeparadoresAdmin'
import { CabecalhoDefinicoes, ListaDefinicoes, LinhaDefinicao, botaoCompacto, campoCompacto } from '@/components/ListaDefinicoes'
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
    <form action={guardarConfigZsgo}>
      <input type="hidden" name="chave" value={chave} />
      <LinhaDefinicao
        rotulo={<label htmlFor={`zsgo-${chave}`}>{label}</label>}
        detalhe={!config.get(chave) ? <span className="font-semibold text-amber-700 dark:text-amber-300">Por preencher</span> : undefined}
      >
        <input id={`zsgo-${chave}`} type="text" name="valor" defaultValue={config.get(chave) ?? ''} className={`${campoCompacto} w-56 font-mono max-sm:flex-1`} />
        <SubmitButton pendingText="…" className={botaoCompacto}>
          Guardar
        </SubmitButton>
      </LinhaDefinicao>
    </form>
  )

  return (
    <div className="definicoes-densas mx-auto max-w-4xl px-4 py-5">
      <CabecalhoDefinicoes titulo="Acessos" separadores={<SeparadoresAdmin grupo="acessos" ativo="protecao" />} />

      {error && <p className="mt-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}
      {ok && !error && <p className="mt-2 rounded-md bg-teal-50 px-3 py-2 text-sm text-teal-700 dark:bg-teal-950 dark:text-teal-300">Guardado.</p>}

      <TituloSeccao cor="vermelho">Passwords de acesso</TituloSeccao>
      <ListaDefinicoes>
        {(
          [
            ['admin', 'Administração'],
            ['coordenacao', 'Coordenação'],
          ] as const
        ).map(([area, rotulo]) => (
          <form key={area} action={guardarSenha}>
            <input type="hidden" name="chave" value={chaveConfigSenha(area)} />
            <LinhaDefinicao rotulo={rotulo} detalhe="Em branco não altera a atual">
              <input type="password" name="senha" placeholder="Nova password" aria-label={`Nova password de ${rotulo}`} autoComplete="new-password" className={`${campoCompacto} w-56 max-sm:flex-1`} />
              <SubmitButton pendingText="…" className={botaoCompacto}>
                Guardar
              </SubmitButton>
            </LinhaDefinicao>
          </form>
        ))}
      </ListaDefinicoes>

      <TituloSeccao cor="vermelho">Computadores autorizados</TituloSeccao>
      <Ajuda className="mt-1">
        Restringe a conta partilhada de cada estúdio a computadores já autorizados aqui — para a password do estúdio não
        servir para entrar fora dele (ex.: em casa). Autoriza primeiro todos os computadores desse estúdio antes de ativar a
        restrição, para a equipa não ficar de repente sem conseguir entrar.
      </Ajuda>
      <ListaDefinicoes>
        {dispositivos.map(({ slug, ativo, autorizado }) => (
          <LinhaDefinicao
            key={slug}
            rotulo={`Conta de ${NOME_ESTUDIO[slug]}`}
            detalhe={`Restrição ${ativo ? 'ativa' : 'desativada'} · este computador ${autorizado ? 'autorizado' : 'não autorizado'}`}
          >
            <form action={autorizado ? removerAutorizacaoEsteComputadorAction : autorizarEsteComputadorAction}>
              <input type="hidden" name="estudio" value={slug} />
              <SubmitButton pendingText="…" className={botaoCompacto}>
                {autorizado ? 'Tirar este computador' : 'Autorizar este computador'}
              </SubmitButton>
            </form>
            <form action={alternarRestricaoDispositivo} className="flex items-center gap-2">
              <input type="hidden" name="estudio" value={slug} />
              <label className="flex items-center gap-1.5 text-xs text-muted">
                <input type="checkbox" name="ativo" defaultChecked={ativo} className="h-4 w-4 accent-[var(--brand)]" />
                Exigir
              </label>
              <SubmitButton pendingText="…" className={botaoCompacto}>
                Guardar
              </SubmitButton>
            </form>
          </LinhaDefinicao>
        ))}
      </ListaDefinicoes>

      <TituloSeccao cor="roxo">Faturação (ZS Go)</TituloSeccao>
      <Ajuda className="mt-1">
        Os códigos que o ZS Go usa para cada forma de pagamento e para cada artigo. Copia-os do ZS Go tal e qual. Uma fatura
        com um código por preencher fica com &quot;Rever&quot; e não sai em lote.
      </Ajuda>
      <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted">Métodos de pagamento</p>
      <ListaDefinicoes className="!mt-1.5">
        {CHAVES_ZSGO.filter((c) => c.grupo === 'metodos').map((c) => (
          <CampoZsgo key={c.chave} chave={c.chave} label={c.label} />
        ))}
      </ListaDefinicoes>
      <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-muted">Artigos</p>
      <ListaDefinicoes className="!mt-1.5">
        {CHAVES_ZSGO.filter((c) => c.grupo === 'artigos').map((c) => (
          <CampoZsgo key={c.chave} chave={c.chave} label={c.label} />
        ))}
      </ListaDefinicoes>
    </div>
  )
}
