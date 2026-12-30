import EcraDeArranque from '@/components/EcraDeArranque'
import { EsqueletoCabecalho, EsqueletoLista, EsqueletoNumeros } from '@/components/painel/Esqueleto'

// Esqueleto da Coordenação com a forma do Resumo: cabeçalho, a linha de
// quatro números compactos e os dois cartões ("Para hoje" e as sessões).
export default function Loading() {
  return (
    <>
    <EcraDeArranque />
    <div className="fora-do-arranque mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8" aria-busy="true" aria-label="A carregar">
      <EsqueletoCabecalho />
      <div className="mt-6">
        <EsqueletoNumeros n={4} alto="h-16" className="grid-cols-2 lg:grid-cols-4" />
      </div>
      <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <EsqueletoLista linhas={4} />
        </div>
        <div className="lg:col-span-7">
          <EsqueletoLista linhas={4} />
        </div>
      </div>
    </div>
    </>
  )
}
