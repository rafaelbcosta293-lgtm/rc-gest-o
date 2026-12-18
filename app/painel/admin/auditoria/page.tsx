import Link from '@/components/LinkRapido'
import { ArrowLeft } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { areaBloqueada } from '@/lib/data/gate'
import { desbloquearAdmin } from '../actions'
import { diferencasAuditoria } from '@/lib/data/auditoria'
import PortaSenha from '@/components/PortaSenha'
import type { RegistoAuditoria } from '@/lib/supabase/database.types'

const TABELAS = ['pagamentos', 'planos', 'config', 'fechos_caixa'] as const
const NOME_TABELA: Record<string, string> = { fechos_caixa: 'fechos de caixa' }
const COR_ACAO: Record<string, string> = {
  INSERT: 'text-emerald-600 dark:text-emerald-400',
  UPDATE: 'text-amber-700 dark:text-amber-400',
  DELETE: 'text-red-600 dark:text-red-400',
}

export default async function AuditoriaPage({
  searchParams,
}: {
  searchParams: Promise<{ erroSenha?: string; tabela?: string }>
}) {
  const { erroSenha, tabela } = await searchParams

  const supabase = await createClient()

  if (await areaBloqueada(supabase, 'admin')) {
    return (
      <PortaSenha
        titulo="Administração — Auditoria"
        destino="/painel/admin/auditoria"
        action={desbloquearAdmin}
        erro={erroSenha}
      />
    )
  }

  let query = supabase
    .from('auditoria')
    .select('*, perfil:perfis!alterado_por(nome)')
    .order('criado_em', { ascending: false })
    .limit(100)
  if (tabela && (TABELAS as readonly string[]).includes(tabela)) {
    query = query.eq('tabela', tabela)
  }
  const { data, error } = await query
  if (error) throw new Error(error.message)

  const registos = (data ?? []) as unknown as (RegistoAuditoria & { perfil: { nome: string } | null })[]

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Link
        href="/painel/admin"
        className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Administração
      </Link>

      <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground">Registo de auditoria</h1>
      <p className="mt-1 text-sm text-muted">Últimos 100 registos.</p>

      <nav aria-label="Filtrar por tabela" className="barra desliza mt-4 w-fit max-w-full">
        <Link href="/painel/admin/auditoria" aria-current={!tabela ? 'page' : undefined} className="barra-item">
          Todas
        </Link>
        {TABELAS.map((t) => (
          <Link key={t} href={`/painel/admin/auditoria?tabela=${t}`} aria-current={tabela === t ? 'page' : undefined} className="barra-item capitalize">
            {NOME_TABELA[t] ?? t}
          </Link>
        ))}
      </nav>

      <div className="mt-4 flex flex-col gap-2">
        {registos.length === 0 && <p className="text-sm text-muted">Sem registos.</p>}
        {registos.map((r) => {
          const diferencas = diferencasAuditoria(r.dados_antigos, r.dados_novos)
          return (
            <div key={r.id} className="rounded-xl border border-border-subtle bg-surface p-3 text-sm shadow-card">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <span>{new Date(r.criado_em).toLocaleString('pt-PT')}</span>
                <span className={`font-semibold ${COR_ACAO[r.acao] ?? ''}`}>{r.acao}</span>
                <span>· {NOME_TABELA[r.tabela] ?? r.tabela}</span>
                <span>· {r.perfil?.nome ?? 'sistema'}</span>
              </div>
              {diferencas.length > 0 ? (
                <ul className="mt-2 flex flex-col gap-1">
                  {diferencas.map((d) => (
                    <li key={d.campo} className="font-mono text-xs text-foreground">
                      {d.campo}: <span className="text-muted">{JSON.stringify(d.de)}</span> →{' '}
                      {JSON.stringify(d.para)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-muted">
                  {r.acao === 'INSERT' ? 'criado' : r.acao === 'DELETE' ? 'apagado' : 'sem alterações relevantes'}
                </p>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
