import Link from 'next/link'
import { CalendarClock } from 'lucide-react'
import BotaoPedido from '@/components/BotaoPedido'
import IlustracaoServico from '@/components/IlustracaoServico'
import MarcarNutricao from '@/components/MarcarNutricao'
import { TEMAS } from '@/components/OutrosServicos'
import QuandoVisivel from '@/components/QuandoVisivel'
import { Cartao, Seccao, Voltar } from '@/components/ui'
import { consultasMarcadas, contaAtual, nutricaoInfo, pedidosEmCurso } from '@/lib/dados'
import { diaPorExtenso, hojeLisboa, instanteAtual } from '@/lib/datas'
import { ondeConsulta, precoTexto } from '@/lib/nutricao'

export const metadata = { title: 'Nutrição' }

// Máximo de consultas marcadas ao mesmo tempo pela app (a gestão também
// confirma esta regra).
const MAX_MARCADAS = 2

// Página do serviço de Nutrição: o preço, as consultas já marcadas e os
// horários livres deste mês e do seguinte para marcar. Aberta a todos os
// clientes, dos dois estúdios.
export default async function NutricaoPage() {
  const conta = await contaAtual()
  const agora = instanteAtual()
  const hoje = hojeLisboa(agora)
  const [info, consultas, pedidos] = await Promise.all([nutricaoInfo(), consultasMarcadas(hoje), pedidosEmCurso()])
  const marcarEmCurso = pedidos.some((p) => p.tipo === 'marcar_nutricao' && (p.estado === 'pendente' || p.estado === 'em_analise'))
  const preco = precoTexto(info.preco)
  const tema = TEMAS['Nutrição']

  return (
    <div>
      <Voltar href="/descobrir">Descobrir</Voltar>

      <QuandoVisivel repetir>
      <section className="relative isolate mt-1 overflow-hidden rounded-3xl text-white shadow-[inset_0_1px_0_rgba(255,230,200,0.18),0_14px_30px_-14px_rgba(40,24,12,0.6)]" style={{ background: tema.fundo }}>
        <div className="relative h-36">
          <IlustracaoServico servico="Nutrição" className="absolute inset-0 h-full w-full" />
        </div>
        <div className="px-5 pb-5">
          <h1 className="text-[1.7rem] leading-tight font-bold tracking-tight">Nutrição</h1>
          <p className="mt-1 text-[0.95rem] leading-snug text-white/90">Consultas com a Dra. Beatriz Ferreira, no estúdio ou online.</p>
          <div className="mt-4 flex flex-wrap items-baseline gap-x-2">
            {preco && <span className="text-[1.6rem] leading-none font-semibold tracking-[-0.03em] tabular-nums">{preco}</span>}
            <span className="text-sm text-white/85">{preco ? 'por consulta · ' : ''}paga no estúdio ou por MB Way</span>
          </div>
        </div>
      </section>
      </QuandoVisivel>

      {consultas.length > 0 && (
        <Seccao titulo="As suas consultas">
          <Cartao className="divide-y divide-border/60 overflow-hidden">
            {consultas.map((c) => (
              <Link key={c.id} href="/marcacoes" className="flex items-center gap-3 px-4 py-3.5 transition-colors duration-150 active:bg-soft active:duration-0">
                <CalendarClock className="h-5 w-5 shrink-0 text-salva" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold first-letter:uppercase">
                    {diaPorExtenso(c.data, hoje)} às <span className="tabular-nums">{c.hora_inicio}</span>
                  </p>
                  <p className="text-sm text-muted">
                    {c.duracao_min} min · {ondeConsulta(c)}
                  </p>
                </div>
              </Link>
            ))}
          </Cartao>
        </Seccao>
      )}

      <Seccao titulo="Marcar uma consulta">
        {marcarEmCurso ? (
          <p className="px-1 text-[0.95rem] text-label">A confirmar a sua marcação com o estúdio…</p>
        ) : consultas.length >= MAX_MARCADAS ? (
          <p className="px-1 text-[0.95rem] leading-snug text-label">
            Já tem {MAX_MARCADAS} consultas marcadas. Para marcar outra, fale com o estúdio.
          </p>
        ) : info.dias.length === 0 ? (
          <p className="px-1 text-[0.95rem] leading-snug text-label">
            Ainda não há horários para marcar. Peça informações e a equipa contacta-o.
          </p>
        ) : (
          <MarcarNutricao info={info} contaId={conta.id} estudioDoCliente={conta.estudio_slug} hoje={hoje} />
        )}
      </Seccao>

      <Seccao titulo="Tem dúvidas?">
        <BotaoPedido tipo="interesse_servico" alvo={conta.id} notaFixa="Nutrição" rotulo="Pedir que me liguem" variante="secundario" largo voltarApos={6000} />
      </Seccao>
    </div>
  )
}
