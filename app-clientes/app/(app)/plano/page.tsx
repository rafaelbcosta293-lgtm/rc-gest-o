import Link from 'next/link'
import { ClipboardList } from 'lucide-react'
import Cronometro from '@/components/Cronometro'
import ExerciciosDoPlano from '@/components/ExerciciosDoPlano'
import { TituloPagina, Vazio } from '@/components/ui'
import { contaAtual, planosDeTreino, registosDoPlano } from '@/lib/dados'
import { dataCurta, hojeLisboa, instanteAtual } from '@/lib/datas'

export const metadata = { title: 'Plano de treino' }

// O plano de treino que o estúdio preparou para o cliente (ex.: o plano
// individual de quem faz Treino Acompanhado), para seguir no telemóvel
// durante a sessão. Com mais de um plano, escolhe-se em cima.
export default async function PlanoPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  await contaAtual()
  const { p } = await searchParams
  const hoje = hojeLisboa(instanteAtual())
  const planos = await planosDeTreino()

  if (planos.length === 0) {
    return (
      <div>
        <TituloPagina titulo="Plano de treino" />
        <div className="mt-6">
          <Vazio Icone={ClipboardList} titulo="Ainda não tem um plano aqui">
            O plano do seu treinador aparece aqui.
          </Vazio>
        </div>
      </div>
    )
  }

  const plano = planos.find((x) => x.id === p) ?? planos[0]
  const registos = await registosDoPlano(plano.id, hoje)
  return (
    <div>
      <TituloPagina
        titulo={plano.titulo}
        subtitulo={`${plano.autor ? `Preparado por ${plano.autor} · ` : ''}${dataCurta(plano.data, hoje)}`}
      />

      {planos.length > 1 && (
        <nav aria-label="Os meus planos" className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {planos.map((x) => {
            const ativo = x.id === plano.id
            return (
              <Link
                key={x.id}
                href={`/plano?p=${x.id}`}
                replace
                scroll={false}
                aria-current={ativo ? 'page' : undefined}
                className={`inline-flex h-10 shrink-0 items-center rounded-full px-4 text-sm font-semibold whitespace-nowrap ${
                  ativo ? 'bg-zinc-900 text-white' : 'bg-surface text-foreground ring-1 ring-border active:bg-soft'
                }`}
              >
                {x.titulo}
              </Link>
            )
          })}
        </nav>
      )}

      <ExerciciosDoPlano key={plano.id} planoId={plano.id} hoje={hoje} exercicios={plano.exercicios} registoHoje={registos.hoje} anterior={registos.anterior} />
      <Cronometro />
    </div>
  )
}
