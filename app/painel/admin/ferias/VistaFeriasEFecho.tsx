import Link from '@/components/LinkRapido'
import { ArrowLeft } from 'lucide-react'
import { Barra, BarraEspaco, BarraOpcoes, BarraPeriodo } from '@/components/Barra'
import { intervaloDias } from '@/lib/data/assiduidade'
import type { MesAnual, ResumoPessoa } from '@/lib/data/calendarioAnual'
import CalendarioAnual from './CalendarioAnual'

const ROTA = '/painel/admin/ferias'

type Estudio = { id: number; nome: string; slug: string }

// O desenho da página, separado para receber os dados já prontos.
export default function VistaFeriasEFecho({
  ano,
  hoje,
  estudios,
  estudio,
  outro,
  meses,
  resumo,
  fechadosOutro,
}: {
  ano: number
  hoje: string
  estudios: Estudio[]
  estudio: Estudio
  outro: Estudio | null
  meses: MesAnual[]
  resumo: ResumoPessoa[]
  fechadosOutro: Record<string, string>
}) {
  const totalFechados = meses.reduce((s, m) => s + m.dias.filter((d) => d.fechado).length, 0)
  const temPendentes = resumo.some((r) => r.pendentes > 0)
  const link = (a: number, slug = estudio.slug) => `${ROTA}?ano=${a}&estudio=${slug}`

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl px-4 py-10">
      <Link href="/painel/admin" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Administração
      </Link>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground">Férias e fecho</h1>
      <p className="mt-1 text-sm text-muted">
        {estudio.nome} · {ano} · {totalFechados} {totalFechados === 1 ? 'dia fechado' : 'dias fechados'}
      </p>

      <Barra className="mt-5">
        <BarraPeriodo anterior={link(ano - 1)} seguinte={link(ano + 1)} titulo={ano} largura="6ch" hoje={link(Number(hoje.slice(0, 4)))} noPeriodoDeHoje={ano === Number(hoje.slice(0, 4))} />
        <BarraEspaco />
        <BarraOpcoes opcoes={estudios.map((e) => ({ href: link(ano, e.slug), rotulo: e.nome, ativo: e.id === estudio.id }))} />
      </Barra>

      <CalendarioAnual
        key={`${estudio.id}:${ano}`}
        meses={meses}
        hoje={hoje}
        estudio={{ id: estudio.id, nome: estudio.nome }}
        outro={outro ? { id: outro.id, nome: outro.nome } : null}
        fechadosOutro={fechadosOutro}
      />

      <section className="mt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold text-foreground">Férias da equipa · {estudio.nome}</h2>
          {temPendentes && (
            <Link href={`/painel/${estudio.slug}/ferias?ano=${ano}`} className="text-sm font-semibold text-foreground underline">
              Ver pedidos por aprovar
            </Link>
          )}
        </div>
        {resumo.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Ninguém de férias em {ano}.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border-subtle rounded-xl border border-border-subtle bg-surface shadow-card">
            {resumo.map((r) => (
              <li key={r.perfilId} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 py-2.5 text-sm">
                <span className="min-w-32 font-semibold text-foreground">{r.nome}</span>
                <span className="tabular-nums text-foreground">
                  {r.aprovados} {r.aprovados === 1 ? 'dia útil' : 'dias úteis'}
                  {r.pendentes > 0 && <span className="text-muted"> · {r.pendentes} por aprovar</span>}
                </span>
                <span className="flex flex-wrap gap-1.5">
                  {r.periodos.map((p) => (
                    <span
                      key={`${p.de}:${p.estado}`}
                      className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${
                        p.estado === 'Aprovado' ? 'bg-foreground/[.08] text-foreground' : 'border border-dashed border-border-strong text-muted'
                      }`}
                    >
                      {intervaloDias([p.de, p.ate])}
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
