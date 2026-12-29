import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Play } from 'lucide-react'
import LeitorVideo from '@/components/LeitorVideo'
import { Cartao, Etiqueta, Seccao, Voltar } from '@/components/ui'
import { aulasVirtuais, contaAtual } from '@/lib/dados'
import { capaDoVideo, resumoDaAula } from '@/lib/videos'

export const metadata = { title: 'Aula virtual' }

// Uma aula em vídeo: o leitor, a descrição e as outras aulas da mesma
// categoria. Quem não tem o serviço não recebe aula nenhuma da base de
// dados — a página dá "não encontrada".
export default async function VideoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  await contaAtual()
  const aulas = await aulasVirtuais()
  const aula = aulas.find((a) => a.id === id)
  if (!aula) notFound()
  const outras = aulas.filter((a) => a.categoria === aula.categoria && a.id !== aula.id)

  return (
    <div>
      <Voltar href="/videos">Aulas virtuais</Voltar>

      {/* O vídeo ocupa a largura toda do ecrã, sem margens. */}
      <div className="-mx-4 mt-1 sm:mx-0 sm:overflow-hidden sm:rounded-2xl">
        <LeitorVideo key={aula.id} youtubeId={aula.youtube_id} titulo={aula.titulo} capa={capaDoVideo(aula.id, true)} />
      </div>

      <div className="mt-4">
        <div className="flex flex-wrap items-center gap-2">
          <Etiqueta tom="info">{aula.categoria}</Etiqueta>
          {resumoDaAula(aula) && <span className="text-sm text-muted">{resumoDaAula(aula)}</span>}
        </div>
        <h1 className="mt-2 text-[1.45rem] leading-tight font-semibold tracking-tight">{aula.titulo}</h1>
        {aula.descricao && <p className="mt-2 text-[0.95rem] leading-relaxed whitespace-pre-line text-muted">{aula.descricao}</p>}
      </div>

      {outras.length > 0 && (
        <Seccao titulo={`Mais em ${aula.categoria}`}>
          <Cartao className="divide-y divide-border/60 overflow-hidden">
            {outras.map((a) => (
              <Link key={a.id} href={`/videos/${a.id}`} className="flex items-center gap-3.5 p-3 transition-colors duration-150 active:bg-soft active:duration-0">
                <span className="relative block aspect-video w-24 bg-soft shrink-0 overflow-hidden rounded-lg">
                  {/* eslint-disable-next-line @next/next/no-img-element -- capa servida pela app */}
                  <img src={capaDoVideo(a.id)} alt="" width={480} height={270} loading="lazy" decoding="async" className="relative z-[1] h-full w-full object-cover" />
                  <span className="absolute inset-0 z-[1] flex items-center justify-center bg-black/15">
                    <span className="vidro-pilula flex h-7 w-7 items-center justify-center rounded-full text-foreground">
                      <Play className="h-3.5 w-3.5 translate-x-px fill-current" />
                    </span>
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 text-[0.95rem] leading-snug font-semibold">{a.titulo}</span>
                  {resumoDaAula(a) && <span className="mt-0.5 block text-sm text-muted">{resumoDaAula(a)}</span>}
                </span>
              </Link>
            ))}
          </Cartao>
        </Seccao>
      )}
    </div>
  )
}
