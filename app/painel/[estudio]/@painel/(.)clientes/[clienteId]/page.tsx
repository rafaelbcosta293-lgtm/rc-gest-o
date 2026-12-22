import PainelLateral from '@/components/PainelLateral'
import IrComoPagina from '@/components/IrComoPagina'
import FichaCompletaClientePage from '@/app/painel/[estudio]/clientes/[clienteId]/page'

// Ficha do cliente num painel que desliza da direita, por cima da página
// onde se estava (fase 3 da renovação). Só acontece ao navegar dentro da
// app: abrir o endereço direto ou recarregar mostra a ficha como página.
// As fichas têm um id (uuid). "Retenção" e "Aniversários" também vivem em
// /clientes/… e o Next apanhá-las-ia aqui: essas abrem como página.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function FichaNoPainel(props: {
  params: Promise<{ estudio: string; clienteId: string }>
  searchParams: Promise<{ error?: string; app?: string; link?: string; motivo?: string }>
}) {
  const { estudio, clienteId } = await props.params
  if (!UUID.test(clienteId)) return <IrComoPagina href={`/painel/${estudio}/clientes/${clienteId}`} />
  return (
    <PainelLateral titulo="Ficha do cliente">
      <FichaCompletaClientePage
        params={props.params}
        searchParams={props.searchParams}
      />
    </PainelLateral>
  )
}
