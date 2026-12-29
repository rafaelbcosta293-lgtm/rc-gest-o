import { DIAS_SEMANA, HORA_INICIO } from '@/lib/data/visaoGeral'
import { COR, SEQ } from '@/lib/data/coresGrafico'

// Mapa de ocupação por hora e dia da semana (grelha [dia][hora], de
// grelhaOcupacao). Mostra só as horas com alguma marcação, e o domingo só
// se houver. Usado na Visão geral e na Análise. As cores são a rampa
// dourada sólida (5 degraus, do menos ao mais), igual nos dois temas na
// leitura: "mais" é sempre o que mais se destaca do fundo.
export default function MapaOcupacao({ grelha, vazio = 'Sem marcações neste período.' }: { grelha: number[][]; vazio?: string }) {
  const maximo = Math.max(1, ...grelha.flat())
  const nHoras = grelha[0]?.length ?? 0
  const comDados = Array.from({ length: nHoras }, (_, h) => h).filter((h) => grelha.some((dia) => dia[h] > 0))
  if (comDados.length === 0) return <p className="rc-vazio mt-4 text-sm text-muted">{vazio}</p>
  const primeira = comDados[0]
  const ultima = comDados[comDados.length - 1]
  const horas = Array.from({ length: ultima - primeira + 1 }, (_, k) => primeira + k).map((h) => ({
    hora: HORA_INICIO + h,
    linha: grelha.map((dia) => dia[h]),
  }))
  const dias = (grelha[6] ?? []).some((v) => v > 0) ? DIAS_SEMANA : DIAS_SEMANA.slice(0, 6)
  const cor = (f: number) => SEQ[Math.min(SEQ.length - 1, Math.floor(f * SEQ.length))]

  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full border-separate" style={{ borderSpacing: 2 }}>
        <thead>
          <tr>
            <th className="w-9" />
            {dias.map((d) => (
              <th key={d} className="pb-1 text-center text-[11px] font-medium text-muted">
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {horas.map(({ hora, linha }, r) => (
            <tr key={hora}>
              <td className="pr-1 text-right text-[11px] tabular-nums text-muted">{hora}h</td>
              {dias.map((d, c) => {
                const v = linha[c]
                return (
                  <td key={d} className="p-0">
                    <div
                      title={`${d} às ${hora}h: ${v} ${v === 1 ? 'marcação' : 'marcações'}`}
                      className="rc-surge h-3.5 rounded-[4px]"
                      style={{ background: v === 0 ? COR.calha : cor(v / maximo), ['--i' as string]: Math.round((r + c) / 2) }}
                    />
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2 flex items-center justify-end gap-1.5 text-[11px] text-muted">
        menos
        {SEQ.map((c) => (
          <span key={c} className="h-2.5 w-2.5 rounded-[3px]" style={{ background: c }} />
        ))}
        mais
      </div>
    </div>
  )
}
