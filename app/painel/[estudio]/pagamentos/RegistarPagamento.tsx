'use client'

import { useState } from 'react'
import { Check } from 'lucide-react'
import SubmitButton from '@/components/SubmitButton'
import QuemFez from '@/components/QuemFez'
import EscolhaFatura from '@/components/EscolhaFatura'
import type { Plano } from '@/lib/supabase/database.types'
import { useAvisoSairSemGuardar } from '@/hooks/useAvisoSairSemGuardar'
import { fimDoMes, validadeSugerida } from '@/lib/data/validadePagamento'
import { hojeEmLisboa } from '@/lib/data/hoje'
import { TAXAS, type ChaveTaxa } from '@/lib/data/taxas'
import UsarVoucherForm from './UsarVoucherForm'
import VendaProdutoForm, { type ProdutoVenda } from './VendaProdutoForm'

const inputCls =
  'w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm outline-none focus:border-brand'
const labelCls = 'text-[11px] font-semibold uppercase tracking-wide text-muted'
const METODOS = ['Numerário', 'Multibanco', 'MB Way', 'Transferência']

const arred = (n: number) => Math.round(n * 100) / 100
const num = (s: string) => Number(s.replace(',', '.')) || 0
const eur = (n: number) => `${n.toFixed(2).replace('.', ',')} €`
const precoCurto = (n: number) => (Number.isInteger(n) ? `${n} €` : eur(n))

type Outro = 'voucher' | `produtos:${string}`
type Linha = { valor: string; desconto: string }
// Taxa escolhida: o plano (Administração → Serviços) dá o nome e o preço de tabela.
type LinhaTaxa = Linha & { plano: Plano }

// Registo de um pagamento na ficha do cliente. Primeiro escolhe-se o que
// está a pagar (um serviço, as taxas, um voucher ou um produto) e só
// depois aparece o formulário disso. Um serviço junta-se com as taxas
// (ex.: cliente novo: Treino Personalizado + Inscrição + Seguro), tudo
// num só pagamento — o total é o que entra na caixa. As taxas são planos
// com "taxa" (ex.: "Seguro · Treino Personalizado"); só uma de cada tipo
// por pagamento (o pagamento guarda um valor por tipo).
export default function RegistarPagamento({
  estudioSlug,
  estudioId,
  clienteId,
  clienteNome,
  planos,
  servicos,
  planosTaxa,
  vouchers,
  produtos,
  clienteNif = null,
  validadeAtual = null,
  pessoas = [],
  euId = null,
  criarPagamento,
  usarVoucher,
  registarVenda,
}: {
  estudioSlug: string
  estudioId: number
  clienteId: string
  clienteNome: string
  planos: Plano[]
  servicos: { id: number; nome: string }[]
  planosTaxa: Plano[]
  vouchers: { id: string; rotulo: string; prazoPassou: boolean }[]
  produtos: ProdutoVenda[]
  clienteNif?: string | null
  validadeAtual?: string | null
  pessoas?: { id: string; nome: string }[]
  euId?: string | null
  criarPagamento: (formData: FormData) => void
  usarVoucher: (formData: FormData) => void
  registarVenda: (formData: FormData) => void
}) {
  const hoje = hojeEmLisboa()
  const { marcarSujo } = useAvisoSairSemGuardar()

  const [servicoId, setServicoId] = useState<number | null>(null)
  const [taxas, setTaxas] = useState<Partial<Record<ChaveTaxa, LinhaTaxa>>>({})
  const [outro, setOutro] = useState<Outro | null>(null)

  const [planoId, setPlanoId] = useState('')
  const [valor, setValor] = useState('')
  const [desconto, setDesconto] = useState('')
  const [validoAte, setValidoAte] = useState(validadeSugerida(hoje, validadeAtual))

  // Só os serviços que têm planos à venda.
  const servicosComPlanos = servicos.filter((s) => planos.some((p) => p.servico_id === s.id))
  const planosDoServico = planos.filter((p) => p.servico_id === servicoId).sort((a, b) => a.ordem - b.ordem)
  const categorias = [...new Set(produtos.map((p) => p.categoria))]

  const escolherPlano = (id: string, lista = planosDoServico) => {
    setPlanoId(id)
    const plano = lista.find((p) => p.id === id)
    if (plano) setValor(String(arred(plano.valor - num(desconto))))
  }

  const escolherServico = (id: number) => {
    setOutro(null)
    if (servicoId === id) {
      setServicoId(null)
      setPlanoId('')
      setValor('')
      setDesconto('')
      return
    }
    setServicoId(id)
    setDesconto('')
    // Um serviço com um só plano (ex.: Nutrição) fica logo escolhido.
    const lista = planos.filter((p) => p.servico_id === id)
    if (lista.length === 1) {
      setPlanoId(lista[0].id)
      setValor(String(lista[0].valor))
    } else {
      setPlanoId('')
      setValor('')
    }
  }

  const alternarTaxa = (plano: Plano) => {
    const chave = plano.taxa
    if (!chave) return
    setOutro(null)
    setTaxas((atual) => {
      const novo = { ...atual }
      // Outra taxa do mesmo tipo é substituída por esta.
      if (novo[chave]?.plano.id === plano.id) delete novo[chave]
      else novo[chave] = { plano, valor: Number(plano.valor).toFixed(2), desconto: '' }
      return novo
    })
  }

  const escolherOutro = (o: Outro) => {
    setServicoId(null)
    setPlanoId('')
    setValor('')
    setDesconto('')
    setTaxas({})
    setOutro((atual) => (atual === o ? null : o))
  }

  const mudarTaxa = (chave: ChaveTaxa, campo: keyof Linha, texto: string) => {
    setTaxas((atual) => {
      const linha = atual[chave]
      if (!linha) return atual
      const tabela = Number(linha.plano.valor)
      return {
        ...atual,
        [chave]:
          campo === 'desconto'
            ? { plano: linha.plano, desconto: texto, valor: arred(tabela - num(texto)).toFixed(2) }
            : { plano: linha.plano, valor: texto, desconto: String(Math.max(0, arred(tabela - num(texto)))) },
      }
    })
  }

  const taxasEscolhidas = TAXAS.filter((t) => taxas[t.chave])
  const temPagamento = servicoId !== null || taxasEscolhidas.length > 0
  const total = arred(
    (servicoId !== null ? num(valor) : 0) + taxasEscolhidas.reduce((s, t) => s + num(taxas[t.chave]!.valor), 0)
  )
  const plano = planos.find((p) => p.id === planoId)
  // Dois planos de taxa com o mesmo nome distinguem-se pelo serviço.
  const nomeTaxa = (p: Plano) =>
    planosTaxa.some((o) => o.id !== p.id && o.nome === p.nome)
      ? `${p.nome} · ${servicos.find((s) => s.id === p.servico_id)?.nome ?? ''}`
      : p.nome

  return (
    <div className="mt-3 flex flex-col gap-3">
      <div className="rounded-2xl border border-border-subtle bg-surface p-3 sm:p-4">
        <p className="text-sm font-semibold text-foreground">O que está a pagar?</p>

        <Grupo titulo="Serviços">
          {servicosComPlanos.map((s) => (
            <Opcao key={s.id} ativa={servicoId === s.id} onClick={() => escolherServico(s.id)}>
              {s.nome}
            </Opcao>
          ))}
        </Grupo>

        {planosTaxa.length > 0 && (
          <Grupo titulo="Taxas">
            {planosTaxa.map((p) => (
              <Opcao
                key={p.id}
                ativa={!!p.taxa && taxas[p.taxa]?.plano.id === p.id}
                onClick={() => alternarTaxa(p)}
                detalhe={precoCurto(Number(p.valor))}
              >
                {nomeTaxa(p)}
              </Opcao>
            ))}
          </Grupo>
        )}

        {(vouchers.length > 0 || categorias.length > 0) && (
          <Grupo titulo="Outros">
            {vouchers.length > 0 && (
              <Opcao ativa={outro === 'voucher'} onClick={() => escolherOutro('voucher')} detalhe={`${vouchers.length} por usar`}>
                Usar voucher
              </Opcao>
            )}
            {categorias.map((c) => (
              <Opcao key={c} ativa={outro === `produtos:${c}`} onClick={() => escolherOutro(`produtos:${c}`)}>
                {c}
              </Opcao>
            ))}
          </Grupo>
        )}
      </div>

      {temPagamento && (
        <form
          action={criarPagamento}
          onChange={marcarSujo}
          className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface p-3 sm:p-4"
        >
          <input type="hidden" name="estudio_slug" value={estudioSlug} />
          <input type="hidden" name="cliente_id" value={clienteId} />
          <input type="hidden" name="data_pagamento" value={hoje} />

          {servicoId !== null && (
            <div className="flex flex-col gap-2">
              <p className="text-sm font-semibold text-foreground">{servicos.find((s) => s.id === servicoId)?.nome}</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="col-span-2 flex flex-col gap-0.5">
                  <label htmlFor="pag_plano" className={labelCls}>
                    Plano
                  </label>
                  <select
                    id="pag_plano"
                    name="plano_id"
                    required
                    value={planoId}
                    onChange={(e) => escolherPlano(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">— escolhe o plano —</option>
                    {planosDoServico.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome} · {precoCurto(Number(p.valor))}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-0.5">
                  <label htmlFor="pag_valor" className={labelCls}>
                    Valor (€)
                  </label>
                  <input
                    id="pag_valor"
                    name="valor"
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={valor}
                    onChange={(e) => {
                      setValor(e.target.value)
                      if (plano) setDesconto(String(Math.max(0, arred(plano.valor - num(e.target.value)))))
                    }}
                    className={inputCls}
                  />
                </div>
                <div className="flex flex-col gap-0.5">
                  <label htmlFor="pag_desconto" className={labelCls}>
                    Desconto (€)
                  </label>
                  <input
                    id="pag_desconto"
                    name="desconto"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0,00"
                    value={desconto}
                    onChange={(e) => {
                      setDesconto(e.target.value)
                      if (plano) setValor(String(arred(plano.valor - num(e.target.value))))
                    }}
                    className={inputCls}
                  />
                </div>
                <div className="col-span-2 flex flex-col gap-0.5 sm:col-span-4">
                  <label htmlFor="pag_valido_ate" className={labelCls}>
                    Válido até
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      id="pag_valido_ate"
                      name="valido_ate"
                      type="date"
                      required
                      value={validoAte}
                      onChange={(e) => setValidoAte(e.target.value)}
                      className={`${inputCls} w-auto`}
                    />
                    {[
                      { label: 'Este mês', valor: fimDoMes(hoje) },
                      { label: 'Próximo mês', valor: fimDoMes(hoje, 1) },
                    ].map((o) => (
                      <button
                        key={o.label}
                        type="button"
                        onClick={() => {
                          setValidoAte(o.valor)
                          marcarSujo()
                        }}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                          validoAte === o.valor
                            ? 'border-brand bg-brand text-black'
                            : 'border-border-strong text-foreground/70'
                        }`}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {taxasEscolhidas.map((t, i) => (
            <div
              key={t.chave}
              className={`flex flex-col gap-2 ${servicoId !== null || i > 0 ? 'border-t border-border-subtle pt-3' : ''}`}
            >
              <p className="text-sm font-semibold text-foreground">
                {nomeTaxa(taxas[t.chave]!.plano)}{' '}
                <span className="font-normal text-muted">· tabela {eur(Number(taxas[t.chave]!.plano.valor))}</span>
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="flex flex-col gap-0.5">
                  <label htmlFor={`taxa_${t.chave}`} className={labelCls}>
                    Valor (€)
                  </label>
                  <input
                    id={`taxa_${t.chave}`}
                    name={`taxa_${t.chave}`}
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={taxas[t.chave]!.valor}
                    onChange={(e) => mudarTaxa(t.chave, 'valor', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div className="flex flex-col gap-0.5">
                  <label htmlFor={`taxa_${t.chave}_desconto`} className={labelCls}>
                    Desconto (€)
                  </label>
                  <input
                    id={`taxa_${t.chave}_desconto`}
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0,00"
                    value={taxas[t.chave]!.desconto}
                    onChange={(e) => mudarTaxa(t.chave, 'desconto', e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>
            </div>
          ))}

          <div className="flex flex-col gap-2 border-t border-border-subtle pt-3">
            <span className={labelCls}>Método</span>
            <div className="segmentos grid grid-cols-2 sm:grid-cols-4">
              {METODOS.map((m) => (
                <label key={m}>
                  <input type="radio" name="metodo" value={m} required className="sr-only" />
                  <span>{m}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-0.5">
            <label htmlFor="pag_nota" className={labelCls}>
              Nota (opcional)
            </label>
            <input id="pag_nota" name="nota" maxLength={300} className={inputCls} />
          </div>

          <EscolhaFatura nifInicial={clienteNif} />

          <QuemFez
            pessoas={pessoas}
            euId={euId}
            rotulo="Recebido por"
            className={`flex max-w-xs flex-col gap-0.5 ${labelCls}`}
            campoCls={`${inputCls} font-normal normal-case tracking-normal text-foreground`}
          />

          <div className="flex flex-wrap items-center gap-3 border-t border-border-subtle pt-3">
            <SubmitButton
              pendingText="A guardar…"
              className="rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-black shadow-pop hover:bg-brand-strong"
            >
              Registar {eur(total)}
            </SubmitButton>
            {servicoId !== null && taxasEscolhidas.length > 0 && (
              <span className="text-xs text-muted">
                {[servicos.find((s) => s.id === servicoId)?.nome, ...taxasEscolhidas.map((t) => nomeTaxa(taxas[t.chave]!.plano))].join(' + ')}
              </span>
            )}
          </div>
        </form>
      )}

      {outro === 'voucher' && (
        <UsarVoucherForm
          estudioSlug={estudioSlug}
          clienteId={clienteId}
          vouchers={vouchers}
          validadeAtual={validadeAtual}
          pessoas={pessoas}
          euId={euId}
          action={usarVoucher}
        />
      )}

      {outro?.startsWith('produtos:') && (
        <VendaProdutoForm
          key={outro}
          slug={estudioSlug}
          estudioId={estudioId}
          produtos={produtos.filter((p) => `produtos:${p.categoria}` === outro)}
          clientes={[]}
          clienteFixo={{ id: clienteId, nome: clienteNome, nif: clienteNif }}
          voltar={`/painel/${estudioSlug}/pagamentos/${clienteId}`}
          action={registarVenda}
        />
      )}
    </div>
  )
}

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="mt-3">
      <p className={labelCls}>{titulo}</p>
      <div className="mt-1.5 flex flex-wrap gap-2">{children}</div>
    </div>
  )
}

function Opcao({
  ativa,
  onClick,
  detalhe,
  children,
}: {
  ativa: boolean
  onClick: () => void
  detalhe?: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={ativa}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors active:scale-[0.97] ${
        ativa
          ? 'border-brand bg-brand text-black'
          : 'border-border-strong bg-surface text-foreground hover:bg-foreground/[.05]'
      }`}
    >
      {ativa && <Check className="h-4 w-4" aria-hidden />}
      {children}
      {detalhe && <span className={`text-xs font-medium ${ativa ? 'text-black/70' : 'text-muted'}`}>{detalhe}</span>}
    </button>
  )
}
