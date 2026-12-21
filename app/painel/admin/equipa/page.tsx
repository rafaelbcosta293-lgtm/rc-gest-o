import Link from '@/components/LinkRapido'
import { ArrowLeft, ChevronRight, FileText } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { areaBloqueada } from '@/lib/data/gate'
import { getEstudios } from '@/lib/data/estudios'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { carregarEquipa, type PessoaEquipa } from '@/lib/data/equipaDados'
import { DIAS_FERIAS_ANO, NOMES_PAPEIS } from '@/lib/data/equipaRH'
import { Barra, BarraPeriodo } from '@/components/Barra'
import PortaSenha from '@/components/PortaSenha'
import { desbloquearAdmin } from '../actions'
import Avatar from './Avatar'
import BarraFerias from './BarraFerias'

export const metadata = { title: 'Equipa' }

const ROTA = '/painel/admin/equipa'

function CartaoPessoa({ p, ano, estudios }: { p: PessoaEquipa; ano: number; estudios: Map<number, string> }) {
  const f = p.ferias
  const textoFerias = f.aMais > 0 ? `${f.aMais} a mais` : `faltam ${f.porMarcar}`
  return (
    <Link
      href={`${ROTA}/${p.id}${ano !== Number(hojeEmLisboa().slice(0, 4)) ? `?ano=${ano}` : ''}`}
      className="cartao-ligacao block rounded-2xl border border-border-subtle bg-surface p-4 shadow-card sm:p-5"
    >
      <div className="flex items-center gap-3">
        <Avatar nome={p.nome} foto={p.foto} tamanho={52} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold text-foreground">{p.nome}</p>
          <p className="truncate text-xs text-muted">
            {NOMES_PAPEIS[p.papel] ?? p.papel}
            {p.estudioIds.length > 0 && ` · ${p.estudioIds.map((id) => estudios.get(id)).filter(Boolean).join(' e ')}`}
          </p>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
      </div>

      <div className="mt-4">
        <div className="flex items-baseline justify-between text-xs">
          <span className="font-medium text-muted">Férias {ano}</span>
          <span className="tabular-nums text-foreground">
            <strong className="font-semibold">{f.aprovados + f.pendentes}</strong>
            <span className="text-muted"> de {f.direito} · </span>
            <span className={f.aMais > 0 ? 'font-semibold text-red-600' : 'text-muted'}>{textoFerias}</span>
          </span>
        </div>
        <div className="mt-1.5">
          <BarraFerias aprovados={f.aprovados} pendentes={f.pendentes} />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border-subtle pt-3 text-center">
        <div>
          <p className="text-lg font-light tabular-nums text-foreground">{p.faltas.justificadas}</p>
          <p className="text-[11px] leading-tight text-muted">faltas justif.</p>
        </div>
        <div>
          <p className={`text-lg font-light tabular-nums ${p.faltas.injustificadas > 0 ? 'text-red-600' : 'text-foreground'}`}>{p.faltas.injustificadas}</p>
          <p className="text-[11px] leading-tight text-muted">injustificadas</p>
        </div>
        <div>
          <p className="inline-flex items-center gap-1 text-lg font-light tabular-nums text-foreground">{p.documentos}</p>
          <p className="text-[11px] leading-tight text-muted">documentos</p>
        </div>
      </div>
    </Link>
  )
}

export default async function EquipaPage({ searchParams }: { searchParams: Promise<{ ano?: string; erroSenha?: string }> }) {
  const sp = await searchParams
  const supabase = await createClient()
  if (await areaBloqueada(supabase, 'admin')) {
    return <PortaSenha titulo="Administração — Equipa" destino={ROTA} action={desbloquearAdmin} erro={sp.erroSenha} />
  }

  const hoje = hojeEmLisboa()
  const anoAtual = Number(hoje.slice(0, 4))
  const ano = /^\d{4}$/.test(sp.ano ?? '') ? Number(sp.ano) : anoAtual
  const estudios = await getEstudios(supabase)
  const equipa = await carregarEquipa(supabase, ano, estudios)
  const nomesEstudios = new Map(estudios.map((e) => [e.id, e.nome]))
  const ativos = equipa.filter((p) => p.ativo)
  const sairam = equipa.filter((p) => !p.ativo)
  const link = (a: number) => (a === anoAtual ? ROTA : `${ROTA}?ano=${a}`)

  const totalFerias = ativos.reduce((s, p) => s + p.ferias.aprovados, 0)
  const totalJust = ativos.reduce((s, p) => s + p.faltas.justificadas, 0)
  const totalInjust = ativos.reduce((s, p) => s + p.faltas.injustificadas, 0)

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
      <Link href="/painel/admin" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Visão geral
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Equipa</h1>
          <p className="mt-1 text-sm text-muted">
            {ativos.length} {ativos.length === 1 ? 'pessoa' : 'pessoas'} · {DIAS_FERIAS_ANO} dias úteis de férias cada
          </p>
        </div>
        <Barra rotulo="Ano">
          <BarraPeriodo anterior={link(ano - 1)} seguinte={link(ano + 1)} titulo={ano} largura="6ch" />
        </Barra>
      </div>

      <div className="mt-6 grid grid-cols-3 gap-3 rounded-2xl border border-border-subtle bg-surface px-4 py-3 text-center shadow-card sm:max-w-lg">
        <div>
          <p className="text-2xl font-light tabular-nums text-foreground">{totalFerias}</p>
          <p className="text-[11px] text-muted">dias de férias aprovados</p>
        </div>
        <div>
          <p className="text-2xl font-light tabular-nums text-foreground">{totalJust}</p>
          <p className="text-[11px] text-muted">dias de faltas justificadas</p>
        </div>
        <div>
          <p className={`text-2xl font-light tabular-nums ${totalInjust > 0 ? 'text-red-600' : 'text-foreground'}`}>{totalInjust}</p>
          <p className="text-[11px] text-muted">dias de faltas injustificadas</p>
        </div>
      </div>

      {ativos.length === 0 ? (
        <p className="mt-8 text-sm text-muted">Ainda não há ninguém na equipa. As pessoas criam-se em Definições → Contas.</p>
      ) : (
        <div className="rc-cascata mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ativos.map((p) => (
            <CartaoPessoa key={p.id} p={p} ano={ano} estudios={nomesEstudios} />
          ))}
        </div>
      )}

      {sairam.length > 0 && (
        <details className="mt-8">
          <summary className="cursor-pointer text-sm font-semibold text-muted">Já não estão na equipa ({sairam.length})</summary>
          <ul className="mt-3 divide-y divide-border-subtle rounded-2xl border border-border-subtle bg-surface shadow-card">
            {sairam.map((p) => (
              <li key={p.id}>
                <Link href={`${ROTA}/${p.id}`} className="flex items-center gap-3 px-4 py-3">
                  <Avatar nome={p.nome} foto={p.foto} tamanho={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">{p.nome}</span>
                    <span className="block text-xs text-muted">
                      {p.saiuEm ? `Saiu a ${p.saiuEm.slice(8, 10)}/${p.saiuEm.slice(5, 7)}/${p.saiuEm.slice(0, 4)}` : 'Inativo'}
                    </span>
                  </span>
                  {p.documentos > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs text-muted">
                      <FileText className="h-3.5 w-3.5" /> {p.documentos}
                    </span>
                  )}
                  <ChevronRight className="h-4 w-4 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
