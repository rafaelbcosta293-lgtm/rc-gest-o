'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { CalendarCheck } from 'lucide-react'
import BotaoPedido from './BotaoPedido'
import Pastilha from './Pastilha'
import { diaDoMes, diaPorExtenso, diaSemanaCurto, nomeMes } from '@/lib/datas'
import { diasParaEscolher, estudiosComHoras, notaMarcacao, type NutricaoInfo } from '@/lib/nutricao'

const rotulo = 'rotulo-campo'

// Botões lado a lado, um escolhido (como os controlos segmentados do iPhone).
function Segmentos<T extends string>({ opcoes, valor, aoEscolher, legenda }: { opcoes: { v: T; t: string }[]; valor: T | null; aoEscolher: (v: T) => void; legenda: string }) {
  return (
    <fieldset className="mt-5">
      <legend className={rotulo}>{legenda}</legend>
      <div className="segmentado mt-2 grid" style={{ gridTemplateColumns: `repeat(${opcoes.length}, minmax(0, 1fr))` }}>
        <Pastilha />
        {opcoes.map((o) => (
          <button
            key={o.v}
            type="button"
            aria-pressed={valor === o.v}
            data-pastilha-item
            data-ativo={valor === o.v}
            onClick={() => aoEscolher(o.v)}
            className="segmentado-opcao"
          >
            {o.t}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

// Marcar uma consulta: primeira ou não (1 hora ou 45 minutos), presencial
// ou online, o estúdio, o dia e a hora. Segue como pedido; a gestão
// confirma que o horário ainda está livre e a consulta fica marcada.
export default function MarcarNutricao({ info, contaId, estudioDoCliente, hoje }: { info: NutricaoInfo; contaId: string; estudioDoCliente: string; hoje: string }) {
  const estudios = estudiosComHoras(info)
  const [primeira, setPrimeira] = useState<'sim' | 'nao' | null>(null)
  const [modo, setModo] = useState<'presencial' | 'online' | null>(null)
  const [estudio, setEstudio] = useState<string | null>(estudios.some((e) => e.slug === estudioDoCliente) ? estudioDoCliente : (estudios[0]?.slug ?? null))
  const [mesEscolhido, setMes] = useState<string | null>(null)
  const [dia, setDia] = useState<string | null>(null)
  const [hora, setHora] = useState<{ hora: string; estudio: string; estudio_nome: string } | null>(null)

  const pronto = primeira != null && modo != null
  const dias = useMemo(
    () => (pronto ? diasParaEscolher(info, { primeira: primeira === 'sim', modo: modo!, estudio }) : []),
    [info, pronto, primeira, modo, estudio]
  )
  const meses = [...new Set(dias.map((d) => d.data.slice(0, 7)))]
  const mes = mesEscolhido && meses.includes(mesEscolhido) ? mesEscolhido : (meses[0] ?? null)
  const diasDoMes = dias.filter((d) => d.data.slice(0, 7) === mes)
  const diaAtual = diasDoMes.find((d) => d.data === dia) ?? diasDoMes[0] ?? null
  const horaAtual = hora && diaAtual?.horarios.some((h) => h.hora === hora.hora && h.estudio === hora.estudio) ? hora : null

  // Mudar uma escolha anterior apaga a hora escolhida.
  const limpar = () => {
    setHora(null)
    setDia(null)
  }

  return (
    <div>
      <Segmentos
        legenda="É a sua primeira consulta de nutrição connosco?"
        opcoes={[
          { v: 'sim', t: 'Sim · 1 hora' },
          { v: 'nao', t: 'Não · 45 min' },
        ]}
        valor={primeira}
        aoEscolher={(v) => {
          setPrimeira(v)
          limpar()
        }}
      />
      <Segmentos
        legenda="Como prefere?"
        opcoes={[
          { v: 'presencial', t: 'No estúdio' },
          { v: 'online', t: 'Online' },
        ]}
        valor={modo}
        aoEscolher={(v) => {
          setModo(v)
          limpar()
        }}
      />
      {modo === 'presencial' && estudios.length > 1 && (
        <Segmentos
          legenda="Em que estúdio?"
          opcoes={estudios.map((e) => ({ v: e.slug, t: e.nome }))}
          valor={estudio}
          aoEscolher={(v) => {
            setEstudio(v)
            limpar()
          }}
        />
      )}

      {pronto && (
        <div className="mt-6">
          {dias.length === 0 ? (
            <p className="rounded-xl bg-soft px-4 py-3.5 text-[0.95rem] leading-snug text-label">
              Não há horários livres {modo === 'presencial' ? 'neste estúdio ' : ''}até ao fim do próximo mês. Peça informações abaixo e a equipa contacta-o.
            </p>
          ) : (
            <>
              {meses.length > 1 && (
                <Segmentos
                  legenda="Mês"
                  opcoes={meses.map((m) => ({ v: m, t: nomeMes(m).replace(/ \d{4}$/, '').replace(/^./, (c) => c.toUpperCase()) }))}
                  valor={mes}
                  aoEscolher={(v) => {
                    setMes(v)
                    limpar()
                  }}
                />
              )}
              <p className={`${rotulo} mt-5`}>Dia</p>
              <div className="sem-barra -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1">
                {diasDoMes.map((d) => {
                  const ativo = d.data === diaAtual?.data
                  const dt = new Date(`${d.data}T12:00:00Z`)
                  return (
                    <button
                      key={d.data}
                      type="button"
                      aria-pressed={ativo}
                      aria-label={diaPorExtenso(d.data, hoje)}
                      onClick={() => {
                        setDia(d.data)
                        setHora(null)
                      }}
                      className={`flex h-14 w-[3.25rem] shrink-0 flex-col items-center justify-center rounded-2xl transition active:scale-95 ${ativo ? 'bg-ink text-on-ink' : 'cartao text-foreground'}`}
                    >
                      <span className={`text-[0.7rem] leading-none font-semibold tracking-wide uppercase ${ativo ? 'text-on-ink/70' : 'text-muted'}`}>
                        {['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][dt.getUTCDay()]}
                      </span>
                      <span className="mt-1 text-lg leading-none font-semibold tabular-nums">{dt.getUTCDate()}</span>
                    </button>
                  )
                })}
              </div>

              {diaAtual && (
                <>
                  <p className={`${rotulo} mt-5 first-letter:uppercase`}>{diaPorExtenso(diaAtual.data, hoje)}</p>
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {diaAtual.horarios.map((h) => {
                      const ativo = horaAtual?.hora === h.hora && horaAtual.estudio === h.estudio
                      return (
                        <button
                          key={`${h.estudio}-${h.hora}`}
                          type="button"
                          aria-pressed={ativo}
                          onClick={() => setHora(h)}
                          className={`h-11 rounded-full text-[0.95rem] font-semibold tabular-nums transition active:scale-95 ${ativo ? 'rc-confirma bg-ink text-on-ink' : 'botao-secundario text-foreground'}`}
                        >
                          {h.hora}
                        </button>
                      )
                    })}
                  </div>
                </>
              )}

              {horaAtual && diaAtual && (
                <div className="mt-6">
                  <BotaoPedido
                    key={`${diaAtual.data}-${horaAtual.hora}-${horaAtual.estudio}-${primeira}-${modo}`}
                    tipo="marcar_nutricao"
                    alvo={contaId}
                    notaFixa={notaMarcacao({ estudio: horaAtual.estudio, data: diaAtual.data, hora: horaAtual.hora, primeira: primeira === 'sim', modo: modo! })}
                    rotulo={`Marcar · ${diaSemanaCurto(diaAtual.data)} ${diaDoMes(diaAtual.data)}, ${horaAtual.hora}`}
                    icone={<CalendarCheck className="h-4 w-4" />}
                    largo
                    confirmar={{
                      titulo: 'Marcar a consulta?',
                      texto: `${primeira === 'sim' ? 'Primeira consulta (1 hora)' : 'Consulta de acompanhamento (45 min)'}, ${diaPorExtenso(diaAtual.data, hoje).toLowerCase()} às ${horaAtual.hora}, ${modo === 'online' ? 'online' : `no estúdio de ${horaAtual.estudio_nome}`}. Paga no estúdio ou por MB Way.`,
                      botao: 'Marcar consulta',
                    }}
                    depois={
                      <Link href="/marcacoes" className="mt-2 inline-flex h-11 items-center text-sm font-semibold text-brand-ink underline underline-offset-4 active:opacity-60">
                        Ver nas Marcações
                      </Link>
                    }
                  />
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
