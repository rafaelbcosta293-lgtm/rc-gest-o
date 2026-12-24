import Ajuda from '@/components/Ajuda'
import { Barra, BarraOpcoes } from '@/components/Barra'
import { DIAS_A_ESPERA, DIAS_ENTRE_PEDIDOS, MIN_DIAS_DE_CASA, MIN_TREINOS_30_DIAS, type DadosRecomendacoes } from '@/lib/data/recomendacoes'
import { GrupoRecomendacoes } from './LinhasRecomendacoes'

export default function EcraRecomendacoes({ dados, opcoes }: { dados: DadosRecomendacoes; opcoes: { href: string; rotulo: string; ativo: boolean }[] }) {
  const { numeros } = dados
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight text-foreground">Recomendações</h1>
      <p className="mt-1 text-sm text-muted">
        Últimos {DIAS_ENTRE_PEDIDOS} dias: <b className="text-foreground">{numeros.pedidos}</b> {numeros.pedidos === 1 ? 'pedido' : 'pedidos'} ·{' '}
        <b className="text-foreground">{numeros.leads}</b> {numeros.leads === 1 ? 'lead recomendada' : 'leads recomendadas'} ·{' '}
        <b className="text-foreground">{numeros.ganhas}</b> {numeros.ganhas === 1 ? 'ganha' : 'ganhas'}
      </p>
      <Barra className="mt-5 w-fit max-w-full" rotulo="Recomendações">
        <BarraOpcoes segmentado opcoes={opcoes} />
      </Barra>
      <Seccao titulo="Boa altura para pedir" itens={dados.porPedir} vazio="Não há clientes a quem pedir agora." />
      {dados.aEspera.length > 0 && <Seccao titulo="À espera de resposta" itens={dados.aEspera} vazio="" />}
      <Ajuda className="mt-4">
        Aparecem os clientes ativos há pelo menos {MIN_DIAS_DE_CASA} dias e com {MIN_TREINOS_30_DIAS} ou mais treinos nos últimos 30 dias. Primeiro quem fez há pouco uma avaliação física,
        depois quem treina mais. Depois de &quot;Já pedi&quot;, o cliente fica {DIAS_A_ESPERA} dias à espera de resposta e só volta à lista ao fim de {DIAS_ENTRE_PEDIDOS} dias. Nada é enviado sozinho.
      </Ajuda>
    </div>
  )
}

function Seccao({ titulo, itens, vazio }: { titulo: string; itens: DadosRecomendacoes['porPedir']; vazio: string }) {
  return (
    <section className="mt-4 overflow-hidden rounded-2xl border border-border-subtle bg-surface">
      <header className="flex items-baseline gap-x-2.5 border-b border-border-subtle px-4 py-3">
        <h2 className="text-[15px] font-semibold text-foreground">{titulo}</h2>
        <span className="text-sm text-muted">{itens.length}</span>
      </header>
      {itens.length === 0 ? <p className="px-4 py-8 text-center text-sm text-muted">{vazio}</p> : <GrupoRecomendacoes itens={itens} />}
    </section>
  )
}
