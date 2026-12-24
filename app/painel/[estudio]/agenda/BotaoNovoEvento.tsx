'use client'

import { Plus } from 'lucide-react'
import Link from '@/components/LinkRapido'

// "+ Evento" abre a mesma janela de tocar na grelha (pedido do Rafael, 24
// dez 2026: um só formulário para criar e editar). Na vista de dia ou de
// semana a grelha já está na página e só recebe o pedido; na vista do mês
// não há grelha, por isso vai para a semana do dia escolhido com a janela
// aberta.
export const EVENTO_NOVO = 'rc:novo-evento'

export default function BotaoNovoEvento({ data, hrefSemGrelha }: { data: string; hrefSemGrelha?: string }) {
  const classe = 'barra-item barra-primario max-sm:order-6'
  if (hrefSemGrelha) {
    return (
      <Link href={hrefSemGrelha} className={classe}>
        <Plus className="h-4 w-4" /> Evento
      </Link>
    )
  }
  return (
    <button type="button" onClick={() => window.dispatchEvent(new CustomEvent(EVENTO_NOVO, { detail: data }))} className={classe}>
      <Plus className="h-4 w-4" /> Evento
    </button>
  )
}
