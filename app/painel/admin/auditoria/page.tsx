import Link from '@/components/LinkRapido'
import { CabecalhoDefinicoes } from '@/components/ListaDefinicoes'
import { CalendarDays, History, Trash2 } from 'lucide-react'
import StatCard from '@/components/StatCard'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { somarDias } from '@/lib/data/horarios'
import BarrasPessoas from '@/components/painel/BarrasPessoas'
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
  // Últimos 7 dias, para os cartões: quantas alterações e quem as fez.
  const hojeLisboa = hojeEmLisboa()
  const desde7 = somarDias(hojeLisboa, -6)
  const [{ data, error }, { data: semana }] = await Promise.all([
    query,
    supabase.from('auditoria').select('criado_em, acao, perfil:perfis!alterado_por(nome)').gte('criado_em', desde7).limit(5000),
  ])
  if (error) throw new Error(error.message)
  const ultimos7 = (semana ?? []) as unknown as { criado_em: string; acao: string; perfil: { nome: string } | null }[]
  const doDia = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(new Date(iso))
  const nHoje = ultimos7.filter((r) => doDia(r.criado_em) === hojeLisboa).length
  const nApagados = ultimos7.filter((r) => r.acao === 'DELETE').length
  const porPessoa = new Map<string, number>()
  for (const r of ultimos7) {
    const nome = r.perfil?.nome ?? 'Sistema'
    porPessoa.set(nome, (porPessoa.get(nome) ?? 0) + 1)
  }
  const pessoas = [...porPessoa.entries()].sort((a, b) => b[1] - a[1])

  const registos = (data ?? []) as unknown as (RegistoAuditoria & { perfil: { nome: string } | null })[]

  return (
    <div className="definicoes-densas mx-auto max-w-5xl px-4 py-5">
      <CabecalhoDefinicoes titulo="Auditoria">
        <span className="text-sm text-muted">lista: últimos 100 registos</span>
      </CabecalhoDefinicoes>

      <div className="rc-cascata mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard destaque icone={History} label="7 dias" valor={ultimos7.length} sufixo="alterações" />
        <StatCard icone={CalendarDays} label="Hoje" valor={nHoje} />
        <StatCard icone={Trash2} label="Apagados · 7 dias" valor={nApagados} />
        <div className="col-span-2 rounded-2xl border border-border-subtle bg-surface p-4 shadow-card lg:col-span-1 lg:row-span-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Quem alterou · 7 dias</p>
          <BarrasPessoas linhas={pessoas.slice(0, 4).map(([nome, n]) => ({ id: nome, rotulo: nome, valor: n, texto: String(n) }))} />
        </div>
      </div>

      <nav aria-label="Filtrar por tabela" className="barra desliza mt-2 w-fit max-w-full">
        <Link href="/painel/admin/auditoria" aria-current={!tabela ? 'page' : undefined} className="barra-item">
          Todas
        </Link>
        {TABELAS.map((t) => (
          <Link key={t} href={`/painel/admin/auditoria?tabela=${t}`} aria-current={tabela === t ? 'page' : undefined} className="barra-item capitalize">
            {NOME_TABELA[t] ?? t}
          </Link>
        ))}
      </nav>

      <div className="mt-2 divide-y divide-border-subtle overflow-hidden rounded-2xl border border-border-subtle bg-surface">
        {registos.length === 0 && <p className="px-3 py-2 text-sm text-muted">Sem registos.</p>}
        {registos.map((r) => {
          const diferencas = diferencasAuditoria(r.dados_antigos, r.dados_novos)
          return (
            <div key={r.id} className="grid gap-x-4 gap-y-0.5 px-3 py-1 text-[13px] md:grid-cols-[15rem_1fr]">
              <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                <span className="tabular-nums">{new Date(r.criado_em).toLocaleString('pt-PT', { timeZone: 'Europe/Lisbon', dateStyle: 'short', timeStyle: 'short' })}</span>
                <span className={`font-semibold ${COR_ACAO[r.acao] ?? ''}`}>{r.acao}</span>
                <span>{NOME_TABELA[r.tabela] ?? r.tabela}</span>
                <span className="w-full truncate">{r.perfil?.nome ?? 'sistema'}</span>
              </div>
              {diferencas.length > 0 ? (
                <ul className="flex min-w-0 flex-col gap-0.5">
                  {diferencas.map((d) => (
                    <li key={d.campo} className="break-words font-mono text-xs text-foreground">
                      {d.campo}: <span className="text-muted">{JSON.stringify(d.de)}</span> →{' '}
                      {JSON.stringify(d.para)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted">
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
