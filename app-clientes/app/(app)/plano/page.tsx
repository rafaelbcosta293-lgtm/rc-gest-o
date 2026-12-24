import Link from 'next/link'
import { ChevronLeft, ChevronRight, ClipboardList, MonitorPlay } from 'lucide-react'
import Cronometro from '@/components/Cronometro'
import ExerciciosDoPlano from '@/components/ExerciciosDoPlano'
import { Cartao, Etiqueta, Seccao, TituloPagina, Vazio } from '@/components/ui'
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
        <Link href="/plano" className="-ml-1 inline-flex h-11 items-center gap-0.5 pt-1 text-sm font-semibold text-muted active:text-foreground">
          <ChevronLeft className="h-4 w-4" /> Planos
        </Link>
        <TituloPagina titulo={plano.titulo} subtitulo={`${plano.autor ? `Preparado por ${plano.autor} · ` : ''}${dataCurta(plano.data, hoje)}`} />
        <ExerciciosDoPlano key={plano.id} planoId={plano.id} hoje={hoje} exercicios={plano.exercicios} registoHoje={registos.hoje} anterior={registos.anterior} />
        <Cronometro />
      </div>
    )
  }

  return (
    <div>
      <TituloPagina titulo="Planos" />

      {planos.length === 0 ? (
        <div className="mt-4">
          <Vazio Icone={ClipboardList} titulo="Ainda não tem um plano aqui">
            Os planos do seu treinador aparecem aqui.
          </Vazio>
        </div>
      ) : (
        <Cartao className="mt-4 divide-y divide-border">
          {planos.map((x, i) => (
            <Link key={x.id} href={`/plano?p=${x.id}`} className="flex items-center gap-3.5 px-4 py-3.5 active:bg-soft">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${i === 0 ? 'bg-zinc-900 text-brand dark:bg-soft' : 'bg-soft text-muted'}`}>
                <ClipboardList className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate font-semibold">{x.titulo}</span>
                  {i === 0 && <Etiqueta tom="ok">Atual</Etiqueta>}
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
          <Link href="/videos" className="flex items-center gap-3.5 rounded-2xl bg-surface p-4 shadow-card ring-1 ring-border active:bg-soft">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-brand dark:bg-soft">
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
