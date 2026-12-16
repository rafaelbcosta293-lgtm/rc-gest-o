import { redirect } from 'next/navigation'

// Endereço antigo: o conteúdo passou para outro separador.
export default function TreinosPage() {
  redirect('/marcacoes')
}
