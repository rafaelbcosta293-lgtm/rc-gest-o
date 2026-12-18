import Link from 'next/link'
import { Sparkles } from 'lucide-react'
import BotaoPedido from './BotaoPedido'
import OferecerVoucher from './OferecerVoucher'
import Carrossel from './Carrossel'
import IlustracaoServico, { temIlustracao } from './IlustracaoServico'
import { Seccao } from './ui'
import type { ServicoEstudio } from '@/lib/dados'

// Cada serviço com a sua cor viva, frase e ilustração (IlustracaoServico),
// como os cartões de produtos das apps dos bancos e das lojas.
type Tema = { frase: string; fundo: string }
const fundo = (escura: string, meio: string, clara: string, mancha: string) =>
  `radial-gradient(110% 85% at 100% 0%, ${mancha} 0%, transparent 60%), linear-gradient(160deg, ${escura} 0%, ${meio} 55%, ${clara} 100%)`
export const TEMAS: Record<string, Tema> = {
  'Treino Personalizado': { frase: 'Resultados ao seu ritmo', fundo: fundo('#a8160f', '#e4480c', '#f97316', '#ffb020') },
  'Treino Acompanhado': { frase: 'Motivação a dobrar', fundo: fundo('#3b0f8c', '#6d28d9', '#9333ea', '#f472b6') },
  Pilates: { frase: 'Mexa-se melhor no dia a dia', fundo: fundo('#8a1046', '#d0246e', '#ec4899', '#fda4af') },
  'Nutrição': { frase: 'Coma melhor, sem complicar', fundo: fundo('#043d33', '#0f766e', '#0d9488', '#5eead4') },
  'Aulas Virtuais': { frase: 'Treine onde estiver', fundo: fundo('#172f7a', '#1d4ed8', '#2563eb', '#67e8f9') },
  'Avaliação física extra': { frase: 'Veja quanto já evoluiu', fundo: fundo('#1a4d0f', '#3f7d14', '#65a30d', '#d9f99d') },
  'Voucher de oferta': { frase: 'Ofereça treino a quem gosta', fundo: fundo('#4a2c06', '#92600e', '#c08a1a', '#fde68a') },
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

const TEMA_BASE: Tema = { frase: 'Conheça este serviço', fundo: fundo('#17171a', '#2c2a26', '#5b4a22', '#d9b96a') }

// Os serviços do estúdio que o cliente ainda não tem, numa montra que
// passa sozinha. "Quero saber mais" cria uma lead na gestão, para a
// equipa ligar ao cliente (o botão volta ao início, para se poder pedir
// de novo noutro dia), ou abre a página do serviço, se tiver uma.
export default function OutrosServicos({
  servicos,
  contaId,
  servicosVoucher,
  emLista = false,
}: {
  servicos: ServicoEstudio[]
  contaId: string
  // Os serviços do estúdio que se podem oferecer num voucher.
  servicosVoucher: string[]
  // Na página Descobrir os cartões ficam uns por baixo dos outros.
  emLista?: boolean
}) {
  if (servicos.length === 0) return null
  const voucher = TEMAS['Voucher de oferta']
  const cartoes = [
        ...servicos.map((s) => {
          const t = TEMAS[s.nome] ?? TEMA_BASE
          return (
            <article
              key={s.nome}
              className="vitrine-cartao relative isolate flex h-full flex-col overflow-hidden rounded-3xl text-white shadow-[0_14px_30px_-14px_rgba(23,23,26,0.55)]"
              style={{ background: t.fundo }}
            >
              <span aria-hidden className="vitrine-reflexo pointer-events-none absolute inset-0 -z-10" />
              <div className="relative h-40 shrink-0">
                {temIlustracao(s.nome) ? (
                  <IlustracaoServico servico={s.nome} className="absolute inset-0 h-full w-full" />
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="flex h-24 w-24 items-center justify-center rounded-full bg-white/15">
                      <Sparkles aria-hidden className="h-12 w-12" strokeWidth={1.6} />
                    </span>
                  </span>
                )}
              </div>
              <div className="flex flex-1 flex-col px-5 pb-5">
                <p className="text-[0.75rem] font-semibold tracking-[0.08em] text-white/85 uppercase">{s.nome}</p>
                <p className="mt-0.5 text-[1.3rem] leading-tight font-bold tracking-tight">{t.frase}</p>
                {s.descricao && <p className="mt-1.5 flex-1 text-sm leading-snug text-white/90">{s.descricao}</p>}
                <div className="mt-4">
                  {PAGINAS[s.nome] ? (
                    <Link
                      href={PAGINAS[s.nome]}
                      className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-5 text-[0.95rem] font-semibold text-zinc-900 shadow-sm transition active:scale-[.985] active:bg-zinc-100"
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
          className="vitrine-cartao relative isolate flex h-full flex-col overflow-hidden rounded-3xl text-white shadow-[0_14px_30px_-14px_rgba(23,23,26,0.55)]"
          style={{ background: voucher.fundo }}
        >
          <span aria-hidden className="vitrine-reflexo pointer-events-none absolute inset-0 -z-10" />
          <div className="relative h-40 shrink-0">
            <IlustracaoServico servico="Voucher de oferta" className="absolute inset-0 h-full w-full" />
          </div>
          <div className="flex flex-1 flex-col px-5 pb-5">
            <p className="text-[0.75rem] font-semibold tracking-[0.08em] text-white/85 uppercase">Voucher de oferta</p>
            <p className="mt-0.5 text-[1.3rem] leading-tight font-bold tracking-tight">{voucher.frase}</p>
            <p className="mt-1.5 flex-1 text-sm leading-snug text-white/90">Um presente para alguém treinar connosco. A equipa trata do resto.</p>
            <div className="mt-4">
              <OferecerVoucher servicos={servicosVoucher} contaId={contaId} variante="montra" />
            </div>
          </div>
        </article>,
  ]
  if (emLista) return <div className="mt-4 grid gap-4">{cartoes}</div>
  return (
    <Seccao titulo="Descubra mais no estúdio">
      <Carrossel rotulo="Outros serviços do estúdio">{cartoes}</Carrossel>
    </Seccao>
  )
}
