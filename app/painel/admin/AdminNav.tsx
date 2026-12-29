'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Link from '@/components/LinkRapido'
import { usePathname } from 'next/navigation'
import {
  Home,
  CalendarDays,
  Activity,
  Wallet,
  Receipt,
  Package,
  History,
  MessageSquare,
  ReceiptText,
  ScrollText,
  Settings,
  ChevronDown,
  type LucideIcon,
  ShieldCheck,
  Users,
} from 'lucide-react'
import PillNavLink, { estaAtivoPill } from '@/components/PillNavLink'
import BarraAjustavel, { formaPilula, useModoBarra } from '@/components/BarraAjustavel'
import MenuTelemovel, { type GrupoMenu } from '@/components/MenuTelemovel'

// Os ícones têm de ser resolvidos aqui dentro (componente cliente),
// nunca recebidos como prop vindos do layout (componente servidor) —
// um componente de ícone é uma função, e uma função não pode atravessar
// a fronteira servidor→cliente como prop, só dados simples podem.
//
// "filtravel" marca as pastas que mostram dados lado a lado dos dois
// estúdios — só essas ganham os atalhos "Fátima"/"Leiria" no menu.
// Clicar no nome da pasta continua a abrir sempre os dois.
type Pasta = { href: string; label: string; icone: LucideIcon; filtravel: boolean; tambem?: string[] }

// Uma pasta fica acesa na sua rota e nas rotas que agrupa (ex.: Equipa).
function pastaAtiva(pathname: string, p: Pasta) {
  return [p.href, ...(p.tambem ?? [])].some((h) => estaAtivoPill(pathname, h))
}
type Grupo = { id: string; label: string; icone: LucideIcon; pastas: Pasta[] }

// As 13 pastas não cabiam lado a lado num portátil (a barra passava a
// mostrar só ícones, sem nome). Ficam arrumadas em três grupos, cada um
// com o seu menu — a barra tem sempre só quatro botões, com nome.
const GRUPOS: Grupo[] = [
  {
    id: 'atividade',
    label: 'Atividade',
    icone: Activity,
    pastas: [
      // Análise junta Este mês, Agora, Relatório e Relatório comercial;
      // Equipa junta Avaliação, Horas e Férias e fecho, com separadores
      // dentro da página (pedido do Rafael, 22 de dezembro de 2026).
      { href: '/painel/admin/analise', label: 'Análise', icone: Activity, filtravel: true },
      {
        href: '/painel/admin/equipa',
        label: 'Equipa',
        icone: Users,
        filtravel: false,
        tambem: ['/painel/admin/instrutores', '/painel/admin/horas', '/painel/admin/ferias'],
      },
    ],
  },
  {
    id: 'financas',
    label: 'Finanças',
    icone: Wallet,
    pastas: [
      // Sete páginas passaram a quatro: o Simulador ("E se…") fica dentro
      // do Financeiro, os Vouchers dentro dos Pagamentos e as Faturas
      // dentro da Faturação, com separadores no cabeçalho (22 dez 2026).
      { href: '/painel/admin/financeiro', label: 'Financeiro', icone: Wallet, filtravel: true, tambem: ['/painel/admin/simulador'] },
      { href: '/painel/admin/pagamentos', label: 'Pagamentos', icone: Receipt, filtravel: true, tambem: ['/painel/admin/vouchers'] },
      { href: '/painel/admin/despesas', label: 'Despesas', icone: ReceiptText, filtravel: true },
      { href: '/painel/admin/faturacao', label: 'Faturação', icone: ScrollText, filtravel: true, tambem: ['/painel/admin/faturas'] },
    ],
  },
  {
    id: 'definicoes',
    label: 'Definições',
    icone: Settings,
    pastas: [
      { href: '/painel/admin/servicos', label: 'Serviços / Produtos', icone: Package, filtravel: false },
      { href: '/painel/admin/acessos', label: 'Acessos', icone: ShieldCheck, filtravel: false, tambem: ['/painel/admin/contas'] },
      { href: '/painel/admin/lembretes-sms', label: 'Textos SMS', icone: MessageSquare, filtravel: false },
      { href: '/painel/admin/auditoria', label: 'Auditoria', icone: History, filtravel: false },
    ],
  },
]

const ESTUDIOS = [
  { slug: 'fatima', nome: 'Fátima' },
  { slug: 'leiria', nome: 'Leiria' },
]

const LARGURA_MENU = 290

// Número de avisos: pastilha rubi, como nos estúdios.
function Aviso({ n }: { n: number }) {
  return (
    <span className="rc-pop inline-grid h-[18px] min-w-[18px] place-items-center rounded-full bg-red-600 px-1 text-[11px] leading-none font-semibold tabular-nums text-white">
      {n}
    </span>
  )
}

// Botão de um grupo: abre o menu ao passar o rato (computador) ou ao
// tocar/clicar (tablet), e fica aceso quando a página aberta é uma das
// pastas lá dentro — nesse caso mostra também o nome dessa pasta.
function GrupoPill({ grupo, avisos, escuro }: { grupo: Grupo; avisos: Record<string, number>; escuro: boolean }) {
  const pathname = usePathname()
  const modo = useModoBarra()
  const ativa = grupo.pastas.find((p) => pastaAtiva(pathname, p))
  const totalAvisos = grupo.pastas.reduce((soma, p) => soma + (avisos[p.href] ?? 0), 0)

  // O menu é desenhado fora da barra, num portal para o body: a barra
  // corta o que sai dela (overflow), por isso um menu lá dentro ficava
  // escondido por baixo.
  const [aberto, setAberto] = useState(false)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  const botaoRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const fecharRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function abrir() {
    if (fecharRef.current) clearTimeout(fecharRef.current)
    const rect = botaoRef.current?.getBoundingClientRect()
    if (!rect) return
    setPos({ left: Math.max(8, Math.min(rect.left, window.innerWidth - LARGURA_MENU - 8)), top: rect.bottom + 6 })
    setAberto(true)
  }
  function agendarFechar() {
    fecharRef.current = setTimeout(() => setAberto(false), 180)
  }
  function manterAberto() {
    if (fecharRef.current) clearTimeout(fecharRef.current)
  }

  // Aberto por toque não há "sair com o rato": fecha ao tocar fora ou
  // com a tecla Escape.
  useEffect(() => {
    if (!aberto) return
    function fora(e: MouseEvent) {
      const alvo = e.target as Node
      if (!menuRef.current?.contains(alvo) && !botaoRef.current?.contains(alvo)) setAberto(false)
    }
    function tecla(e: KeyboardEvent) {
      if (e.key === 'Escape') setAberto(false)
    }
    document.addEventListener('mousedown', fora)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('mousedown', fora)
      document.removeEventListener('keydown', tecla)
    }
  }, [aberto])

  const Icone = grupo.icone
  const nomeComAviso = totalAvisos > 0 ? `${grupo.label} (${totalAvisos})` : grupo.label

  return (
    <div className="shrink-0" onMouseEnter={abrir} onMouseLeave={agendarFechar}>
      <button
        ref={botaoRef}
        type="button"
        onClick={abrir}
        aria-haspopup="menu"
        aria-expanded={aberto}
        title={modo === 'icones' ? nomeComAviso : undefined}
        className={`flex shrink-0 whitespace-nowrap font-medium tracking-tight transition-[background-color,transform] hover:bg-foreground/[.06] active:scale-[.97] ${formaPilula(modo)} ${
          ativa ? 'bg-brand/20 text-brand' : 'text-foreground'
        }`}
      >
        <Icone className={modo === 'empilhado' ? 'h-4 w-4' : 'h-3.5 w-3.5'} strokeWidth={ativa ? 2.5 : 2.25} />
        {modo !== 'icones' && (
          <span>
            {grupo.label}
            {ativa && modo === 'nomes' && <span className="font-normal opacity-80"> · {ativa.label}</span>}
          </span>
        )}
        {modo !== 'icones' && totalAvisos > 0 && <Aviso n={totalAvisos} />}
        {modo === 'nomes' && <ChevronDown className="h-3 w-3 opacity-60" strokeWidth={2.5} />}
      </button>

      {aberto &&
        pos &&
        createPortal(
          // O portal fica fora da Administração (no body), por isso traz
          // consigo o tema da barra: escuro no Gala, claro na Areia.
          <div
            ref={menuRef}
            onMouseEnter={manterAberto}
            onMouseLeave={agendarFechar}
            className={`${escuro ? 'dark' : 'claro'} fixed z-50`}
            style={{ left: pos.left, top: pos.top, width: LARGURA_MENU }}
          >
            <div role="menu" className="vidro-popover menu-entra flex flex-col gap-0.5 rounded-xl border p-1.5 text-foreground">
              {grupo.pastas.map((p) => {
                const IconePasta = p.icone
                const ativo = pastaAtiva(pathname, p)
                const aviso = avisos[p.href] ?? 0
                return (
                  <div key={p.href} className="flex items-center gap-1">
                    <Link
                      href={p.href}
                      role="menuitem"
                      onClick={() => setAberto(false)}
                      className={`flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors ${
                        ativo ? 'bg-brand/20 text-brand' : 'text-foreground hover:bg-foreground/[.06]'
                      }`}
                    >
                      <IconePasta className="h-4 w-4 shrink-0" strokeWidth={ativo ? 2.5 : 2.25} />
                      <span className="truncate">{p.label}</span>
                      {aviso > 0 && (
                        <Aviso n={aviso} />
                      )}
                    </Link>
                    {p.filtravel &&
                      ESTUDIOS.map((e) => (
                        <Link
                          key={e.slug}
                          href={`${p.href}?estudio=${e.slug}`}
                          onClick={() => setAberto(false)}
                          title={`${p.label} — só ${e.nome}`}
                          className="inline-flex h-7 shrink-0 items-center rounded-full border border-border-subtle px-2.5 text-[11px] font-medium text-muted transition-colors hover:border-border-strong hover:text-foreground"
                        >
                          {e.nome}
                        </Link>
                      ))}
                  </div>
                )
              })}
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}

// pendentesFaturas: pedidos de fatura por validar; despesasAPagar:
// despesas por pagar com aviso ativo. Aparecem como número no grupo
// ("Finanças (5)") e, lá dentro, na pasta a que dizem respeito.
// lembretesPorTratar: lembretes do calendário em atraso ou para hoje.
// horasPorAprovar: meses de horas submetidos pelos instrutores, à espera.
// (As Tarefas passaram para a Coordenação — já não têm entrada aqui.)
export default function AdminNav({
  pendentesFaturas = 0,
  despesasAPagar = 0,
  lembretesPorTratar = 0,
  horasPorAprovar = 0,
  escuro = true,
}: {
  pendentesFaturas?: number
  despesasAPagar?: number
  lembretesPorTratar?: number
  horasPorAprovar?: number
  // O tema da barra de cima (os menus seguem-no).
  escuro?: boolean
}) {
  const avisos: Record<string, number> = {
    '/painel/admin/faturacao': pendentesFaturas,
    '/painel/admin/despesas': despesasAPagar,
    '/painel/admin/equipa': horasPorAprovar,
  }

  // Telemóvel: a lista completa, com nomes, numa folha ao fundo do ecrã.
  const gruposTelemovel: GrupoMenu[] = [
    {
      itens: [
        { href: '/painel/admin', label: 'Resumo', icone: Home, exato: true },
        { href: '/painel/admin/calendario', label: 'Calendário', icone: CalendarDays, aviso: lembretesPorTratar },
      ],
    },
    ...GRUPOS.map((g) => ({
      label: g.label,
      itens: g.pastas.map((p) => ({
        href: p.href,
        label: p.label,
        icone: p.icone,
        aviso: avisos[p.href] ?? 0,
        atalhos: p.filtravel ? ESTUDIOS.map((e) => ({ href: `${p.href}?estudio=${e.slug}`, label: e.nome })) : undefined,
      })),
    })),
  ]

  return (
    <>
      <div className="hidden min-w-0 flex-1 md:flex">
        <BarraAjustavel className="min-w-0 flex-1" navClassName="flex items-center gap-2">
          <PillNavLink href="/painel/admin" label="Resumo" icone={Home} exato />
          <PillNavLink href="/painel/admin/calendario" label="Calendário" icone={CalendarDays} aviso={lembretesPorTratar} />
          {GRUPOS.map((g) => (
            <GrupoPill key={g.id} grupo={g} avisos={avisos} escuro={escuro} />
          ))}
        </BarraAjustavel>
      </div>
      <MenuTelemovel titulo="Administração" grupos={gruposTelemovel} escuro={escuro} className="flex md:hidden" />
    </>
  )
}
