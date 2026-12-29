'use client'

import {
  Receipt,
  PhoneCall,
  Home,
  KeyRound,
  AlarmClock,
  Megaphone,
  History,
  ListTodo,
  MonitorPlay,
  Package,
} from 'lucide-react'
import PillNavLink from '@/components/PillNavLink'
import BarraAjustavel from '@/components/BarraAjustavel'
import MenuTelemovel from '@/components/MenuTelemovel'

// Os ícones têm de ser resolvidos aqui dentro (componente cliente),
// nunca recebidos como prop vindos do layout (componente servidor) —
// um componente de ícone é uma função, e uma função não pode atravessar
// a fronteira servidor→cliente como prop, só dados simples podem.
// Pontos 7 a 9 da reorganização (23 dez 2026): Tarefas + Pendências em
// "A tratar", Leads do dia + Sessões experimentais em "Comercial do dia",
// Horários + Horas da equipa em "Equipa". Cada uma abre a primeira página
// do grupo e fica acesa nas outras ("tambem"); os separadores ficam por
// cima da página (components/painel/SeparadoresCoordenacao.tsx).
const PASTAS = [
  { href: '/painel/coordenacao', label: 'Resumo', icone: Home, exato: true },
  { href: '/painel/coordenacao/tarefas', label: 'A tratar', icone: ListTodo, tambem: ['/painel/coordenacao/pendencias'] },
  { href: '/painel/coordenacao/leads-do-dia', label: 'Comercial do dia', icone: PhoneCall, tambem: ['/painel/coordenacao/sessoes-experimentais'] },
  { href: '/painel/coordenacao/checklist', label: 'Checklist', icone: KeyRound },
  { href: '/painel/coordenacao/inventario', label: 'Inventário', icone: Package },
  { href: '/painel/coordenacao/horarios', label: 'Equipa', icone: AlarmClock, tambem: ['/painel/coordenacao/horas-equipa'] },
  { href: '/painel/coordenacao/faturacao', label: 'Faturação', icone: Receipt },
  { href: '/painel/coordenacao/aulas-virtuais', label: 'Aulas virtuais', icone: MonitorPlay },
  { href: '/painel/coordenacao/marketing', label: 'Marketing', icone: Megaphone },
  { href: '/painel/coordenacao/timeline', label: 'Timeline', icone: History },
]

// tarefasUrgentes: tarefas com o prazo passado ou para hoje.
// produtosATerminar: produtos do inventário no mínimo ou abaixo.
export default function CoordenacaoNav({ tarefasUrgentes = 0, produtosATerminar = 0 }: { tarefasUrgentes?: number; produtosATerminar?: number }) {
  const avisoDe = (href: string) =>
    href === '/painel/coordenacao/tarefas' ? tarefasUrgentes : href === '/painel/coordenacao/inventario' ? produtosATerminar : 0
  return (
    <>
      <div className="hidden min-w-0 flex-1 md:flex">
        <BarraAjustavel className="min-w-0 flex-1" navClassName="flex items-center gap-2">
          {PASTAS.map((p) => (
            <PillNavLink key={p.href} href={p.href} label={p.label} icone={p.icone} exato={p.exato} tambem={p.tambem} aviso={avisoDe(p.href)} />
          ))}
        </BarraAjustavel>
      </div>
      {/* Telemóvel: a lista completa, com nomes, numa folha ao fundo do ecrã. */}
      <MenuTelemovel
        titulo="Coordenação"
        grupos={[{ itens: PASTAS.map((p) => ({ ...p, aviso: avisoDe(p.href) })) }]}
        className="flex md:hidden"
      />
    </>
  )
}
