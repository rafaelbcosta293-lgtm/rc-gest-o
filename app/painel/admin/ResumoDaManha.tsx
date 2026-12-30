import Link from '@/components/LinkRapido'
import { ChevronRight } from 'lucide-react'
import type { AcompanhamentoLeads, ResumoEstudio } from '@/lib/data/resumoDoDia'

// O resumo da manhã e o acompanhamento das leads (30 dez 2026): o que
// antes chegava ao Rafael por mensagem, agora no topo da Visão geral.

const cartao = 'rounded-2xl border border-border-subtle bg-surface p-3.5 shadow-card sm:p-4'
const titulo = 'rotulo-seccao'

const n = (v: number, um: string, varios: string) => `${v} ${v === 1 ? um : varios}`

function juntar(partes: (string | false)[]): string {
  return partes.filter(Boolean).join(' · ')
}

type Pedido = { chave: string; texto: string; href: string; urgente?: boolean }

export default function ResumoDaManha({ hoje, resumo, leads }: { hoje: string; resumo: ResumoEstudio[]; leads: AcompanhamentoLeads }) {
  const precisa: Pedido[] = []
  for (const r of resumo) {
    const agenda = `/painel/${r.estudio.slug}/agenda?data=${hoje}`
    if (r.semInstrutor > 0)
      precisa.push({ chave: `si-${r.estudio.id}`, texto: `${n(r.semInstrutor, 'treino', 'treinos')} sem instrutor em ${r.estudio.nome}`, href: agenda, urgente: true })
    for (const e of r.experimentais)
      precisa.push({ chave: `ex-${r.estudio.id}-${e.hora}-${e.nome}`, texto: `Experimental às ${e.hora} em ${r.estudio.nome}: ${e.nome}`, href: agenda })
    if (r.pedidosApp > 0)
      precisa.push({ chave: `pa-${r.estudio.id}`, texto: `${n(r.pedidosApp, 'pedido', 'pedidos')} da app por tratar em ${r.estudio.nome}`, href: `/painel/${r.estudio.slug}`, urgente: true })
  }

  return (
    <div className="rc-cascata mt-6 grid grid-cols-1 gap-3 lg:grid-cols-2">
      <section className={cartao} aria-labelledby="resumo-hoje">
        <h2 id="resumo-hoje" className={titulo}>Resumo de hoje</h2>

        <p className="mt-3 text-[11px] font-semibold uppercase tracking-wide text-muted">Precisa de si</p>
        {precisa.length === 0 ? (
          <p className="mt-1 text-sm text-foreground">Nada que precise de si com urgência.</p>
        ) : (
          <ul className="mt-1 divide-y divide-border-subtle">
            {precisa.map((p) => (
              <li key={p.chave}>
                <Link href={p.href} className="-mx-2 flex items-center gap-2 rounded-xl px-2 py-2 text-sm text-foreground transition-colors hover:bg-foreground/[.06]">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${p.urgente ? 'bg-erro-cheio' : 'bg-brand'}`} aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{p.texto}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}

        <p className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-muted">Os estúdios hoje</p>
        <ul className="mt-1 space-y-1 text-sm">
          {resumo.map((r) => (
            <li key={r.estudio.id}>
              <span className="font-medium text-foreground">{r.estudio.nome}:</span>{' '}
              <span className="text-foreground/85">
                {juntar([
                  n(r.treinos, 'treino', 'treinos'),
                  r.aulas > 0 && n(r.aulas, 'aula de grupo', 'aulas de grupo'),
                  r.avaliacoes > 0 && n(r.avaliacoes, 'avaliação', 'avaliações'),
                  r.experimentais.length > 0 && n(r.experimentais.length, 'experimental', 'experimentais'),
                ])}
              </span>
            </li>
          ))}
        </ul>

        <p className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-muted">A acompanhar</p>
        <ul className="mt-1 space-y-1 text-sm">
          {resumo.map((r) => (
            <li key={r.estudio.id} className="text-foreground/85">
              <span className="font-medium text-foreground">{r.estudio.nome}:</span>{' '}
              {juntar([
                n(r.leadsNovas, 'lead nova desde ontem', 'leads novas desde ontem'),
                n(r.pagamentosEmAtraso, 'pagamento em atraso', 'pagamentos em atraso'),
                n(r.tarefasAtrasadas, 'tarefa atrasada', 'tarefas atrasadas'),
              ])}
            </li>
          ))}
        </ul>
      </section>

      <section className={cartao} aria-labelledby="leads-coordenacao">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="leads-coordenacao" className={titulo}>Leads · trabalho da Coordenação</h2>
          <Link href="/painel/coordenacao/leads-do-dia" className="inline-flex items-center gap-0.5 text-xs font-medium text-accent hover:underline">
            Leads do dia <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
          {[
            { rotulo: 'Tratadas ontem', valor: leads.tratadasOntem },
            { rotulo: 'Tratadas hoje', valor: leads.tratadasHoje },
            { rotulo: 'Por tratar', valor: leads.porTratar },
          ].map((c) => (
            <div key={c.rotulo} className="rounded-xl bg-foreground/[.04] px-2 py-2">
              <dd className="text-xl font-semibold tabular-nums text-foreground">{c.valor}</dd>
              <dt className="text-[11px] text-muted">{c.rotulo}</dt>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-xs text-muted tabular-nums">
          {juntar([
            ...leads.porEstudio.map((e) => `${e.porTratar} em ${e.estudio.nome}`),
            leads.comInstrutores > 0 && `${n(leads.comInstrutores, 'passada', 'passadas')} a instrutores`,
          ])}
        </p>

        {leads.prioridades.length > 0 && (
          <>
            <p className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-muted">As mais importantes por tratar</p>
            <ul className="mt-1 divide-y divide-border-subtle">
              {leads.prioridades.map((l) => (
                <li key={l.leadId}>
                  <Link
                    href={`/painel/${l.estudioSlug}/leads/${l.leadId}`}
                    className="-mx-2 flex items-center gap-2 rounded-xl px-2 py-2 transition-colors hover:bg-foreground/[.06]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">
                        {l.nome} <span className="font-normal text-muted">· {l.estudioNome}</span>
                      </span>
                      <span className="block truncate text-xs text-muted">
                        {l.titulo} · {l.diasSemContacto === 1 ? '1 dia' : `${l.diasSemContacto} dias`} sem contacto
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}

        {leads.esquecidas > 0 && (
          <p className="mt-3 text-sm text-foreground">
            <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-erro-cheio align-middle" aria-hidden />
            {leads.esquecidas === 1 ? '1 lead está' : `${leads.esquecidas} leads estão`} sem contacto há mais de 30 dias.
          </p>
        )}
      </section>
    </div>
  )
}
