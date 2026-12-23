'use client'

import { useMemo, useState } from 'react'
import { Euro, Gift, ShieldCheck, UserPlus } from 'lucide-react'
import StatCard from '@/components/StatCard'
import { Multi, opcoesDe, passaFiltro, type ValoresFiltro } from '@/components/filtros/FiltrosEscolha'
import BarrasPessoas from '@/components/painel/BarrasPessoas'
import { fmt } from '@/lib/data/presencas'
import { corEstudio } from '@/lib/data/constantes'
import { normalizarTexto } from '@/lib/texto'
import { usePesquisaGuardada } from '@/lib/navegacao/usePesquisaGuardada'

export type LinhaPagamentoMes = {
  id: string
  nome: string
  dataPagamento: string
  metodo: string | null
  valor: number
  plano: string | null
  incluiSeguro: boolean
  incluiInscricao: boolean
  voucher: boolean
  voucherOferecidoPor: string | null
  estudioNome: string | null
  estudioSlug: string | null
}

function fmtEuro(v: number) {
  return `€${v.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function contarPor<T>(linhas: T[], chaveDe: (l: T) => string): [string, number][] {
  const mapa = new Map<string, number>()
  for (const l of linhas) {
    const chave = chaveDe(l)
    mapa.set(chave, (mapa.get(chave) ?? 0) + 1)
  }
  return [...mapa.entries()].sort((a, b) => b[1] - a[1])
}

type Campo = 'data' | 'nome'
type Direcao = 'asc' | 'desc'

const CARTAO = 'rounded-2xl border border-border-subtle bg-surface p-4 shadow-card sm:p-5'

export default function ListaPagamentosMes({
  linhas,
  periodo = 'mês',
  mostrarEstudio,
}: {
  linhas: LinhaPagamentoMes[]
  periodo?: 'dia' | 'mês' | 'ano'
  mostrarEstudio: boolean
}) {
  const [filtro, setFiltro] = usePesquisaGuardada()
  const [campo, setCampo] = useState<Campo>('data')
  const [direcao, setDirecao] = useState<Direcao>('desc')
  // "Só vouchers": o resumo todo (total, métodos, planos) e a lista
  // passam a ser só das mensalidades pagas com um voucher (a 0 €: o
  // dinheiro contou no dia em que o voucher foi vendido).
  const [soVouchers, setSoVouchers] = useState(false)
  // Escolhas múltiplas por forma de pagamento, pack, estúdio e taxas.
  const [escolhas, setEscolhas] = useState<ValoresFiltro>({})
  const valoresDe = (l: LinhaPagamentoMes) => ({
    metodo: l.metodo ?? 'Sem método',
    plano: l.plano?.trim() || 'Sem plano',
    estudio: l.estudioNome ?? '—',
    taxas: [l.incluiInscricao ? 'Com inscrição' : 'Sem inscrição', l.incluiSeguro ? 'Com seguro' : 'Sem seguro'],
  })
  const grupos = useMemo(
    () =>
      [
        { chave: 'metodo', rotulo: 'Pagamento', opcoes: opcoesDe(linhas.map((l) => l.metodo ?? 'Sem método')) },
        { chave: 'plano', rotulo: 'Pack', opcoes: opcoesDe(linhas.map((l) => l.plano?.trim() || 'Sem plano')) },
        ...(mostrarEstudio ? [{ chave: 'estudio', rotulo: 'Estúdio', opcoes: opcoesDe(linhas.map((l) => l.estudioNome ?? '—')) }] : []),
        {
          chave: 'taxas',
          rotulo: 'Taxas',
          opcoes: ['Com inscrição', 'Sem inscrição', 'Com seguro', 'Sem seguro'].map((v) => ({ valor: v, nome: v })),
        },
      ].filter((g) => g.opcoes.length > 1),
    [linhas, mostrarEstudio]
  )

  const linhasFiltradas = useMemo(() => {
    const alvo = filtro ? normalizarTexto(filtro) : null
    const base = (soVouchers ? linhas.filter((l) => l.voucher) : linhas).filter((l) => passaFiltro(escolhas, [], valoresDe(l), ''))
    const filtradas = alvo ? base.filter((l) => normalizarTexto(l.nome).includes(alvo)) : base
    return [...filtradas].sort((a, b) => {
      const cmp =
        campo === 'nome'
          ? normalizarTexto(a.nome).localeCompare(normalizarTexto(b.nome))
          : a.dataPagamento.localeCompare(b.dataPagamento)
      return direcao === 'asc' ? cmp : -cmp
    })
  }, [linhas, filtro, campo, direcao, soVouchers, escolhas])

  // Resumo do mês: sempre sobre o que está filtrado (procurar por um
  // nome também restringe o resumo a essa pessoa) — não sobre a lista
  // completa do mês.
  const total = linhasFiltradas.reduce((soma, l) => soma + l.valor, 0)

  const porMetodo = contarPor(linhasFiltradas, (l) => l.metodo ?? 'Sem método')
  const porPlano = contarPor(linhasFiltradas, (l) => l.plano ?? 'Sem plano')
  const totalSeguros = linhasFiltradas.filter((l) => l.incluiSeguro).length
  const totalInscricoes = linhasFiltradas.filter((l) => l.incluiInscricao).length
  const vouchers = linhasFiltradas.filter((l) => l.voucher)

  function mudarCampo(novoCampo: Campo) {
    setCampo(novoCampo)
    setDirecao(novoCampo === 'nome' ? 'asc' : 'desc')
  }

  return (
    <div className="mt-5">
      <div className="rc-cascata grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          destaque
          icone={Euro}
          label={`Recebido no ${periodo}`}
          valor={fmtEuro(total)}
          sufixo={`${linhasFiltradas.length} ${linhasFiltradas.length === 1 ? 'pagamento' : 'pagamentos'}`}
        />
        <StatCard icone={ShieldCheck} label="Com seguro" valor={totalSeguros} />
        <StatCard icone={UserPlus} label="Com inscrição" valor={totalInscricoes} />
        <StatCard icone={Gift} label="Pagos com voucher" valor={vouchers.length} formula="Mensalidades pagas com voucher: o dinheiro conta no dia da venda do voucher." />
      </div>
      {linhasFiltradas.length > 0 && (
        <div className="mt-3 grid gap-3 sm:gap-4 lg:grid-cols-2">
          <section className={CARTAO}>
            <h2 className="text-base font-semibold tracking-tight text-foreground">Por método</h2>
            <BarrasPessoas linhas={porMetodo.map(([nome, n]) => ({ id: nome, rotulo: nome, valor: n, texto: String(n) }))} />
          </section>
          <section className={CARTAO}>
            <h2 className="text-base font-semibold tracking-tight text-foreground">Por plano</h2>
            <BarrasPessoas linhas={porPlano.map(([nome, n]) => ({ id: nome, rotulo: nome, valor: n, texto: String(n) }))} />
          </section>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={filtro}
          onChange={(e) => setFiltro(e.target.value)}
          placeholder="Procurar por nome…"
          className="flex-1 basis-60 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-brand"
        />
        <button
          type="button"
          aria-pressed={soVouchers}
          onClick={() => setSoVouchers((v) => !v)}
          className={`rounded-md border px-3 py-2 text-sm font-semibold transition-colors ${
            soVouchers
              ? 'border-violet-500 bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-100'
              : 'border-border-subtle text-muted hover:border-border-strong hover:bg-brand/[.06]'
          }`}
        >
          Só vouchers
        </button>
        <select
          value={campo}
          onChange={(e) => mudarCampo(e.target.value as Campo)}
          className="rounded-md border border-border-subtle bg-surface px-3 py-2 text-sm outline-none"
        >
          <option value="data">Ordenar por data</option>
          <option value="nome">Ordenar por nome</option>
        </select>
        <button
          type="button"
          onClick={() => setDirecao(direcao === 'asc' ? 'desc' : 'asc')}
          className="rounded-md border border-border-subtle px-3 py-2 text-sm text-muted transition-colors hover:border-border-strong hover:bg-brand/[.06]"
        >
          {campo === 'nome'
            ? direcao === 'asc'
              ? 'A → Z'
              : 'Z → A'
            : direcao === 'desc'
              ? 'Mais recentes'
              : 'Mais antigos'}
        </button>
      </div>
      {grupos.length > 0 && (
        <div className="relative z-30 mt-2 flex flex-wrap items-center gap-1.5">
          {grupos.map((g) => (
            <Multi
              key={g.chave}
              rotulo={g.rotulo}
              opcoes={g.opcoes}
              escolhidos={escolhas[g.chave] ?? []}
              mudar={(n) => setEscolhas((a) => ({ ...a, [g.chave]: n }))}
            />
          ))}
          {Object.values(escolhas).some((v) => v.length) && (
            <button type="button" onClick={() => setEscolhas({})} className="rounded-full px-2 py-1 text-xs font-semibold text-muted hover:text-foreground">
              Limpar filtros
            </button>
          )}
          <span className="ml-auto text-xs tabular-nums text-muted">
            {linhasFiltradas.length} de {linhas.length}
          </span>
        </div>
      )}

      {linhasFiltradas.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-border-subtle p-8 text-center text-sm text-muted">
          {filtro ? 'Nenhum pagamento com esse nome.' : soVouchers ? `Sem vouchers registados neste ${periodo}.` : `Sem pagamentos registados neste ${periodo}.`}
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-2xl border border-border-subtle shadow-card">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-border-subtle bg-border-subtle/40 text-left text-xs font-semibold uppercase tracking-wider text-muted">
                <th className="px-4 py-2.5">Nome</th>
                <th className="px-4 py-2.5">Plano</th>
                <th className="px-4 py-2.5">Data</th>
                <th className="px-4 py-2.5">Método</th>
                <th className="px-4 py-2.5 text-right">Valor</th>
              </tr>
            </thead>
            <tbody>
              {linhasFiltradas.map((l, i) => (
                <tr key={l.id} className={`bg-surface ${i === 0 ? '' : 'border-t border-border-subtle'}`}>
                  <td className="px-4 py-3 font-medium text-foreground">
                    {l.nome}
                    {mostrarEstudio && l.estudioNome && (
                      <span className="ml-2 inline-flex items-center gap-1 text-xs font-normal text-muted">
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ background: l.estudioSlug ? corEstudio(l.estudioSlug).cor : undefined }}
                        />
                        {l.estudioNome}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-left text-muted">
                    {l.plano ?? '—'}
                    {l.voucher && (
                      <span className="ml-2 rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-semibold text-violet-800 dark:bg-violet-950 dark:text-violet-200">
                        Voucher{l.voucherOferecidoPor ? ` · ${l.voucherOferecidoPor}` : ''}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-left text-muted">{fmt(l.dataPagamento)}</td>
                  <td className="px-4 py-3 text-left text-muted">{l.metodo ?? '—'}</td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-foreground">
                    {fmtEuro(l.valor)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
