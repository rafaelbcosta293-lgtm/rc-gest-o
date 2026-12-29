'use client'

import { useState } from 'react'
import { Trash2, X } from 'lucide-react'
import SubmitButton from '@/components/SubmitButton'
import MolduraJanela from '@/components/janela/MolduraJanela'
import { apagarCliente } from '../actions'

export type ContagensCliente = {
  pagamentos: number
  sessoes: number
  avaliacoes: number
  presencas: number
}

// Eliminar um cliente apaga para sempre o histórico todo (pagamentos,
// treinos, avaliações, presenças) — por isso são sempre precisos dois
// passos, de propósito bem mais pesados que um simples window.confirm():
// primeiro ver o que se perde, só depois escrever o nome exato do
// cliente para o botão final sequer ficar ativo.
export default function ApagarClienteModal({
  slug,
  clienteId,
  clienteNome,
  contagens,
}: {
  slug: string
  clienteId: string
  clienteNome: string
  contagens: ContagensCliente
}) {
  const [passo, setPasso] = useState<'fechado' | 'aviso' | 'confirmar'>('fechado')
  const [nomeEscrito, setNomeEscrito] = useState('')

  function fechar() {
    setPasso('fechado')
    setNomeEscrito('')
  }

  const itens = [
    { n: contagens.pagamentos, label: 'pagamento' },
    { n: contagens.sessoes, label: 'sessão de treino' },
    { n: contagens.avaliacoes, label: 'avaliação física' },
    { n: contagens.presencas, label: 'registo de presença' },
  ].filter((i) => i.n > 0)

  return (
    <>
      <button
        type="button"
        onClick={() => setPasso('aviso')}
        className="barra-item hover:!bg-erro-fundo hover:!text-erro"
      >
        <Trash2 className="h-4 w-4" /> Eliminar cliente
      </button>

      {passo !== 'fechado' && (
        <MolduraJanela titulo={`Eliminar ${clienteNome}`} largura="max-w-md" aoFechar={fechar}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground">Eliminar {clienteNome}</h2>
              <button type="button" className="botao-icone" aria-label="Fechar">
                <X />
              </button>
            </div>

            {passo === 'aviso' && (
              <>
                <p className="mt-3 text-sm text-foreground">
                  Esta ação não pode ser desfeita. Além da ficha, apaga também para sempre:
                </p>
                {itens.length > 0 ? (
                  <ul className="mt-2 list-disc pl-5 text-sm text-foreground">
                    {itens.map((i) => (
                      <li key={i.label}>
                        {i.n} {i.label}
                        {i.n === 1 ? '' : 's'}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-muted">
                    Este cliente ainda não tem pagamentos, treinos, avaliações nem presenças registados.
                  </p>
                )}
                <p className="mt-3 text-xs text-muted">
                  Eventos futuros na agenda e leads ligadas a este cliente não são apagados, mas deixam de
                  ter o nome associado.
                </p>
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    data-fechar
                    className="botao botao-secundario"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => setPasso('confirmar')}
                    className="botao botao-perigo-suave"
                  >
                    Continuar
                  </button>
                </div>
              </>
            )}

            {passo === 'confirmar' && (
              <form action={apagarCliente}>
                <input type="hidden" name="estudio_slug" value={slug} />
                <input type="hidden" name="id" value={clienteId} />
                <p className="mt-3 text-sm text-foreground">
                  Para confirmar, escreve o nome <strong>{clienteNome}</strong> exatamente como aparece:
                </p>
                <input
                  autoFocus
                  value={nomeEscrito}
                  onChange={(e) => setNomeEscrito(e.target.value)}
                  placeholder={clienteNome}
                  className="campo mt-2"
                />
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    type="button"
                    data-fechar
                    className="botao botao-secundario"
                  >
                    Cancelar
                  </button>
                  <SubmitButton
                    pendingText="A eliminar…"
                    disabled={nomeEscrito !== clienteNome}
                    className="botao botao-perigo"
                  >
                    Eliminar definitivamente
                  </SubmitButton>
                </div>
              </form>
            )}
        </MolduraJanela>
      )}
    </>
  )
}
