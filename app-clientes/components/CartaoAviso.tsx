import { BellRing, CircleCheckBig, LoaderCircle } from 'lucide-react'
import BotaoPedido from './BotaoPedido'
import type { Aviso } from '@/lib/dados'
import { diaPorExtenso } from '@/lib/datas'

// Aviso do estúdio no topo do "Hoje": o horário de uma marcação mudou, ou
// vagou um lugar numa aula em que estava na lista de espera. O cliente
// continua marcado até responder; se não responder, o estúdio manda SMS.
export default function CartaoAviso({ aviso, hoje, aResponder }: { aviso: Aviso; hoje: string; aResponder: boolean }) {
  const lugar = aviso.tipo === 'lugar_lista_espera'
  const mudouDia = !!aviso.data_antes && aviso.data_antes !== aviso.data
  const quando = (dia: string) => diaPorExtenso(dia, hoje)
  const eAula = aviso.alvo_tipo === 'aula'

  return (
    // "Ganhou lugar" é boa notícia (salva); "Horário alterado" pede atenção (âmbar).
    <div className={`mt-5 rounded-[22px] p-4 ring-1 ${lugar ? 'bg-ok-fundo ring-ok/30' : 'bg-aviso-fundo ring-aviso/30'}`}>
      <p className={`flex items-center gap-2 text-xs font-semibold tracking-[0.1em] uppercase ${lugar ? 'text-ok-texto' : 'text-aviso-texto'}`}>
        {lugar ? <CircleCheckBig className="h-4 w-4" /> : <BellRing className="h-4 w-4" />}
        {lugar ? 'Ganhou lugar na aula' : 'Horário alterado'}
      </p>
      <p className="mt-2.5 text-[1.05rem] leading-snug font-semibold">{aviso.titulo}</p>

      {lugar || !aviso.hora_antes ? (
        <p className="mt-1 text-[0.95rem] text-label first-letter:uppercase">
          {quando(aviso.data)} às <span className="font-semibold text-foreground tabular-nums">{aviso.hora}</span>
        </p>
      ) : (
        <div className="mt-2">
          {mudouDia && (
            <p className="text-[0.95rem] text-label first-letter:uppercase">
              <span className="line-through decoration-1">{quando(aviso.data_antes!)}</span> → <span className="font-semibold text-foreground">{quando(aviso.data)}</span>
            </p>
          )}
          {!mudouDia && <p className="text-[0.95rem] text-label first-letter:uppercase">{quando(aviso.data)}</p>}
          <p className="mt-1 flex items-baseline gap-3 tabular-nums">
            <span className="text-lg text-muted line-through decoration-1">{aviso.hora_antes}</span>
            <span aria-hidden className="text-faint">→</span>
            <span className="text-[2.2rem] leading-none font-semibold tracking-[-0.03em]">{aviso.hora}</span>
          </p>
          <p className="sr-only">
            Passou das {aviso.hora_antes} para as {aviso.hora}.
          </p>
        </div>
      )}

      {aResponder ? (
        <p className={`mt-4 flex items-center gap-2 text-sm font-medium ${lugar ? 'text-ok-texto' : 'text-aviso-texto'}`}>
          <LoaderCircle className="h-4 w-4 animate-spin" /> A confirmar com o estúdio…
        </p>
      ) : (
        <div className={`mt-4 grid gap-2 ${lugar ? 'grid-cols-2' : ''}`}>
          <BotaoPedido tipo="responder_aviso" alvo={aviso.id} notaFixa="confirmou" rotulo={lugar ? 'Ótimo, vou' : 'Fico com o novo horário'} largo />
          {eAula ? (
            <BotaoPedido
              tipo="responder_aviso"
              alvo={aviso.id}
              notaFixa="cancelou"
              rotulo={lugar ? 'Já não posso ir' : 'Não posso ir'}
              variante="secundario"
              largo
              confirmar={{
                titulo: 'Cancelar a reserva?',
                texto: `${aviso.titulo}, ${quando(aviso.data).toLowerCase()} às ${aviso.hora}. O lugar fica livre e pode escolher outra aula.`,
                botao: 'Sim, cancelar reserva', perigo: true,
              }}
            />
          ) : (
            <BotaoPedido
              tipo="responder_aviso"
              alvo={aviso.id}
              notaFixa="nao_posso"
              rotulo="Não posso ir"
              variante="secundario"
              largo
              confirmar={{
                titulo: 'Avisar que não pode?',
                texto: 'A equipa desmarca o treino e combina outro horário consigo.',
                botao: 'Avisar a equipa',
              }}
            />
          )}
        </div>
      )}
    </div>
  )
}
