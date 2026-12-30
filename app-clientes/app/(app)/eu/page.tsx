import { Suspense } from 'react'
import Link from 'next/link'
import { ChevronRight, ClipboardList, Settings } from 'lucide-react'
import Progresso from '@/components/Progresso'
import { Cartao, Seccao } from '@/components/ui'
import { contaAtual } from '@/lib/dados'

export const metadata = { title: 'Eu' }

const dataCurta = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', timeZone: 'UTC' })

// Eu (30 dez 2026): o perfil (idade e mensalidade), a assiduidade e dois
// botões à parte: a avaliação física e a conta (notificações, palavra-passe,
// terminar sessão).
export default async function EuPage() {
  const conta = await contaAtual()
  const idade = conta.perfil?.idade ?? null
  // Enquanto a gestão ainda não enviou o perfil, a secção do plano não aparece.
  const mensalidades = conta.perfil?.mensalidades

  return (
    <div className="rc-cascata">
      <header className="flex items-center gap-4 pt-3">
        <span className="avatar flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-xl font-semibold">
          {conta.nome.trim().charAt(0).toUpperCase() || 'C'}
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-[1.6rem] leading-tight font-bold tracking-tight">{conta.nome}</h1>
          <p className="text-sm text-muted">
            {conta.estudio_nome} · Nº <span className="font-semibold tracking-wide text-foreground tabular-nums">{conta.numero}</span>
            {idade != null && <> · {idade} anos</>}
          </p>
        </div>
      </header>

      {mensalidades && (
      <Seccao titulo="O meu plano">
        <Cartao className="divide-y divide-border/60 overflow-hidden text-sm">
          {mensalidades.length === 0 ? (
            <p className="px-4 py-3.5 text-muted">Sem mensalidade em vigor. Fale com a equipa do estúdio.</p>
          ) : (
            mensalidades.map((m) => (
              <div key={m.servico} className="flex items-center justify-between gap-3 px-4 py-3.5">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{m.plano}</p>
                  <p className="text-[0.8rem] text-muted">{m.servico}</p>
                </div>
                <p className="shrink-0 text-[0.8rem] text-muted tabular-nums">até {dataCurta(m.valido_ate)}</p>
              </div>
            ))
          )}
        </Cartao>
      </Seccao>
      )}

      <Cartao className="mt-6 divide-y divide-border/60 overflow-hidden">
        {[
          { href: '/eu/avaliacao', rotulo: 'Avaliação física', Icone: ClipboardList },
          { href: '/conta', rotulo: 'Conta', Icone: Settings },
        ].map(({ href, rotulo, Icone }) => (
          <Link key={href} href={href} className="flex min-h-13 items-center gap-3 px-4 py-3 text-[0.95rem] font-semibold transition-colors duration-150 active:bg-soft active:duration-0">
            <Icone className="h-[1.15rem] w-[1.15rem] text-muted" aria-hidden />
            <span className="flex-1">{rotulo}</span>
            <ChevronRight className="h-4 w-4 text-muted" aria-hidden />
          </Link>
        ))}
      </Cartao>

      {/* O perfil não espera pelas presenças. */}
      <Suspense fallback={<div aria-busy="true" aria-label="A carregar a assiduidade" className="esqueleto mt-7 h-40 rounded-[18px]" />}>
        <Progresso parte="assiduidade" />
      </Suspense>
    </div>
  )
}
