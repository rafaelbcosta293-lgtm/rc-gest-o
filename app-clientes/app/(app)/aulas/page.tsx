import { redirect } from 'next/navigation'

// Endereço antigo: as aulas para reservar estão agora em Marcações.
export default function AulasPage() {
  redirect('/marcacoes#reservar')
}
