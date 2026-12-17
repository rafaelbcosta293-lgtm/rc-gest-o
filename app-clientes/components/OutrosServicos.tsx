import { CircleCheck, Dumbbell, MonitorPlay, PersonStanding, Salad, Sparkles, UsersRound, type LucideIcon } from 'lucide-react'
import BotaoPedido from './BotaoPedido'
import Carrossel from './Carrossel'
import { Seccao } from './ui'
import type { ServicoEstudio } from '@/lib/dados'

// Cada serviço com a sua cor, ícone e frase curta, como os cartões de
// produtos das apps dos bancos e das lojas.
type Tema = { icone: LucideIcon; frase: string; fundo: string; brilho: string }
const TEMAS: Record<string, Tema> = {
  'Treino Personalizado': {
    icone: Dumbbell,
    frase: 'Resultados ao seu ritmo',
    fundo: 'linear-gradient(135deg, #17171a 0%, #2c2a26 55%, #5b4a22 100%)',
    brilho: '#d9b96a',
  },
  'Treino Acompanhado': {
    icone: UsersRound,
    frase: 'Motivação a dobrar',
    fundo: 'linear-gradient(135deg, #6b4f14 0%, #9a7524 55%, #c9a24a 100%)',
    brilho: '#ffe7a8',
  },
  Pilates: {
    icone: PersonStanding,
    frase: 'Mexa-se melhor no dia a dia',
    fundo: 'linear-gradient(135deg, #2f4a3c 0%, #4b6b58 55%, #7f9a7f 100%)',
    brilho: '#d6ecd2',
  },
  'Nutrição': {
    icone: Salad,
    frase: 'Coma melhor, sem complicar',
    fundo: 'linear-gradient(135deg, #7a3418 0%, #a8512b 55%, #d2814f 100%)',
    brilho: '#ffd9bf',
  },
  'Aulas Virtuais': {
    icone: MonitorPlay,
    frase: 'Treine onde estiver',
    fundo: 'linear-gradient(135deg, #1f2a4d 0%, #34457a 55%, #5d6fa8 100%)',
    brilho: '#cfd8ff',
  },
}
const TEMA_BASE: Tema = { icone: Sparkles, frase: 'Conheça este serviço', fundo: 'linear-gradient(135deg, #17171a, #3a3833)', brilho: '#d9b96a' }

// Os serviços do estúdio que o cliente ainda não tem, numa montra que
// passa sozinha. "Quero saber mais" faz um pedido à equipa, que liga ao
// cliente.
export default function OutrosServicos({ servicos, contaId, pedidos }: { servicos: ServicoEstudio[]; contaId: string; pedidos: Set<string> }) {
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
              className="vitrine-cartao relative isolate flex h-full min-h-[13.5rem] flex-col overflow-hidden rounded-3xl p-5 text-white shadow-[0_10px_30px_-12px_rgba(23,23,26,0.45)]"
              style={{ background: t.fundo }}
            >
              {/* Decoração: círculos de luz que se mexem devagar e o ícone grande ao canto. */}
              <span aria-hidden className="vitrine-luz pointer-events-none absolute -top-10 -right-8 -z-10 h-40 w-40 rounded-full opacity-30 blur-2xl" style={{ background: t.brilho }} />
              <span aria-hidden className="vitrine-luz-2 pointer-events-none absolute -bottom-14 -left-10 -z-10 h-36 w-36 rounded-full opacity-20 blur-2xl" style={{ background: t.brilho }} />
              <Icone aria-hidden strokeWidth={1.4} className="vitrine-icone pointer-events-none absolute -right-3 -bottom-3 -z-10 h-32 w-32 text-white/15" />
              <span aria-hidden className="vitrine-reflexo pointer-events-none absolute inset-0 -z-10" />

              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur-sm">
                <Icone className="h-5 w-5" style={{ color: t.brilho }} />
              </span>
              <p className="mt-3 text-[0.8rem] font-semibold tracking-[0.06em] text-white/75 uppercase">{s.nome}</p>
              <p className="mt-0.5 text-[1.3rem] leading-tight font-bold tracking-tight">{t.frase}</p>
              {s.descricao && <p className="mt-1.5 flex-1 text-sm leading-snug text-white/80">{s.descricao}</p>}
              <div className="mt-4">
                {pedidos.has(s.nome) ? (
                  <p className="flex h-12 items-center gap-2 text-sm font-semibold text-white">
                    <CircleCheck className="h-[1.1rem] w-[1.1rem]" style={{ color: t.brilho }} /> Pedido enviado. Vamos contactá-lo.
                  </p>
                ) : (
                  <BotaoPedido
                    tipo="interesse_servico"
                    alvo={contaId}
                    notaFixa={s.nome}
                    rotulo="Quero saber mais"
                    variante="claro"
                    sobreEscuro
                    confirmar={{
                      titulo: `Saber mais sobre ${s.nome}?`,
                      texto: 'A equipa do estúdio contacta-o para explicar como funciona.',
                      botao: 'Pedir contacto',
                    }}
                  />
                )}
              </div>
            </article>
          )
        })}
      </Carrossel>
    </Seccao>
  )
}
