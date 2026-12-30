import EcraDeArranque from '@/components/EcraDeArranque'
import { EsqueletoLista, EsqueletoNumeros } from '@/components/painel/Esqueleto'

// Esqueleto das páginas do estúdio: título com a pesquisa ao lado, a fila
// de números pequenos e a lista (clientes, pagamentos, leads). Fica dentro
// da moldura do estúdio (menu e barra), que não volta a carregar.
export default function Loading() {
  return (
    <>
    <EcraDeArranque />
    <div className="fora-do-arranque px-4 py-4 sm:px-6" aria-busy="true" aria-label="A carregar">
      <div className="flex flex-wrap items-center gap-3">
        <div className="esqueleto h-8 w-48 rounded-xl" />
        <div className="esqueleto ml-auto h-10 w-full rounded-xl sm:w-72" />
      </div>
      <div className="mt-3">
        <EsqueletoNumeros n={6} alto="h-[60px] sm:h-[68px]" className="grid-cols-3 gap-2 lg:grid-cols-6" />
      </div>
      <div className="mt-4">
        <EsqueletoLista linhas={8} />
      </div>
    </div>
    </>
  )
}
