import { EsqueletoCabecalho, EsqueletoNumeros } from '@/components/painel/Esqueleto'
import EcraDeArranque from '@/components/EcraDeArranque'

// Enquanto a página carrega (escolha de estúdio e páginas sem esqueleto
// próprio): o esqueleto do que vem aí, com um brilho a passar por cima,
// em vez de caixas a piscar. As áreas têm o seu (admin, coordenação,
// estúdio), com a forma das páginas delas.
export default function Loading() {
  return (
    <>
    {/* Na primeira abertura da app: o ecrã de arranque por cima. */}
    <EcraDeArranque />
    <div className="fora-do-arranque mx-auto max-w-6xl px-4 py-10" aria-busy="true" aria-label="A carregar">
      <EsqueletoCabecalho />
      <div className="mt-8">
        <EsqueletoNumeros />
      </div>
      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="esqueleto h-64 rounded-2xl lg:col-span-2" />
        <div className="esqueleto h-64 rounded-2xl" />
      </div>
    </div>
    </>
  )
}
