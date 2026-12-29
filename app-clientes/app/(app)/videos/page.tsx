import Link from 'next/link'
import { MonitorPlay, Play } from 'lucide-react'
import { Cartao, Seccao, TituloPagina, Vazio, Voltar } from '@/components/ui'
import { aulasVirtuais, contaAtual, totalAulasVirtuais } from '@/lib/dados'
import { ancora, capaDoVideo, porCategoria, resumoDaAula } from '@/lib/videos'
import { plural } from '@/lib/vistas'

export const metadata = { title: 'Aulas virtuais' }

// Aulas virtuais: a biblioteca de aulas em vídeo, por categoria. Só para
// quem tem o serviço; aos outros explica-se o que é e como aderir.
export default async function VideosPage() {
  const conta = await contaAtual()

  if (!conta.aulas_virtuais) {
    const total = await totalAulasVirtuais()
    return (
      <div>
        <Voltar href="/descobrir">Descobrir</Voltar>
        <TituloPagina titulo="Aulas virtuais" />
        <div className="vidro-escuro mt-4 rounded-3xl p-5">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-brand">
            <MonitorPlay className="h-5 w-5" />
          </span>
          <p className="mt-4 text-lg leading-snug font-semibold">Treine em casa, quando quiser</p>
          <p className="mt-1.5 text-sm leading-snug text-white/75">
            {total > 0
              ? `${plural(total, 'aula em vídeo', 'aulas em vídeo')} com os nossos treinadores, sempre disponíveis aqui na app.`
              : 'Aulas em vídeo com os nossos treinadores, sempre disponíveis aqui na app.'}
          </p>
          <p className="mt-4 text-sm leading-snug text-white/75">
            As Aulas Virtuais são um serviço à parte. Para aderir, fale connosco no estúdio de {conta.estudio_nome}.
          </p>
        </div>
      </div>
    )
  }

  const aulas = await aulasVirtuais()
  const grupos = porCategoria(aulas)

  return (
    <div className="rc-cascata">
      <Voltar href="/plano">Planos</Voltar>
      <TituloPagina titulo="Aulas virtuais" />

      {aulas.length === 0 ? (
        <div className="mt-6">
          <Vazio Icone={MonitorPlay} titulo="Ainda não há aulas">
            As primeiras aulas em vídeo estão a chegar.
          </Vazio>
        </div>
      ) : (
        <>
          {grupos.length > 1 && (
            <nav aria-label="Categorias" className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
              {grupos.map((g) => (
                <a
                  key={g.categoria}
                  href={`#${ancora(g.categoria)}`}
                  className="botao botao-secundario botao-compacto shrink-0 whitespace-nowrap"
                >
                  {g.categoria}
                </a>
              ))}
            </nav>
          )}

          {grupos.map((g) => (
            <Seccao key={g.categoria} id={ancora(g.categoria)} titulo={`${g.categoria} · ${g.aulas.length}`}>
              <Cartao className="divide-y divide-border/60 overflow-hidden">
                {g.aulas.map((a) => (
                  <Link key={a.id} href={`/videos/${a.id}`} className="flex items-center gap-3.5 p-3 transition-colors duration-150 active:bg-soft active:duration-0">
                    <span className="relative block aspect-video w-[7.25rem] shrink-0 overflow-hidden rounded-xl bg-soft">
                      {/* eslint-disable-next-line @next/next/no-img-element -- capa servida pela app */}
                      <img src={capaDoVideo(a.id)} alt="" width={480} height={270} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/15">
                        <span className="vidro-pilula flex h-8 w-8 items-center justify-center rounded-full text-foreground">
                          <Play className="h-4 w-4 translate-x-px fill-current" />
                        </span>
                      </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 leading-snug font-semibold">{a.titulo}</span>
                      {resumoDaAula(a) && <span className="mt-1 block text-sm text-muted">{resumoDaAula(a)}</span>}
                    </span>
                  </Link>
                ))}
              </Cartao>
            </Seccao>
          ))}
        </>
      )}
    </div>
  )
}
