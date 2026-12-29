import JanelaAvaliacoes from '../JanelaAvaliacoes'
import { AbrirComBotaoDireito, BotaoAbrirJanela } from '@/components/janela/Janela'
import AtalhosDoCliente from '@/components/AtalhosDoCliente'
import Link from '@/components/LinkRapido'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getEstudioPorSlug } from '@/lib/data/estudios'
import { fmt } from '@/lib/data/presencas'
import { apagarAvaliacao } from '../actions'
import ApagarComConfirmacao from '@/components/ApagarComConfirmacao'
import type { Avaliacao } from '@/lib/supabase/database.types'
import { ArrowLeft, Trash2 } from 'lucide-react'
import GraficoAvaliacao from '@/components/GraficoAvaliacao'
import { idadeEm } from '@/lib/data/aniversarios'
import { hojeEmLisboa } from '@/lib/data/hoje'

type AvaliacaoComPt = Avaliacao & { pt: { nome: string } | null }

function diferenca(atual: number | null, anterior: number | null) {
  if (atual === null || anterior === null) return null
  const d = Math.round((atual - anterior) * 10) / 10
  return d
}

export default async function AvaliacoesClientePage({
  params,
  searchParams,
}: {
  params: Promise<{ estudio: string; clienteId: string }>
  searchParams: Promise<{ error?: string }>
}) {
  const { estudio: slug, clienteId } = await params
  const { error } = await searchParams

  const supabase = await createClient()
  const [estudio, { data: cliente }, { data: avaliacoesData, error: erroAvaliacoes }] =
    await Promise.all([
      getEstudioPorSlug(supabase, slug),
      supabase.from('clientes').select('id, nome, estudio_id, nascimento').eq('id', clienteId).maybeSingle(),
      supabase
        .from('avaliacoes')
        .select('*, pt:perfis!pt_id(nome)')
        .eq('cliente_id', clienteId)
        .order('data', { ascending: false }),
    ])

  if (!estudio || !cliente || cliente.estudio_id !== estudio.id) {
    notFound()
  }

  if (erroAvaliacoes) {
    throw new Error(erroAvaliacoes.message)
  }

  const lista = (avaliacoesData ?? []) as unknown as AvaliacaoComPt[]
  const [atual, anterior] = lista
  const idade = cliente.nascimento ? idadeEm(cliente.nascimento, new Date(`${hojeEmLisboa()}T12:00:00`)) : null

  // Gráficos da evolução: só as medidas com pelo menos 2 avaliações.
  const serie = (campo: keyof Avaliacao) =>
    lista
      .filter((a) => a[campo] != null && Number.isFinite(Number(a[campo])))
      .map((a) => ({ data: a.data, valor: Number(a[campo]) }))
  const graficos = (
    [
      { titulo: 'Peso', unidade: 'kg', pontos: serie('peso_kg'), melhor: undefined },
      { titulo: 'Massa gorda', unidade: '%', pontos: serie('massa_gorda_pct'), melhor: 'baixar' },
      { titulo: 'Massa muscular', unidade: 'kg', pontos: serie('massa_muscular_kg'), melhor: 'subir' },
      { titulo: 'Gordura visceral', unidade: '', pontos: serie('gordura_visceral'), melhor: 'baixar' },
      { titulo: 'IMC', unidade: '', pontos: serie('imc'), melhor: undefined },
      { titulo: 'Hidratação', unidade: '%', pontos: serie('hidratacao_pct'), melhor: 'subir' },
      { titulo: 'Idade metabólica', unidade: 'anos', pontos: serie('idade_metabolica'), melhor: 'baixar', casas: 0 },
    ] as { titulo: string; unidade: string; pontos: { data: string; valor: number }[]; melhor?: 'baixar' | 'subir'; casas?: number }[]
  ).filter((g) => g.pontos.length >= 2)

  return (
    <JanelaAvaliacoes slug={slug} clienteId={clienteId}>
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8">
      <Link
        href={`/painel/${slug}/avaliacoes`}
        className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Avaliações
      </Link>
      <AtalhosDoCliente slug={slug} clienteId={clienteId} atual="avaliacoes" />

      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold tracking-[-0.022em] sm:text-[28px] text-foreground">
            {cliente.nome}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {idade != null ? `${idade} anos` : 'Sem data de nascimento'} · {lista.length === 1 ? '1 avaliação' : `${lista.length} avaliações`}
          </p>
        </div>
        <BotaoAbrirJanela className="botao botao-principal">
          + Avaliação
        </BotaoAbrirJanela>
      </div>

      {error && (
        <p role="alert" className="mt-4 aviso aviso-erro">
          {error}
        </p>
      )}

      {atual && (
        // Pela mesma ordem do formulário da avaliação.
        <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {(
            [
              ['peso (kg)', atual.peso_kg, anterior?.peso_kg],
              ['massa gorda (%)', atual.massa_gorda_pct, anterior?.massa_gorda_pct],
              ['massa gorda (kg)', atual.massa_gorda_kg, anterior?.massa_gorda_kg],
              ['massa muscular (kg)', atual.massa_muscular_kg, anterior?.massa_muscular_kg],
              ['densidade óssea (kg)', atual.densidade_ossea, anterior?.densidade_ossea],
              ['IMC', atual.imc, anterior?.imc],
              ['metabolismo (kcal)', atual.metabolismo_kcal, anterior?.metabolismo_kcal],
              ['idade metabólica', atual.idade_metabolica, anterior?.idade_metabolica],
              ['hidratação (%)', atual.hidratacao_pct, anterior?.hidratacao_pct],
              ['gordura visceral', atual.gordura_visceral, anterior?.gordura_visceral],
            ] as [string, number | null, number | null | undefined][]
          ).map(([rotulo, valor, antes]) => {
            const dif = anterior ? diferenca(valor, antes ?? null) : null
            return (
              <div key={rotulo} className="cartao cartao-compacto">
                <strong className="block text-lg font-semibold tabular-nums text-foreground">{valor ?? "—"}</strong>
                <span className="text-xs text-muted">
                  {rotulo}
                  {dif !== null && dif !== 0 && (
                    <>
                      {' '}
                      · {dif > 0 ? '+' : ''}
                      {dif}
                    </>
                  )}
                </span>
              </div>
            )
          })}
        </div>
      )}

      {atual?.proxima_reavaliacao && (
        <div className="mt-4 rounded-2xl border border-info-borda bg-info-fundo p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-info">
            Próxima reavaliação
          </div>
          <p className="mt-1 text-sm text-foreground">
            {fmt(atual.proxima_reavaliacao)}
          </p>
        </div>
      )}

      {graficos.length > 0 && (
        <>
          <h2 className="mt-8 text-xs font-semibold uppercase tracking-wider text-muted">Evolução</h2>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {graficos.map((g) => (
              <GraficoAvaliacao key={g.titulo} titulo={g.titulo} unidade={g.unidade} pontos={g.pontos} melhor={g.melhor} casas={g.casas} />
            ))}
          </div>
        </>
      )}

      <h2 className="mt-8 text-xs font-semibold uppercase tracking-wider text-muted">
        Histórico ({lista.length})
      </h2>

      {lista.length === 0 && (
        <div className="vazio mt-3">
          Ainda não há avaliações registadas para {cliente.nome}.
        </div>
      )}

      <div className="mt-3 flex flex-col gap-2">
        {lista.map((a) => (
          <AbrirComBotaoDireito
            key={a.id}
            alvo={a.id}
            className="flex items-center gap-3 rounded-2xl border border-border-subtle bg-surface shadow-card p-3"
          >
            <span className="w-20 text-xs text-muted">{fmt(a.data)}</span>
            <span className="flex-1 text-xs text-muted">
              {a.peso_kg ? `${a.peso_kg} kg` : '—'}
              {a.massa_gorda_pct ? ` · ${a.massa_gorda_pct}% gordura` : ''}
              {a.pt ? ` · ${a.pt.nome}` : ''}
            </span>
            <BotaoAbrirJanela alvo={a.id} className="text-xs font-medium text-muted underline">
              Editar
            </BotaoAbrirJanela>
            <ApagarComConfirmacao
              action={apagarAvaliacao}
              confirmacao={`Tens a certeza que queres apagar a avaliação de ${fmt(a.data)}? Esta ação não pode ser desfeita.`}
              campos={{ estudio_slug: slug, cliente_id: clienteId, id: a.id }}
              className="botao-icone botao-icone-perigo"
              ariaLabel="Apagar"
            >
              <Trash2 className="h-4 w-4" aria-hidden />
            </ApagarComConfirmacao>
          </AbrirComBotaoDireito>
        ))}
      </div>
    </div>
    </JanelaAvaliacoes>
  )
}
