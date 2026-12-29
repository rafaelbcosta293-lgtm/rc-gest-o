import ListaPedidos, { PEDIDOS_DE_DESCOBRIR } from '@/components/ListaPedidos'
import OutrosServicos, { AVALIACAO_EXTRA } from '@/components/OutrosServicos'
import { TituloPagina } from '@/components/ui'
import { contaAtual, pedidosEmCurso, servicosDoEstudio } from '@/lib/dados'
import { instanteAtual } from '@/lib/datas'

export const metadata = { title: 'Descobrir' }

// Descobrir: os serviços do estúdio que o cliente ainda não tem, a
// avaliação física extra e o voucher de oferta, uns por baixo dos outros.
// Saiu do Hoje para o Hoje ficar só com o que o cliente usa (pedido do
// Rafael, 18 de dezembro de 2026).
export default async function DescobrirPage() {
  const conta = await contaAtual()
  const agora = instanteAtual()
  const [servicos, pedidos] = await Promise.all([servicosDoEstudio(), pedidosEmCurso()])
  // As aulas em vídeo contam à parte (são uma opção da conta).
  const tem = new Set([...(conta.servicos ?? []), ...(conta.aulas_virtuais ? ['Aulas Virtuais'] : [])])
  const outros = [...servicos.filter((s) => conta.servicos != null && !tem.has(s.nome)), AVALIACAO_EXTRA]

  return (
    <div className="rc-cascata">
      <TituloPagina titulo="Descobrir" subtitulo={conta.estudio_nome} />
      <ListaPedidos pedidos={pedidos} tipos={PEDIDOS_DE_DESCOBRIR} agora={agora} />
      <OutrosServicos servicos={outros} contaId={conta.id} servicosVoucher={servicos.map((s) => s.nome)} />
    </div>
  )
}
