'use client'

import { useState, type ReactNode } from 'react'

// Listas muito longas (faturas por validar, vouchers, auditoria): mostra
// as primeiras e um botão para ver mais, em vez de pôr centenas de linhas
// no ecrã de uma vez. Só muda o que se vê: os dados já vêm todos.
export default function MostrarMais({
  itens,
  passo = 30,
  colunas,
}: {
  itens: ReactNode[]
  passo?: number
  // Numa tabela (dentro de <tbody>), o botão vai numa linha própria com
  // este número de colunas.
  colunas?: number
}) {
  const [visiveis, setVisiveis] = useState(passo)
  const faltam = itens.length - visiveis
  const botao =
    faltam > 0 ? (
      <button type="button" onClick={() => setVisiveis((v) => v + passo)} className="botao botao-secundario botao-pequeno">
        Mostrar mais {Math.min(passo, faltam)} · {faltam}
      </button>
    ) : null
  return (
    <>
      {itens.slice(0, visiveis)}
      {botao &&
        (colunas ? (
          <tr>
            <td colSpan={colunas} className="px-4 py-3 text-center">
              {botao}
            </td>
          </tr>
        ) : (
          <div className="flex justify-center py-3">{botao}</div>
        ))}
    </>
  )
}
