import Link from 'next/link'
import { Sparkles } from 'lucide-react'
import BotaoPedido from './BotaoPedido'
import QuandoVisivel from './QuandoVisivel'
import OferecerVoucher from './OferecerVoucher'
import IlustracaoServico, { temIlustracao } from './IlustracaoServico'
import type { ServicoEstudio } from '@/lib/dados'

// Cada serviço com a sua cor, frase e ilustração (IlustracaoServico). As
// cores são só as da paleta da marca (28 dez 2026): ouro, nogueira,
// terracota, salva, petróleo, bronze e bordeaux.
type Tema = { frase: string; fundo: string }
const fundo = (escura: string, meio: string, clara: string, mancha: string) =>
  `radial-gradient(110% 85% at 100% 0%, ${mancha} 0%, transparent 60%), linear-gradient(160deg, ${escura} 0%, ${meio} 55%, ${clara} 100%)`
const mancha = (cor: string, alfa: number) => `color-mix(in srgb, ${cor} ${alfa}%, transparent)`
export const TEMAS: Record<string, Tema> = {
  'Treino Personalizado': { frase: 'Resultados ao seu ritmo', fundo: fundo('#1a120b', '#2e2010', '#4a3614', mancha('#d9b96a', 55)) },
  'Treino Acompanhado': { frase: 'Motivação a dobrar', fundo: fundo('#2a1a0e', '#3f2716', '#6b4428', mancha('#d9a06a', 45)) },
  Pilates: { frase: 'Mexa-se melhor no dia a dia', fundo: fundo('#5a2010', '#8a3518', '#b84e26', mancha('#f0a070', 50)) },
  'Nutrição': { frase: 'Coma melhor, sem complicar', fundo: fundo('#16291c', '#1f3b28', '#2f6a42', mancha('#a8d5b4', 40)) },
  'Aulas Virtuais': { frase: 'Treine onde estiver', fundo: fundo('#0a1f23', '#0f2c31', '#1e4d55', mancha('#a9d3d9', 40)) },
  'Avaliação física extra': { frase: 'Veja quanto já evoluiu', fundo: fundo('#1f170b', '#3d2e12', '#7a5c17', mancha('#e6cb86', 45)) },
  'Voucher de oferta': { frase: 'Ofereça treino a quem gosta', fundo: fundo('#2a0b13', '#4a1422', '#7a2335', mancha('#f4e2ae', 45)) },
}

// Não é um serviço da gestão: qualquer cliente pode pedir uma avaliação
// a mais, além das do seu plano (pedido do Rafael, 17 de dezembro de 2026).
// O pedido entra nas Leads como os outros.
export const AVALIACAO_EXTRA: ServicoEstudio = {
  nome: 'Avaliação física extra',
  descricao: 'Peso, massa gorda, massa muscular e hidratação, quando quiser, além das avaliações do seu plano.',
}
// Serviços com página própria: "Quero saber mais" abre-a (preço, horários,
// marcar). Os outros criam logo o pedido de contacto.
const PAGINAS: Record<string, string> = { 'Nutrição': '/servicos/nutricao' }

const TEMA_BASE: Tema = { frase: 'Conheça este serviço', fundo: fundo('#1a120b', '#3a2616', '#5a3a24', mancha('#d9b96a', 45)) }

// Os serviços do estúdio que o cliente ainda não tem, em lista. "Quero saber mais" cria uma lead na gestão, para a
// equipa ligar ao cliente (o botão volta ao início, para se poder pedir
// de novo noutro dia), ou abre a página do serviço, se tiver uma.
export default function OutrosServicos({
  servicos,
  contaId,
  servicosVoucher,
}: {
  servicos: ServicoEstudio[]
  contaId: string
  // Os serviços do estúdio que se podem oferecer num voucher.
  servicosVoucher: string[]
}) {
  if (servicos.length === 0) return null
  const voucher = TEMAS['Voucher de oferta']
  const cartoes = [
        ...servicos.map((s) => {
          const t = TEMAS[s.nome] ?? TEMA_BASE
          return (
            <article
              key={s.nome}
              className="relative isolate flex h-full flex-col overflow-hidden rounded-[22px] text-white shadow-[inset_0_1px_0_rgba(255,230,200,0.18),0_14px_30px_-14px_rgba(40,24,12,0.6)]"
              style={{ background: t.fundo }}
            >
              <span aria-hidden className="vitrine-reflexo pointer-events-none absolute inset-0 -z-10" />
              <div className="relative h-28 shrink-0">
                {temIlustracao(s.nome) ? (
                  <IlustracaoServico servico={s.nome} className="absolute inset-0 h-full w-full" />
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white/15 text-[#f4e2ae]">
                      <Sparkles aria-hidden className="h-10 w-10" strokeWidth={1.6} />
                    </span>
                  </span>
                )}
              </div>
              <div className="flex flex-1 flex-col px-5 pb-5">
                <p className="text-[0.75rem] font-semibold tracking-[0.08em] text-white/85 uppercase">{s.nome}</p>
                <p className="mt-0.5 text-[1.25rem] leading-tight font-semibold tracking-tight">{t.frase}</p>
                {s.descricao && <p className="mt-1 line-clamp-2 flex-1 text-sm leading-snug text-white/85">{s.descricao}</p>}
                <div className="mt-3.5">
                  {PAGINAS[s.nome] ? (
                    <Link
                      href={PAGINAS[s.nome]}
                      className="botao botao-claro w-full"
                    >
                      Quero saber mais
                    </Link>
                  ) : (
                    <BotaoPedido
                      tipo="interesse_servico"
                      alvo={contaId}
                      notaFixa={s.nome}
                      rotulo="Quero saber mais"
                      variante="claro"
                      largo
                      sobreEscuro
                      voltarApos={6000}
                    />
                  )}
                </div>
              </div>
            </article>
          )
        }),
        // Por último, o voucher de oferta: o pedido segue para a equipa.
        <article
          key="voucher"
          className="relative isolate flex h-full flex-col overflow-hidden rounded-[22px] text-white shadow-[inset_0_1px_0_rgba(255,230,200,0.18),0_14px_30px_-14px_rgba(40,24,12,0.6)]"
          style={{ background: voucher.fundo }}
        >
          <span aria-hidden className="vitrine-reflexo pointer-events-none absolute inset-0 -z-10" />
          <div className="relative h-28 shrink-0">
            <IlustracaoServico servico="Voucher de oferta" className="absolute inset-0 h-full w-full" />
          </div>
          <div className="flex flex-1 flex-col px-5 pb-5">
            <p className="text-[0.75rem] font-semibold tracking-[0.08em] text-white/85 uppercase">Voucher de oferta</p>
            <p className="mt-0.5 text-[1.25rem] leading-tight font-semibold tracking-tight">{voucher.frase}</p>
            <p className="mt-1 line-clamp-2 flex-1 text-sm leading-snug text-white/85">Um presente para alguém treinar connosco. A equipa trata do resto.</p>
            <div className="mt-3.5">
              <OferecerVoucher servicos={servicosVoucher} contaId={contaId} variante="montra" />
            </div>
          </div>
        </article>,
  ]
  // Cada cartão anima a ilustração só enquanto está à vista, e o reflexo
  // passa uma vez quando entra no ecrã (app/globals.css).
  return (
    <div className="mt-4 grid gap-3.5">
      {cartoes.map((c) => (
        <QuandoVisivel key={c.key} repetir>
          {c}
        </QuandoVisivel>
      ))}
    </div>
  )
}
