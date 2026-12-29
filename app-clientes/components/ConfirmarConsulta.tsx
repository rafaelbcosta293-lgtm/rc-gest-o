import { LoaderCircle, Salad } from 'lucide-react'
import BotaoPedido from './BotaoPedido'
import { diaPorExtenso } from '@/lib/datas'
import { ondeConsulta, type Consulta } from '@/lib/nutricao'

// Na véspera da consulta de nutrição, no topo do Hoje: vem ou não vem?
// "Não posso ir" desmarca a consulta (a nutricionista fica a saber).
export default function ConfirmarConsulta({ consulta, hoje, aResponder }: { consulta: Consulta; hoje: string; aResponder: boolean }) {
  const quando = diaPorExtenso(consulta.data, hoje)
  return (
    <div className="mt-5 rounded-[22px] bg-ok-fundo p-4 ring-1 ring-ok/30">
      <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.1em] text-ok-texto uppercase">
        <Salad className="h-4 w-4" /> Consulta de nutrição
      </p>
      <p className="mt-2.5 text-[1.05rem] leading-snug font-semibold">Confirma que vem?</p>
      <p className="mt-1 text-[0.95rem] text-label first-letter:uppercase">
        {quando} às <span className="font-semibold text-foreground tabular-nums">{consulta.hora_inicio}</span> · {ondeConsulta(consulta)}
      </p>
      {aResponder ? (
        <p className="mt-4 flex items-center gap-2 text-sm font-medium text-ok-texto">
          <LoaderCircle className="h-4 w-4 animate-spin" /> A confirmar com o estúdio…
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <BotaoPedido tipo="confirmar_nutricao" alvo={consulta.id} notaFixa="vem" rotulo="Confirmo, vou" largo />
          <BotaoPedido
            tipo="confirmar_nutricao"
            alvo={consulta.id}
            notaFixa="nao_vem"
            rotulo="Não posso ir"
            variante="secundario"
            largo
            confirmar={{
              titulo: 'Desmarcar a consulta?',
              texto: `Consulta de nutrição, ${quando.toLowerCase()} às ${consulta.hora_inicio}. Pode marcar outra na página da Nutrição.`,
              botao: 'Sim, desmarcar', perigo: true,
            }}
          />
        </div>
      )}
    </div>
  )
}
