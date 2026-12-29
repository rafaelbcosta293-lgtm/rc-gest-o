import Link from 'next/link'
import { ChevronRight, ClipboardList, MonitorPlay } from 'lucide-react'
import Cronometro from '@/components/Cronometro'
import ExerciciosDoPlano from '@/components/ExerciciosDoPlano'
import { Cartao, Etiqueta, Seccao, TituloPagina, Vazio, Voltar } from '@/components/ui'
import { contaAtual, planosDeTreino, registosDoPlano, totalAulasVirtuais } from '@/lib/dados'
import { dataCurta, hojeLisboa, instanteAtual } from '@/lib/datas'
import { plural } from '@/lib/vistas'

export const metadata = { title: 'Planos de treino' }

// Planos: todos os planos de treino que o estúdio preparou para o cliente
// (o mais recente primeiro, marcado "Atual") e, por baixo, as aulas em
// vídeo. Tocar num plano abre-o, para seguir durante a sessão.
export default async function PlanoPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const conta = await contaAtual()
  const { p } = await searchParams
  const hoje = hojeLisboa(instanteAtual())
  const [planos, totalVideos] = await Promise.all([planosDeTreino(), conta.aulas_virtuais ? totalAulasVirtuais() : Promise.resolve(0)])

  const plano = p ? planos.find((x) => x.id === p) : undefined
  if (plano) {
    const registos = await registosDoPlano(plano.id, hoje)
    return (
      // Espaço em baixo para o botão do descanso não tapar "Concluir treino".
      <div className="pb-16">
        <Voltar href="/plano">Planos</Voltar>
        <TituloPagina titulo={plano.titulo} subtitulo={`${plano.autor ? `Preparado por ${plano.autor} · ` : ''}${dataCurta(plano.data, hoje)}`} />
        <ExerciciosDoPlano key={plano.id} planoId={plano.id} hoje={hoje} exercicios={plano.exercicios} registoHoje={registos.hoje} anterior={registos.anterior} />
        <Cronometro />
      </div>
    )
  }

  return (
    <div className="rc-cascata">
      <TituloPagina titulo="Planos" />

      {planos.length === 0 ? (
        <div className="mt-4">
          <Vazio Icone={ClipboardList} titulo="Ainda não tem um plano aqui">
            Os planos do seu treinador aparecem aqui.
          </Vazio>
        </div>
      ) : (
        <Cartao className="mt-4 divide-y divide-border/60 overflow-hidden">
          {planos.map((x, i) => (
            <Link key={x.id} href={`/plano?p=${x.id}`} className="flex items-center gap-3.5 px-4 py-3.5 transition-colors duration-150 active:bg-soft active:duration-0">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${i === 0 ? 'avatar' : 'bg-soft text-muted'}`}>
                <ClipboardList className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-start gap-2">
                  <span className="line-clamp-2 leading-snug font-semibold">{x.titulo}</span>
                  {i === 0 && <Etiqueta tom="ouro">Atual</Etiqueta>}
                </span>
                <span className="mt-0.5 block text-sm leading-snug text-muted">
                  {dataCurta(x.data, hoje)} · {plural(x.exercicios.length, 'exercício', 'exercícios')}
                  {x.autor ? ` · ${x.autor}` : ''}
                </span>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-faint" />
            </Link>
          ))}
        </Cartao>
      )}

      {conta.aulas_virtuais && (
        <Seccao titulo="Aulas virtuais">
          <Link href="/videos" className="cartao flex items-center gap-3.5 rounded-[18px] p-4 transition-transform duration-300 active:scale-[.98] active:duration-100">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-petroleo/15 text-petroleo">
              <MonitorPlay className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">Aulas virtuais</span>
              {totalVideos > 0 && <span className="mt-0.5 block text-sm leading-snug text-muted">{plural(totalVideos, 'aula', 'aulas')}</span>}
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-faint" />
          </Link>
        </Seccao>
      )}
    </div>
  )
}
