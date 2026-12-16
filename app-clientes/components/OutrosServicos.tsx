import { CircleCheck } from 'lucide-react'
import BotaoPedido from './BotaoPedido'
import { Seccao } from './ui'
import type { ServicoEstudio } from '@/lib/dados'

// Os serviços do estúdio que o cliente ainda não tem, numa faixa que
// desliza para o lado. "Quero saber mais" faz um pedido à equipa, que
// liga ao cliente.
export default function OutrosServicos({ servicos, contaId, pedidos }: { servicos: ServicoEstudio[]; contaId: string; pedidos: Set<string> }) {
  if (servicos.length === 0) return null
  return (
    <Seccao titulo="Outros serviços do estúdio">
      <ul className="sem-barra -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2">
        {servicos.map((s) => (
          <li key={s.nome} className="flex w-[15.5rem] shrink-0 snap-start flex-col rounded-2xl bg-surface p-4 shadow-card ring-1 ring-border">
            <p className="font-semibold">{s.nome}</p>
            {s.descricao && <p className="mt-1 flex-1 text-sm leading-snug text-muted">{s.descricao}</p>}
            <div className="mt-3">
              {pedidos.has(s.nome) ? (
                <p className="flex h-12 items-center gap-2 text-sm font-medium text-emerald-800">
                  <CircleCheck className="h-[1.1rem] w-[1.1rem]" /> Pedido enviado
                </p>
              ) : (
                <BotaoPedido
                  tipo="interesse_servico"
                  alvo={contaId}
                  notaFixa={s.nome}
                  rotulo="Quero saber mais"
                  variante="secundario"
                  largo
                  confirmar={{
                    titulo: `Saber mais sobre ${s.nome}?`,
                    texto: 'A equipa do estúdio contacta-o para explicar como funciona.',
                    botao: 'Pedir contacto',
                  }}
                />
              )}
            </div>
          </li>
        ))}
      </ul>
    </Seccao>
  )
}
