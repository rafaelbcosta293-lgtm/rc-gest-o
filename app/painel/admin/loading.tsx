import EcraDeArranque from '@/components/EcraDeArranque'
import { EsqueletoCabecalho, EsqueletoLista, EsqueletoNumeros } from '@/components/painel/Esqueleto'

// Esqueleto da Administração: cabeçalho, quatro números, o gráfico largo
// com a coluna ao lado e uma lista (a forma do Resumo e das páginas de
// números, como Financeiro e Análise).
export default function Loading() {
  return (
    <>
    <EcraDeArranque />
    <div className="fora-do-arranque mx-auto max-w-7xl px-4 py-8 sm:py-10" aria-busy="true" aria-label="A carregar">
      <EsqueletoCabecalho />
      <div className="mt-6">
        <EsqueletoNumeros />
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="esqueleto h-72 rounded-2xl lg:col-span-8" />
        <div className="esqueleto h-72 rounded-2xl lg:col-span-4" />
      </div>
      <div className="mt-4">
        <EsqueletoLista linhas={4} />
      </div>
    </div>
    </>
  )
}
