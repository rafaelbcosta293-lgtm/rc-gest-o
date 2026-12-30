import { ClipboardList } from 'lucide-react'
import NumeroQueConta from '@/components/NumeroQueConta'
import QuandoVisivel from '@/components/QuandoVisivel'
import { Cartao, Seccao, Vazio } from '@/components/ui'
import type { Presenca } from '@/lib/dados'
import { hojeLisboa, nomeMes } from '@/lib/datas'
import { criarSupabase } from '@/lib/supabase'
import { objetivoDoMes, plural, presencasPorMes } from '@/lib/vistas'

// Assiduidade, na página Eu. A avaliação física tem página própria
// (Eu → Avaliação física, 30 dez 2026).
export default async function Progresso() {
  const hoje = hojeLisboa()
  const supabase = await criarSupabase()
  // Dois anos chegam para os gráficos (6 meses) e para o objetivo do mês.
  const desde = `${Number(hoje.slice(0, 4)) - 2}${hoje.slice(4)}`
  const { data: presData, error } = await supabase.from('presencas').select('id, data, estado, tipo').gte('data', desde).order('data', { ascending: false })
  if (error) throw new Error(error.message)
  const presencas = (presData ?? []) as Presenca[]
  const todosMeses = presencasPorMes(presencas)
  const meses = todosMeses.slice(0, 6)
  const mesAtual = hoje.slice(0, 7)
  const { feitas, objetivo } = objetivoDoMes(todosMeses, mesAtual)
  const maximo = Math.max(1, ...meses.map((m) => m.presentes))

  return (
    <>
      <Seccao titulo="Assiduidade">
        {meses.length === 0 ? (
          <Vazio Icone={ClipboardList} titulo="Ainda sem presenças">
            As suas presenças aparecem aqui.
          </Vazio>
        ) : (
          // Um só cartão, sem caixas lá dentro. As barras crescem quando entram no ecrã.
          <Cartao className="p-4">
            <QuandoVisivel>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[0.8rem] font-medium text-muted">Este mês</p>
                {objetivo != null && <p className="text-[0.8rem] font-medium text-muted tabular-nums">Objetivo: {objetivo}</p>}
              </div>
              <p className="mt-1 text-[1.75rem] leading-none font-semibold tracking-[-0.03em] tabular-nums">
                <NumeroQueConta valor={feitas} /> <span className="text-[0.8rem] font-medium tracking-normal text-muted">{feitas === 1 ? 'presença' : 'presenças'}</span>
              </p>
              {objetivo != null && (
                <>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-track" role="img" aria-label={`${feitas} de ${objetivo} presenças do objetivo deste mês`}>
                    <div className="rc-cresce-x h-full rounded-full bg-brand-strong" style={{ width: `${Math.min(100, (feitas / objetivo) * 100)}%` }} />
                  </div>
                  <p className="mt-2 text-xs leading-snug text-muted">
                    {feitas >= objetivo ? 'Objetivo atingido. Continue assim!' : `Faltam ${objetivo - feitas} para igualar a sua média dos últimos meses.`}
                  </p>
                </>
              )}
              <p className="mt-5 border-t border-border/60 pt-4 text-sm text-muted">{meses.length === 1 ? 'Presenças no último mês' : `Presenças nos últimos ${plural(meses.length, 'mês', 'meses')}`}</p>
              <ul className="mt-3 space-y-3">
                {meses.map((m, i) => (
                  <li key={m.mes}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-medium first-letter:uppercase">{nomeMes(m.mes)}</span>
                      <span className="tabular-nums">
                        <span className="font-semibold">{m.presentes}</span>
                        {m.faltas > 0 && <span className="text-muted"> · {plural(m.faltas, 'falta', 'faltas')}</span>}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-track">
                      <div
                        className={`rc-cresce-x h-full rounded-full ${m.mes === mesAtual ? 'bg-brand-strong' : 'bg-nogueira/45'}`}
                        style={{ width: `${(m.presentes / maximo) * 100}%`, ['--i' as string]: i }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </QuandoVisivel>
          </Cartao>
        )}
      </Seccao>
    </>
  )
}
