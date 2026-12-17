import { Apple, BicepsFlexed, Flower2, MonitorPlay, Sparkles, UsersRound, type LucideIcon } from 'lucide-react'
import BotaoPedido from './BotaoPedido'
import Carrossel from './Carrossel'
import { Seccao } from './ui'
import type { ServicoEstudio } from '@/lib/dados'

// Cada serviço com cor viva, ícone e frase próprios, como os cartões de
// produtos das apps dos bancos e das lojas. A cor mais escura fica do lado
// do texto (em cima, à esquerda) para se ler bem.
type Tema = { icone: LucideIcon; frase: string; fundo: string; luz: string; tinta: string }
const fundo = (escura: string, meio: string, clara: string, mancha: string) =>
  `radial-gradient(110% 85% at 100% 100%, ${mancha} 0%, transparent 60%), linear-gradient(140deg, ${escura} 0%, ${meio} 55%, ${clara} 100%)`
const TEMAS: Record<string, Tema> = {
  'Treino Personalizado': {
    icone: BicepsFlexed,
    frase: 'Resultados ao seu ritmo',
    fundo: fundo('#a8160f', '#e4480c', '#f97316', '#ffb020'),
    luz: '#ffd166',
    tinta: '#c2410c',
  },
  'Treino Acompanhado': {
    icone: UsersRound,
    frase: 'Motivação a dobrar',
    fundo: fundo('#3b0f8c', '#6d28d9', '#9333ea', '#f472b6'),
    luz: '#f0abfc',
    tinta: '#6d28d9',
  },
  Pilates: {
    icone: Flower2,
    frase: 'Mexa-se melhor no dia a dia',
    fundo: fundo('#8a1046', '#d0246e', '#ec4899', '#fda4af'),
    luz: '#ffe4e6',
    tinta: '#be185d',
  },
  'Nutrição': {
    icone: Apple,
    frase: 'Coma melhor, sem complicar',
    fundo: fundo('#04563f', '#058a5f', '#16a34a', '#bef264'),
    luz: '#d9f99d',
    tinta: '#047857',
  },
  'Aulas Virtuais': {
    icone: MonitorPlay,
    frase: 'Treine onde estiver',
    fundo: fundo('#172f7a', '#1d4ed8', '#2563eb', '#67e8f9'),
    luz: '#a5f3fc',
    tinta: '#1d4ed8',
  },
}
const TEMA_BASE: Tema = { icone: Sparkles, frase: 'Conheça este serviço', fundo: fundo('#17171a', '#2c2a26', '#5b4a22', '#d9b96a'), luz: '#d9b96a', tinta: '#17171a' }

// Os serviços do estúdio que o cliente ainda não tem, numa montra que
// passa sozinha. "Quero saber mais" cria uma tarefa para hoje na gestão,
// para a equipa ligar ao cliente; o botão volta ao início, para se poder
// pedir de novo noutro dia.
export default function OutrosServicos({ servicos, contaId }: { servicos: ServicoEstudio[]; contaId: string }) {
  if (servicos.length === 0) return null
  return (
    <Seccao titulo="Descubra mais no estúdio">
      <Carrossel rotulo="Outros serviços do estúdio">
        {servicos.map((s) => {
          const t = TEMAS[s.nome] ?? TEMA_BASE
          const Icone = t.icone
          return (
            <article
              key={s.nome}
              className="vitrine-cartao relative isolate flex h-full min-h-[13.5rem] flex-col overflow-hidden rounded-3xl p-5 text-white shadow-[0_14px_30px_-14px_rgba(23,23,26,0.55)]"
              style={{ background: t.fundo }}
            >
              {/* Decoração: círculos de luz que se mexem devagar e o ícone grande ao canto. */}
              <span aria-hidden className="vitrine-luz pointer-events-none absolute -top-12 -right-10 -z-10 h-44 w-44 rounded-full opacity-40 blur-2xl" style={{ background: t.luz }} />
              <span aria-hidden className="vitrine-luz-2 pointer-events-none absolute -bottom-16 left-6 -z-10 h-36 w-36 rounded-full opacity-25 blur-2xl" style={{ background: t.luz }} />
              <Icone aria-hidden strokeWidth={1.3} className="vitrine-icone pointer-events-none absolute -right-4 -bottom-4 -z-10 h-36 w-36 text-white/25 drop-shadow-[0_6px_18px_rgba(0,0,0,0.18)]" />
              <span aria-hidden className="vitrine-reflexo pointer-events-none absolute inset-0 -z-10" />

              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white shadow-[0_6px_16px_-6px_rgba(0,0,0,0.35)]">
                <Icone className="h-6 w-6" strokeWidth={2.2} style={{ color: t.tinta }} />
              </span>
              <p className="mt-3 text-[0.8rem] font-semibold tracking-[0.06em] text-white/85 uppercase">{s.nome}</p>
              <p className="mt-0.5 text-[1.3rem] leading-tight font-bold tracking-tight">{t.frase}</p>
              {s.descricao && <p className="mt-1.5 flex-1 text-sm leading-snug text-white/90">{s.descricao}</p>}
              <div className="mt-4">
                <BotaoPedido
                  tipo="interesse_servico"
                  alvo={contaId}
                  notaFixa={s.nome}
                  rotulo="Quero saber mais"
                  variante="claro"
                  sobreEscuro
                  voltarApos={6000}
                  confirmar={{
                    titulo: `Saber mais sobre ${s.nome}?`,
                    texto: 'A equipa do estúdio contacta-o para explicar como funciona.',
                    botao: 'Pedir contacto',
                  }}
                />
              </div>
            </article>
          )
        })}
      </Carrossel>
    </Seccao>
  )
}
