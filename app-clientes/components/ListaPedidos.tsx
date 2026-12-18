import { Cartao, Etiqueta, Seccao, type Tom } from '@/components/ui'
import type { Pedido } from '@/lib/dados'

const PEDIDO: Record<string, string> = {
  inscrever_aula: 'Reserva de aula',
  cancelar_aula: 'Cancelamento de aula',
  desmarcar_treino: 'Desmarcação de treino',
  lista_espera: 'Lista de espera',
  sair_lista_espera: 'Saída da lista de espera',
  responder_aviso: 'Resposta a um aviso',
  interesse_servico: 'Pedido de informações',
  voucher: 'Voucher de oferta',
  marcar_nutricao: 'Consulta de nutrição',
  desmarcar_nutricao: 'Desmarcação de consulta',
  confirmar_nutricao: 'Confirmação de consulta',
}
// Nestes, a resposta do estúdio diz o que aconteceu (ex.: a posição na lista).
const MOSTRA_RESPOSTA = new Set(['lista_espera', 'responder_aviso', 'interesse_servico', 'voucher', 'marcar_nutricao', 'confirmar_nutricao'])
const ESTADO_PEDIDO: Record<string, { texto: string; tom: Tom }> = {
  pendente: { texto: 'A confirmar', tom: 'espera' },
  em_analise: { texto: 'Com a equipa', tom: 'espera' },
  aceite: { texto: 'Confirmado', tom: 'ok' },
  recusado: { texto: 'Recusado', tom: 'erro' },
}

// Os pedidos que ainda esperam resposta e os das últimas 24 horas, dos
// tipos dados. Cada página mostra só os seus (Marcações: reservas e
// desmarcações; Descobrir: informações e vouchers).
export default function ListaPedidos({ pedidos, tipos, agora }: { pedidos: Pedido[]; tipos: string[]; agora: Date }) {
  const recentes = pedidos
    .filter((p) => tipos.includes(p.tipo))
    .filter((p) => p.estado === 'pendente' || p.estado === 'em_analise' || new Date(p.criado_em).getTime() > agora.getTime() - 86400_000)
    .slice(0, 3)
  if (recentes.length === 0) return null
  return (
    <Seccao titulo="Pedidos">
      <Cartao className="divide-y divide-border">
        {recentes.map((p) => {
          const e = ESTADO_PEDIDO[p.estado] ?? ESTADO_PEDIDO.pendente
          return (
            <div key={p.id} className="px-4 py-3.5">
              <div className="flex items-center justify-between gap-3">
                <p className="font-semibold">{PEDIDO[p.tipo] ?? 'Pedido'}</p>
                <Etiqueta tom={e.tom}>{e.texto}</Etiqueta>
              </div>
              {p.resposta && (p.estado === 'recusado' || (p.estado === 'aceite' && MOSTRA_RESPOSTA.has(p.tipo))) && (
                <p className="mt-1 text-sm leading-snug text-muted">{p.resposta}</p>
              )}
            </div>
          )
        })}
      </Cartao>
    </Seccao>
  )
}

export const PEDIDOS_DAS_MARCACOES = [
  'inscrever_aula',
  'cancelar_aula',
  'desmarcar_treino',
  'lista_espera',
  'sair_lista_espera',
  'responder_aviso',
  'marcar_nutricao',
  'desmarcar_nutricao',
  'confirmar_nutricao',
]
export const PEDIDOS_DE_DESCOBRIR = ['interesse_servico', 'voucher']
