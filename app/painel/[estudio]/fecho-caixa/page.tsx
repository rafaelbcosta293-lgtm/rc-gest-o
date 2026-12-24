import QuemFez from '@/components/QuemFez'
import { dadosQuemFez } from '@/lib/data/quemFez'
import Link from '@/components/LinkRapido'
import { ArrowLeft } from 'lucide-react'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug } from '@/lib/data/estudios'
import { getSessaoAtual, papeisDaSessao } from '@/lib/data/sessao'
import { fmt } from '@/lib/data/presencas'
import {
  agruparPorMetodo,
  calcularFechoCaixa,
  descricaoPagamento,
  somarNumerario,
  somarSaidas,
  type EntradaCaixa,
} from '@/lib/data/fechoCaixa'
import EntradasPorMetodo from './EntradasPorMetodo'
import {
  registarFechoCaixa,
  reabrirFechoCaixa,
  registarSaidaCaixa,
  anularSaidaCaixa,
  registarOutroCaixa,
  anularOutroCaixa,
} from './actions'
import SubmitButton from '@/components/SubmitButton'
import ConfirmarAcao from '@/components/ConfirmarAcao'
import type { TipoSaidaCaixa, TipoMovimentoOutros } from '@/lib/supabase/database.types'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { diaPorFechar } from '@/lib/data/diaPorFechar'

const TIPOS_SAIDA: TipoSaidaCaixa[] = ['Sangria', 'Compra']
const TIPOS_OUTROS: TipoMovimentoOutros[] = ['Entrada', 'Saída']
const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const inputCls =
  'rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5 text-xs outline-none focus:border-brand'

type FechoResumo = {
  id: string
  data: string
  valor_numerario_dia: number
  saldo_anterior: number
  saidas_caixa_dia: number
  outros_entrada_dia: number
  outros_saida_dia: number
  valor_contado: number
}

type MovimentoBase = {
  id: string
  valor: number
  descricao: string | null
  criado_em: string
  anulado_em: string | null
  motivo_anulacao: string | null
  anulado: { nome: string } | null
}

type SaidaLista = MovimentoBase & { tipo: TipoSaidaCaixa }
type OutroLista = MovimentoBase & { tipo: TipoMovimentoOutros; documento: string | null }

type MovimentoLinha = {
  id: string
  origem: 'saida' | 'outro'
  tipo: string
  sinal: 1 | -1
  valor: number
  descricao: string
  criado_em: string
  anulado_em: string | null
  motivo_anulacao: string | null
  anulado: { nome: string } | null
}

function corDiferenca(diferenca: number): string {
  if (diferenca === 0) return 'text-emerald-700 dark:text-emerald-400'
  return diferenca > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-red-700 dark:text-red-400'
}

function labelDiferenca(diferenca: number): string {
  if (diferenca === 0) return '0,00 €'
  const sinal = diferenca > 0 ? '+' : ''
  return `${sinal}${diferenca.toFixed(2).replace('.', ',')} €`
}

function LinhaResumo({ label, valor, destaque }: { label: string; valor: string; destaque?: boolean }) {
  return (
    <div
      className={`flex items-center justify-between gap-3 px-4 py-1.5 text-sm ${destaque ? 'mt-1 border-t border-border-subtle pt-2.5' : ''}`}
    >
      <span className={destaque ? 'font-semibold text-foreground' : 'text-muted'}>{label}</span>
      <span className={destaque ? 'text-lg font-bold text-foreground' : 'font-semibold text-foreground'}>
        {valor}
      </span>
    </div>
  )
}

export default async function FechoCaixaPage({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string }>
  searchParams: Promise<{ error?: string; reaberto?: string; dia?: string; atrasado?: string }>
}) {
  const { estudio: slug } = await params
  const { error, reaberto, dia: diaPedido, atrasado: feitoAtrasado } = await searchParams
  const hojeReal = hojeEmLisboa()

  const supabase = await createClient()
  const [estudio, sessao, { pessoas, euId }] = await Promise.all([getEstudioPorSlug(supabase, slug), getSessaoAtual(), dadosQuemFez()])
  if (!estudio) {
    notFound()
  }
  const { ehGestao } = papeisDaSessao(sessao)

  // Um dia com movimentos que ficou sem fecho (lib/data/diaPorFechar.ts):
  // faz-se o fecho desse dia, nesta mesma página com ?dia=, antes do de hoje.
  const falta = await diaPorFechar(supabase, estudio.id, hojeReal)
  const atrasado = !!falta && !falta.fechoDeHoje && diaPedido === falta.dia
  const hoje = atrasado ? falta.dia : hojeReal
  const diaSemana = DIAS_SEMANA[new Date(`${hoje}T00:00:00`).getDay()]
  const nomeDiaFalta = falta ? `${DIAS_SEMANA[new Date(`${falta.dia}T00:00:00`).getDay()].toLowerCase()}, ${fmt(falta.dia)}` : ''

  const [
    { data: clientes, error: erroClientes },
    { data: fechoHojeData, error: erroFechoHoje },
    { data: recentesData, error: erroRecentes },
    { data: saidasHojeData, error: erroSaidasHoje },
    { data: outrosHojeData, error: erroOutrosHoje },
  ] = await Promise.all([
    supabase.from('clientes').select('id').eq('estudio_id', estudio.id),
    supabase.from('fechos_caixa').select('*').eq('estudio_id', estudio.id).eq('data', hoje).maybeSingle(),
    // A consulta já vem ordenada por data decrescente, por isso o
    // primeiro destes é precisamente o fecho anterior a hoje — reaproveitado
    // como "saldo anterior" quando ainda não há fecho de hoje, em vez de
    // repetir a mesma consulta.
    supabase
      .from('fechos_caixa')
      .select(
        'id, data, valor_numerario_dia, saldo_anterior, saidas_caixa_dia, outros_entrada_dia, outros_saida_dia, valor_contado'
      )
      .eq('estudio_id', estudio.id)
      .lt('data', hoje)
      .order('data', { ascending: false })
      .limit(6),
    // Todas as saídas/outros de hoje, incluindo anulados — para mostrar
    // na lista riscados, tal como o histórico de pagamentos.
    supabase
      .from('saidas_caixa')
      .select(
        'id, tipo, valor, descricao, criado_em, anulado_em, motivo_anulacao, anulado:perfis!anulado_por(nome)'
      )
      .eq('estudio_id', estudio.id)
      .eq('data', hoje)
      .order('criado_em', { ascending: false }),
    supabase
      .from('outros_caixa')
      .select(
        'id, tipo, documento, descricao, valor, criado_em, anulado_em, motivo_anulacao, anulado:perfis!anulado_por(nome)'
      )
      .eq('estudio_id', estudio.id)
      .eq('data', hoje)
      .order('criado_em', { ascending: false }),
  ])

  if (erroClientes || erroFechoHoje || erroRecentes || erroSaidasHoje || erroOutrosHoje) {
    throw new Error(
      (erroClientes ?? erroFechoHoje ?? erroRecentes ?? erroSaidasHoje ?? erroOutrosHoje)!.message
    )
  }

  const idsClientes = (clientes ?? []).map((c) => c.id)
  const { data: pagamentosHojeData, error: erroPagamentos } = idsClientes.length
    ? await supabase
        .from('pagamentos_ativos')
        .select(
          'valor, metodo, mensalidade, inclui_inscricao, inclui_seguro, inclui_reativacao, quem_fez, registado_por, cliente:clientes(nome), plano:planos(nome, servico:servicos(id, nome))'
        )
        .in('cliente_id', idsClientes)
        .eq('data_pagamento', hoje)
    : { data: [], error: null }

  if (erroPagamentos) {
    throw new Error(erroPagamentos.message)
  }

  type PagamentoHoje = {
    valor: number
    metodo: string | null
    mensalidade: boolean
    inclui_inscricao: boolean
    inclui_seguro: boolean
    inclui_reativacao: boolean
    quem_fez: string | null
    registado_por: string | null
    cliente: { nome: string } | { nome: string }[] | null
    plano: PlanoHoje | PlanoHoje[] | null
  }
  type ServicoHoje = { id: number; nome: string }
  type PlanoHoje = { nome: string; servico: ServicoHoje | ServicoHoje[] | null }
  const pagamentosHoje = ((pagamentosHojeData ?? []) as unknown as PagamentoHoje[]).map((p) => {
    const plano = Array.isArray(p.plano) ? (p.plano[0] ?? null) : p.plano
    return {
      ...p,
      valor: Number(p.valor),
      cliente: Array.isArray(p.cliente) ? (p.cliente[0] ?? null) : p.cliente,
      plano,
      servico: plano ? (Array.isArray(plano.servico) ? (plano.servico[0] ?? null) : plano.servico) : null,
    }
  })
  // Quem recebeu: o nome escolhido no formulário ou, sem ele, a conta.
  const nomePessoa = new Map(pessoas.map((x) => [x.id, x.nome.trim()]))
  const quemRecebeu = (pessoa: string | null, conta: string | null) =>
    nomePessoa.get(pessoa ?? '') ?? nomePessoa.get(conta ?? '') ?? null

  // Vendas de produtos do dia (bar, merchandising…) — entram na caixa
  // como os pagamentos.
  const { data: vendasHojeData, error: erroVendas } = await supabase
    .from('receitas_outras')
    .select('valor, metodo, descricao, categoria, registado_por, cliente:clientes(nome)')
    .eq('estudio_id', estudio.id)
    .eq('origem', 'venda')
    .eq('data', hoje)
    .is('anulado_em', null)
  if (erroVendas) {
    throw new Error(erroVendas.message)
  }
  const vendasHoje = (vendasHojeData ?? []).map((v) => {
    const cliente = v.cliente as unknown as { nome: string } | { nome: string }[] | null
    return {
      valor: Number(v.valor),
      metodo: (v.metodo as string | null) ?? 'Numerário',
      categoria: v.categoria as string,
      descricao: (v.descricao as string | null) ?? '',
      nome: (Array.isArray(cliente) ? cliente[0]?.nome : cliente?.nome) ?? 'Venda ao balcão',
      quem: quemRecebeu(null, v.registado_por as string | null),
    }
  })

  const valorNumerarioDia = somarNumerario(
    [...pagamentosHoje, ...vendasHoje].map((p) => ({ valor: p.valor, metodo: p.metodo }))
  )

  // Cada pagamento e venda do dia com o seu tipo (serviço, taxas ou
  // categoria do produto), para os mostrar por método e por tipo.
  const entradasHoje: EntradaCaixa[] = [
    ...pagamentosHoje.map((p) => {
      const soTaxas = p.mensalidade === false || !p.servico
      return {
        cliente: p.cliente?.nome ?? '—',
        tipo: soTaxas ? 'Taxas' : p.servico!.nome,
        ordemTipo: soTaxas ? 50 : p.servico!.id,
        descricao: descricaoPagamento(p),
        metodo: p.metodo ?? 'Numerário',
        valor: p.valor,
        quem: quemRecebeu(p.quem_fez, p.registado_por),
      }
    }),
    ...vendasHoje.map((v) => ({
      cliente: v.nome,
      tipo: v.categoria,
      ordemTipo: 60,
      descricao: v.descricao,
      metodo: v.metodo,
      valor: v.valor,
      quem: v.quem,
    })),
  ]
  const gruposEntradas = agruparPorMetodo(entradasHoje)

  const saidasHoje: SaidaLista[] = ((saidasHojeData ?? []) as unknown as SaidaLista[]).map((s) => ({
    ...s,
    valor: Number(s.valor),
  }))
  const outrosHoje: OutroLista[] = ((outrosHojeData ?? []) as unknown as OutroLista[]).map((o) => ({
    ...o,
    valor: Number(o.valor),
  }))

  const saidasCaixaDia = somarSaidas(saidasHoje.filter((s) => !s.anulado_em))
  const outrosEntradaDia = somarSaidas(outrosHoje.filter((o) => !o.anulado_em && o.tipo === 'Entrada'))
  const outrosSaidaDia = somarSaidas(outrosHoje.filter((o) => !o.anulado_em && o.tipo === 'Saída'))

  // Sangrias/compras e "outros" juntos numa só lista — são as duas
  // formas de movimentar a caixa fora dos pagamentos de clientes.
  const movimentosHoje: MovimentoLinha[] = [
    ...saidasHoje.map((s) => ({
      id: s.id,
      origem: 'saida' as const,
      tipo: s.tipo,
      sinal: -1 as const,
      valor: s.valor,
      descricao: s.descricao ?? '',
      criado_em: s.criado_em,
      anulado_em: s.anulado_em,
      motivo_anulacao: s.motivo_anulacao,
      anulado: s.anulado,
    })),
    ...outrosHoje.map((o) => ({
      id: o.id,
      origem: 'outro' as const,
      tipo: o.tipo,
      sinal: (o.tipo === 'Saída' ? -1 : 1) as 1 | -1,
      valor: o.valor,
      descricao: [o.documento && `Doc. ${o.documento}`, o.descricao].filter(Boolean).join(' · '),
      criado_em: o.criado_em,
      anulado_em: o.anulado_em,
      motivo_anulacao: o.motivo_anulacao,
      anulado: o.anulado,
    })),
  ].sort((a, b) => b.criado_em.localeCompare(a.criado_em))

  const recentes: FechoResumo[] = (recentesData ?? []).map((f) => ({
    ...f,
    valor_numerario_dia: Number(f.valor_numerario_dia),
    saldo_anterior: Number(f.saldo_anterior),
    saidas_caixa_dia: Number(f.saidas_caixa_dia),
    outros_entrada_dia: Number(f.outros_entrada_dia),
    outros_saida_dia: Number(f.outros_saida_dia),
    valor_contado: Number(f.valor_contado),
  }))

  const fechoHoje = fechoHojeData
    ? {
        ...fechoHojeData,
        valor_numerario_dia: Number(fechoHojeData.valor_numerario_dia),
        saldo_anterior: Number(fechoHojeData.saldo_anterior),
        saidas_caixa_dia: Number(fechoHojeData.saidas_caixa_dia),
        outros_entrada_dia: Number(fechoHojeData.outros_entrada_dia),
        outros_saida_dia: Number(fechoHojeData.outros_saida_dia),
        valor_contado: Number(fechoHojeData.valor_contado),
      }
    : null

  // Antes de o fecho de hoje existir, o saldo anterior é o valor contado
  // no último fecho registado (normalmente ontem); depois de existir, é
  // o valor já guardado nesse fecho, que não muda retroativamente.
  const saldoAnterior = fechoHoje ? fechoHoje.saldo_anterior : recentes[0]?.valor_contado ?? 0

  const { valorEsperado } = calcularFechoCaixa({
    saldoAnterior,
    valorNumerarioDia,
    saidasCaixaDia,
    outrosEntradaDia,
    outrosSaidaDia,
    valorContado: 0,
  })
  const diferencaHoje = fechoHoje ? fechoHoje.valor_contado - valorEsperado : null

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <Link
        href={`/painel/${slug}/checklist`}
        className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Voltar
      </Link>

      <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground">Fecho de Caixa</h1>
      <p className="mt-1 text-sm text-muted">
        {estudio.nome} · {diaSemana}, {fmt(hoje)}{atrasado ? ' · ficou por fazer' : '.'}
      </p>

      {atrasado && (
        <div className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
          <p className="font-semibold">Fecho em atraso de {nomeDiaFalta}</p>
          <p className="mt-0.5 leading-snug">
            Só entra o que foi registado nesse dia. Em &quot;Valor contado&quot;, ponha o dinheiro que ficou na caixa no fim desse dia:
            se hoje já entrou dinheiro em numerário, não o conte.
          </p>
          <Link href={`/painel/${slug}/fecho-caixa`} className="mt-2 inline-flex text-xs font-semibold underline">
            Voltar ao fecho de hoje
          </Link>
        </div>
      )}
      {!atrasado && falta && (
        <div className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
          <p className="font-semibold">O fecho de {nomeDiaFalta} ficou por fazer</p>
          {falta.fechoDeHoje ? (
            <p className="mt-0.5 leading-snug">
              Para o fazer, reabra o fecho de hoje (em baixo), faça o de {fmt(falta.dia)} e volte a fechar hoje.
            </p>
          ) : (
            <>
              <p className="mt-0.5 leading-snug">Faça-o primeiro: o dinheiro desse dia fica no fecho certo e o de hoje começa com o saldo certo.</p>
              <Link
                href={`/painel/${slug}/fecho-caixa?dia=${falta.dia}`}
                className="mt-2 inline-flex items-center rounded-full bg-brand px-4 py-1.5 text-xs font-bold text-black hover:bg-brand-strong"
              >
                Fazer o fecho de {fmt(falta.dia)}
              </Link>
            </>
          )}
        </div>
      )}
      {feitoAtrasado && !error && !falta && (
        <p className="mt-4 rounded-md bg-foreground/5 px-3 py-2 text-sm text-foreground">Fecho em atraso feito. Já pode fazer o fecho de hoje.</p>
      )}

      {error && (
        <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}
      {reaberto && !error && (
        <p className="mt-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          Fecho reaberto. Regista o que falta e volta a fazer o fecho antes da meia-noite.
        </p>
      )}

      {/* Resumo + registo do fecho juntos num único cartão — é a tarefa
          principal da página, por isso fica tudo à vista sem caixas à parte. */}
      <div className="mt-6 rounded-2xl border border-border-subtle bg-surface shadow-card py-3">
        <LinhaResumo label="Saldo anterior" valor={`${saldoAnterior.toFixed(2).replace('.', ',')} €`} />
        <LinhaResumo label="+ Pagamentos em numerário" valor={`${valorNumerarioDia.toFixed(2).replace('.', ',')} €`} />
        <LinhaResumo label="− Sangrias e compras" valor={`${saidasCaixaDia.toFixed(2).replace('.', ',')} €`} />
        {(outrosEntradaDia > 0 || outrosSaidaDia > 0) && (
          <LinhaResumo
            label="Outras entradas / saídas"
            valor={`+${outrosEntradaDia.toFixed(2).replace('.', ',')} € / −${outrosSaidaDia.toFixed(2).replace('.', ',')} €`}
          />
        )}
        <LinhaResumo label="Valor esperado em caixa" valor={`${valorEsperado.toFixed(2).replace('.', ',')} €`} destaque />

        {fechoHoje && diferencaHoje !== null ? (
          <>
            <LinhaResumo label="Valor contado" valor={`${fechoHoje.valor_contado.toFixed(2).replace('.', ',')} €`} />
            <div className="flex items-center justify-between gap-3 px-4 py-1.5 text-sm">
              <span className="text-muted">Diferença</span>
              <span className={`font-semibold ${corDiferenca(diferencaHoje)}`}>
                {labelDiferenca(diferencaHoje)}
              </span>
            </div>
            {fechoHoje.nota && <p className="px-4 pt-1 text-xs text-muted">Nota: {fechoHoje.nota}</p>}
            {fechoHoje.quem_fez && pessoas.some((x) => x.id === fechoHoje.quem_fez) && (
              <p className="px-4 pt-1 text-xs text-muted">Fecho feito por {pessoas.find((x) => x.id === fechoHoje.quem_fez)!.nome}</p>
            )}
            <details className="px-4 pt-2">
              <summary className="cursor-pointer text-xs text-muted hover:text-foreground">
                Corrigir valor contado
              </summary>
              <form action={registarFechoCaixa} className="mt-2 flex flex-wrap items-end gap-2 pb-1">
                <input type="hidden" name="estudio_slug" value={slug} />
                <input type="hidden" name="estudio_id" value={estudio.id} />
                <input type="hidden" name="data" value={hoje} />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  name="valor_contado"
                  defaultValue={fechoHoje.valor_contado}
                  className={inputCls}
                />
                <input
                  name="nota"
                  defaultValue={fechoHoje.nota ?? ''}
                  placeholder="Nota (opcional)"
                  className={`${inputCls} flex-1 basis-40`}
                />
                <QuemFez pessoas={pessoas} euId={euId} rotulo="Quem corrige" className="flex flex-col gap-1 text-xs text-muted" campoCls={inputCls} />
                <SubmitButton
                  pendingText="…"
                  className="rounded-full border border-border-strong bg-surface px-3 py-1.5 text-xs font-bold hover:bg-foreground/[.08]"
                >
                  Guardar
                </SubmitButton>
              </form>
            </details>
            <details className="px-4 pt-1">
              <summary className="cursor-pointer text-xs text-muted hover:text-foreground">Reabrir o fecho de hoje</summary>
              <ConfirmarAcao
                action={reabrirFechoCaixa}
                confirmacao="Reabrir o fecho de hoje? O fecho é apagado para poderes registar o que falta e fechar outra vez. A gestão recebe um aviso. Só é possível até à meia-noite."
                className="mt-2 flex flex-wrap items-end gap-2 pb-1"
              >
                <input type="hidden" name="estudio_slug" value={slug} />
                <input type="hidden" name="estudio_id" value={estudio.id} />
                <input type="hidden" name="data" value={hoje} />
                <QuemFez pessoas={pessoas} euId={euId} rotulo="Quem reabre" className="flex flex-col gap-1 text-xs text-muted" campoCls={inputCls} />
                <SubmitButton
                  pendingText="…"
                  className="rounded-full border border-border-strong bg-surface px-3 py-1.5 text-xs font-bold hover:bg-foreground/[.08]"
                >
                  Reabrir fecho
                </SubmitButton>
              </ConfirmarAcao>
            </details>
          </>
        ) : !atrasado && falta ? (
          <p className="px-4 pt-2 text-xs text-muted">O fecho de hoje fica disponível depois do fecho de {fmt(falta.dia)}.</p>
        ) : (
          <form action={registarFechoCaixa} className="mt-2 flex flex-wrap items-end gap-2 px-4 pt-1">
            <input type="hidden" name="estudio_slug" value={slug} />
            <input type="hidden" name="estudio_id" value={estudio.id} />
                <input type="hidden" name="data" value={hoje} />
            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted">{atrasado ? `Valor na caixa no fim de ${fmt(hoje)} (€)` : 'Valor contado (€)'}</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                name="valor_contado"
                defaultValue={valorEsperado}
                className={inputCls}
              />
            </div>
            <div className="flex flex-1 basis-40 flex-col gap-1">
              <label className="text-xs text-muted">Nota (opcional)</label>
              <input name="nota" placeholder="Ex.: faltam 5€" className={`${inputCls} w-full`} />
            </div>
            <QuemFez pessoas={pessoas} euId={euId} rotulo="Quem faz o fecho" className="flex flex-col gap-1 text-xs text-muted" campoCls={inputCls} />
            <SubmitButton
              pendingText="A guardar…"
              className="rounded-full bg-brand px-4 py-1.5 text-xs font-bold text-black shadow-pop hover:bg-brand-strong"
            >
              Registar fecho
            </SubmitButton>
          </form>
        )}
      </div>

      <EntradasPorMetodo grupos={gruposEntradas} verTotais={ehGestao} />

      <h2 className="mt-6 text-xs font-semibold uppercase tracking-wider text-muted">
        Movimentos de caixa
      </h2>
      <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
        <form action={registarSaidaCaixa} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="estudio_slug" value={slug} />
          <input type="hidden" name="estudio_id" value={estudio.id} />
                <input type="hidden" name="data" value={hoje} />
          <select name="tipo" className={inputCls}>
            {TIPOS_SAIDA.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <input name="valor" type="number" step="0.01" min="0.01" required placeholder="Valor (€)" className={`${inputCls} w-24`} />
          <input name="descricao" placeholder="Descrição" className={`${inputCls} w-36`} />
          <SubmitButton
            pendingText="…"
            className="rounded-full border border-border-strong bg-surface px-3 py-1.5 text-xs font-bold hover:bg-foreground/[.08]"
          >
            Registar
          </SubmitButton>
        </form>

        <form action={registarOutroCaixa} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="estudio_slug" value={slug} />
          <input type="hidden" name="estudio_id" value={estudio.id} />
                <input type="hidden" name="data" value={hoje} />
          <select name="tipo" className={inputCls}>
            {TIPOS_OUTROS.map((t) => (
              <option key={t} value={t}>
                Outra {t.toLowerCase()}
              </option>
            ))}
          </select>
          <input name="valor" type="number" step="0.01" min="0.01" required placeholder="Valor (€)" className={`${inputCls} w-24`} />
          <input name="documento" placeholder="Documento" className={`${inputCls} w-24`} />
          <input name="descricao" placeholder="Descrição" className={`${inputCls} w-36`} />
          <SubmitButton
            pendingText="…"
            className="rounded-full border border-border-strong bg-surface px-3 py-1.5 text-xs font-bold hover:bg-foreground/[.08]"
          >
            Registar
          </SubmitButton>
        </form>
      </div>

      {movimentosHoje.length > 0 && (
        <div className="mt-2 overflow-x-auto rounded-lg border border-border-subtle">
          <table className="w-full text-xs">
            <tbody>
              {movimentosHoje.map((m, i) => (
                <tr key={m.id} className={`bg-surface ${i === 0 ? '' : 'border-t border-border-subtle'} ${m.anulado_em ? 'opacity-50' : ''}`}>
                  <td className="px-3 py-1.5 text-muted">{m.tipo}</td>
                  <td className={`px-3 py-1.5 ${m.descricao ? 'text-muted' : ''}`}>
                    {m.anulado_em ? (
                      <span className="font-medium text-red-600">
                        Anulado{m.anulado ? ` por ${m.anulado.nome}` : ''}
                        {m.motivo_anulacao ? ` · ${m.motivo_anulacao}` : ''}
                      </span>
                    ) : (
                      m.descricao
                    )}
                  </td>
                  <td className={`px-3 py-1.5 text-right font-semibold ${m.anulado_em ? 'text-foreground line-through' : m.sinal < 0 ? 'text-red-600' : 'text-emerald-700 dark:text-emerald-400'}`}>
                    {m.sinal < 0 ? '-' : '+'}
                    {m.valor.toFixed(2).replace('.', ',')} €
                  </td>
                  <td className="w-8 px-1 py-1.5 text-right">
                    {!m.anulado_em && ehGestao && (
                      <ConfirmarAcao
                        action={m.origem === 'saida' ? anularSaidaCaixa : anularOutroCaixa}
                        confirmacao={`Anular este movimento de ${m.valor.toFixed(2).replace('.', ',')} € (${m.tipo})? Fica registado quem anulou e porquê — não pode ser desfeito.`}
                        className="inline-flex items-center gap-1"
                      >
                        <input type="hidden" name="estudio_slug" value={slug} />
                        <input type="hidden" name="id" value={m.id} />
                        <input type="hidden" name="motivo" value="" />
                        <SubmitButton
                          pendingText="…"
                          aria-label="Anular"
                          className="text-base text-zinc-400 hover:text-red-600"
                        >
                          ×
                        </SubmitButton>
                      </ConfirmarAcao>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="mt-6 text-xs font-semibold uppercase tracking-wider text-muted">
        Histórico recente
      </h2>
      {recentes.length === 0 ? (
        <p className="mt-2 text-xs text-muted">Ainda não há fechos de dias anteriores.</p>
      ) : (
        <div className="mt-2 overflow-x-auto rounded-lg border border-border-subtle">
          <table className="w-full text-xs">
            <tbody>
              {recentes.map((f, i) => {
                const diferenca =
                  f.valor_contado -
                  (f.saldo_anterior + f.valor_numerario_dia + f.outros_entrada_dia - f.saidas_caixa_dia - f.outros_saida_dia)
                return (
                  <tr key={f.id} className={`bg-surface ${i === 0 ? '' : 'border-t border-border-subtle'}`}>
                    <td className="px-3 py-1.5 text-foreground">{fmt(f.data)}</td>
                    <td className="px-3 py-1.5 text-right text-muted">contado {f.valor_contado.toFixed(2).replace('.', ',')} €</td>
                    <td className={`px-3 py-1.5 text-right font-semibold ${corDiferenca(diferenca)}`}>
                      {labelDiferenca(diferenca)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
