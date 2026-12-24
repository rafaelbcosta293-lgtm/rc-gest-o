import { Check, CircleAlert, Clock } from 'lucide-react'
import type { ConfirmacaoHorario } from '@/lib/data/avisosHorario'
import { ESTILO_EM_ATRASO, ESTILO_PAGO, ESTILO_POR_PAGAR } from '@/lib/estiloEstado'

// Na Coordenação, por cima da grelha: quem já confirmou o horário desta
// semana, quem indicou um erro (com o que escreveu) e quem falta
// (pedido do Rafael, 24 dez 2026). Mesmas marcas do resto da app: verde
// com visto = confirmado, contorno dourado com relógio = por confirmar,
// vermelho com "!" = erro.
const hora = (iso: string) =>
  new Intl.DateTimeFormat('pt-PT', { timeZone: 'Europe/Lisbon', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    .format(new Date(iso))
    .replace(',', '')

export default function ConfirmacoesHorario({ lista }: { lista: ConfirmacaoHorario[] }) {
  if (lista.length === 0) return null
  const confirmados = lista.filter((c) => c.estado === 'confirmado').length
  const erros = lista.filter((c) => c.estado === 'erro')
  return (
    <div className="mt-3">
      <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">
        Confirmações · {confirmados} de {lista.length}
      </p>
      <ul className="mt-1.5 flex flex-wrap gap-1.5">
        {lista.map((c) => {
          const estilo = c.estado === 'confirmado' ? ESTILO_PAGO : c.estado === 'erro' ? ESTILO_EM_ATRASO : ESTILO_POR_PAGAR
          const Icone = c.estado === 'confirmado' ? Check : c.estado === 'erro' ? CircleAlert : Clock
          const titulo =
            c.estado === 'confirmado' && c.quando
              ? `Confirmou a ${hora(c.quando)}`
              : c.estado === 'erro'
                ? `Indicou um erro${c.quando ? ` a ${hora(c.quando)}` : ''}`
                : 'Ainda não confirmou'
          return (
            <li key={c.perfilId} title={titulo} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${estilo}`}>
              <Icone className="h-3.5 w-3.5" aria-hidden /> {c.nome.split(' ')[0]}
              <span className="sr-only">: {titulo}</span>
            </li>
          )
        })}
      </ul>
      {erros.map((c) => (
        <p key={c.perfilId} className="mt-1.5 text-sm text-red-700 dark:text-red-400">
          <span className="font-semibold">{c.nome}:</span> {c.problema}
        </p>
      ))}
    </div>
  )
}
