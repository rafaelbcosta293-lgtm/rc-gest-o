import GraficoFinanceiro from '@/components/GraficoFinanceiro'
import { MESES } from '@/lib/data/presencas'

// Gráfico de linhas mês a mês (Visão geral e Análise). Usa o gráfico do
// Financeiro, que mede a largura real do cartão: a letra fica em píxeis a
// sério (11 px) em vez de encolher com o desenho, como acontecia com o
// GraficoEvolucao (640 de largura fixa num cartão de 400 px dava 6–7 px).
export default function GraficoMeses({
  meses,
  series,
  unidade,
  altura = 200,
}: {
  meses: number[]
  series: { nome: string; cor: string; pontos: number[] }[]
  unidade: 'numero' | 'euro'
  altura?: number
}) {
  return (
    <div className="[&_svg_text]:text-[11px]">
      <GraficoFinanceiro
        rotulos={meses.map((m) => MESES[m - 1])}
        rotulosCurtos={meses.map((m) => MESES[m - 1].slice(0, 3).toLowerCase())}
        linhas={series.map((s) => ({ nome: s.nome, cor: s.cor, valores: s.pontos }))}
        formato={unidade === 'euro' ? 'eur' : 'num'}
        altura={altura}
      />
    </div>
  )
}
