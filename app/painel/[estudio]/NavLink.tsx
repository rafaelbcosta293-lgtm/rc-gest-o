'use client'

import { useRef, useState } from 'react'
import FolhaInferior from '@/components/FolhaInferior'
import IndicadorSegmento from '@/components/IndicadorSegmento'
import { createPortal } from 'react-dom'
import Link from '@/components/LinkRapido'
import { usePathname } from 'next/navigation'
import { ChevronDown, BriefcaseBusiness, Home, LayoutGrid, type LucideIcon } from 'lucide-react'
import { MODULOS, PALETA } from '@/lib/data/constantes'
import { formaPilula, useModoBarra } from '@/components/BarraAjustavel'

// Destaca o módulo atual no menu — sem isto, a navegação não dava
// nenhuma pista de "estás aqui".
// Módulos que mostram outros como separadores (23 dez 2026): a entrada
// do menu fica acesa também nesses.
const ATIVO_TAMBEM: Record<string, string[]> = {
  alertas: ['tarefas', 'mensagens'],
  aulas: ['acompanhado', 'pilates'],
  objetivos: ['relatorio', 'clientes/retencao', 'leads/comercial'],
}

function estaAtivo(pathname: string, href: string) {
  const i = href.lastIndexOf('/')
  const base = href.slice(0, i)
  const dentro = (h: string) => pathname === h || pathname.startsWith(`${h}/`)
  const extra = ATIVO_TAMBEM[href.slice(i + 1)] ?? []
  if (extra.some((x) => dentro(`${base}/${x}`))) return true
  // Uma subpágina que é separador de outro módulo (ex.: Clientes →
  // Retenção, agora em Resultados) acende esse módulo, não a pasta.
  const deOutro = Object.values(ATIVO_TAMBEM).flat().some((x) => x.includes('/') && dentro(`${base}/${x}`))
  return !deOutro && dentro(href)
}

// Atalhos que não são módulos mas vivem dentro de uma pasta da barra
// (ex.: a agenda de aniversários, dentro de Clientes, a seguir a
// Pagamentos). No telemóvel aparecem na grelha "Mais", depois do módulo
// indicado em "depoisDe".
const ATALHOS_DA_PASTA: Record<string, { caminho: string; nome: string; icone: LucideIcon; depoisDe: string }[]> = {
  // (O atalho dos Aniversários saiu a 23 dez 2026: os aniversários
  // aparecem no Início e na Agenda.)
}

// Contadores da navegação: cinzentos, para não competirem com o dourado
// do módulo em que se está; a vermelho só os Alertas. Dentro da pílula
// ativa (dourada) ficam escuros.
function classeContador(id: string, ativo = false): string {
  if (ativo) return 'bg-black/15 text-black'
  // Alertas a rubi (o red-600 da casa dá ≥ 5:1 com branco nos dois
  // temas); os outros números em nogueira.
  return id === 'alertas' || id === 'inventario' ? 'bg-red-600 text-white' : 'bg-serie-3 text-white'
}

// O Inventário não tem um número: mostra "!" quando a contagem está em falta.
const textoAviso = (id: string, n: number) => (id === 'inventario' ? '!' : n)

// Recebe só o id (uma string) e procura o ícone/cor aqui dentro — um
// componente de ícone (função) não pode atravessar a fronteira
// servidor→cliente como prop, só dados simples podem.
function moduloPorId(id: string) {
  return MODULOS.find((m) => m.id === id)!
}

// Computador/tablet (≥768px): ícone e nome lado a lado, numa pílula —
// a largura toda é gerida pelo BarraAjustavel (espalha quando há
// espaço, encolhe sem esconder nada quando não há).
// "aviso": número a mostrar junto ao nome (ex.: tarefas em atraso).
// O botão "Início": volta ao menu inicial deste estúdio (não à página
// de escolha do estúdio). Fica sempre à vista — ao lado do logótipo no
// computador, na faixa de cima no telemóvel.
export function NavLinkInicio({ slug, comTexto = false }: { slug: string; comTexto?: boolean }) {
  const href = `/painel/${slug}`
  const ativo = usePathname() === href
  return (
    <Link
      href={href}
      title="Início — menu inicial do estúdio"
      aria-label="Início"
      aria-current={ativo ? 'page' : undefined}
      className={`flex shrink-0 items-center justify-center gap-1.5 rounded-full text-sm font-semibold transition-colors ${comTexto ? 'h-10 px-3.5' : 'p-2'} ${
        ativo ? 'bg-brand text-black' : 'text-foreground hover:bg-foreground/[.05] active:bg-foreground/[.08]'
      }`}
    >
      <Home className="h-[18px] w-[18px]" strokeWidth={2.25} />
      {comTexto && 'Início'}
    </Link>
  )
}

export function NavLinkTopBar({ href, id, aviso = 0, rotulo }: { href: string; id: string; aviso?: number; rotulo?: string }) {
  const { icone: Icone, nome: nomeModulo } = moduloPorId(id)
  const nome = rotulo ?? nomeModulo
  const ativo = estaAtivo(usePathname(), href)
  const modo = useModoBarra()
  const soIcone = modo === 'icones'
  return (
    <Link
      href={href}
      title={soIcone ? (aviso > 0 ? `${nome} (${id === 'inventario' ? 'contagem em falta' : aviso})` : nome) : undefined}
      className={`flex shrink-0 whitespace-nowrap font-medium tracking-tight text-foreground transition-colors ${formaPilula(modo)} ${ativo ? '' : 'hover:bg-foreground/[.05] active:bg-foreground/[.08]'}`}
      data-pilula={ativo ? 'ativa' : ''}
      style={{
        background: ativo ? 'var(--brand)' : undefined,
        color: ativo ? 'var(--ouro-texto)' : undefined,
      }}
    >
      <Icone className="h-3.5 w-3.5" strokeWidth={2.25} />
      {!soIcone && nome}
      {aviso > 0 && <span key={aviso} className={`rc-pop rounded-full px-1.5 text-[11px] leading-5 font-semibold ${classeContador(id, ativo)}`}>{textoAviso(id, aviso)}</span>}
    </Link>
  )
}

// Uma pasta com subpastas: a pílula abre a pasta principal e, ao passar
// o rato, mostra as subpastas (Clientes → Treinos, Avaliações,
// Presenças e Pagamentos; Leads → Objetivos) — tal como o submenu "só Fátima/só
// Leiria" da Administração. No telemóvel ficam todas seguidas
// (NavLinkPhone, mais abaixo) — não há "hover" num ecrã tátil.
export function NavLinkComSubpastas({
  slug,
  id,
  subpastas,
  ehAdmin,
  ehGestao,
  avisos = {},
}: {
  slug: string
  // A pasta principal e as que ficam lá dentro (ids dos módulos).
  id: string
  subpastas: string[]
  ehAdmin: boolean
  ehGestao: boolean
  // O que há para tratar em cada módulo (id → número). A pílula mostra a
  // soma; cada subpasta, o seu.
  avisos?: Record<string, number>
}) {
  const pathname = usePathname()
  const clientesHref = `/painel/${slug}/${id}`
  const { icone: Icone, nome } = moduloPorId(id)
  const subModulos = subpastas.map((sub) => moduloPorId(sub))
  const modo = useModoBarra()
  const soIcone = modo === 'icones'

  function podeAceder(m: ReturnType<typeof moduloPorId>) {
    return m.pronto && (!m.restrito || (m.restrito === 'admin' ? ehAdmin : ehGestao))
  }

  // A pílula acende-se tanto na pasta principal como em qualquer uma das
  // subpastas — todas partilham a mesma "casa" na navegação.
  const ativo = estaAtivo(pathname, clientesHref) || subModulos.some((m) => estaAtivo(pathname, `/painel/${slug}/${m.id}`))

  const totalAvisos = Object.values(avisos).reduce((a, b) => a + b, 0)

  const [aberto, setAberto] = useState(false)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  const fecharRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pillRef = useRef<HTMLAnchorElement>(null)

  function abrir() {
    if (fecharRef.current) clearTimeout(fecharRef.current)
    const rect = pillRef.current?.getBoundingClientRect()
    if (!rect) return
    setPos({ left: rect.left, top: rect.bottom + 4 })
    setAberto(true)
  }

  function agendarFechar() {
    fecharRef.current = setTimeout(() => setAberto(false), 150)
  }

  function manterAberto() {
    if (fecharRef.current) clearTimeout(fecharRef.current)
  }

  return (
    <div className="shrink-0" onMouseEnter={abrir} onMouseLeave={agendarFechar}>
      <Link
        ref={pillRef}
        href={clientesHref}
        title={soIcone ? nome : undefined}
        className={`flex shrink-0 whitespace-nowrap font-medium tracking-tight text-foreground transition-colors ${formaPilula(modo)} ${ativo ? '' : 'hover:bg-foreground/[.05] active:bg-foreground/[.08]'}`}
        data-pilula={ativo ? 'ativa' : ''}
        style={{
          background: ativo ? 'var(--brand)' : undefined,
          color: ativo ? 'var(--ouro-texto)' : undefined,
        }}
      >
        <Icone className="h-3.5 w-3.5" strokeWidth={2.25} />
        {!soIcone && nome}
        {totalAvisos > 0 && <span key={totalAvisos} className={`rc-pop rounded-full px-1.5 text-[11px] leading-5 font-semibold ${classeContador(id, ativo)}`}>{totalAvisos}</span>}
        {modo === 'nomes' && <ChevronDown className="h-3 w-3 opacity-60" strokeWidth={2.5} />}
      </Link>

      {aberto &&
        pos &&
        createPortal(
          <div onMouseEnter={manterAberto} onMouseLeave={agendarFechar} className="fixed z-50" style={{ left: pos.left, top: pos.top }}>
            <div className="vidro-popover menu-entra flex flex-col gap-0.5 rounded-xl border p-1">
              {subModulos.map((m) => {
                const href = `/painel/${slug}/${m.id}`
                const subAtivo = estaAtivo(pathname, href)
                const acessivel = podeAceder(m)
                return acessivel ? (
                  <Link
                    key={m.id}
                    href={href}
                    onClick={() => setAberto(false)}
                    className="flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-left text-[13px] font-medium text-foreground transition-colors hover:bg-brand/[.08] active:bg-foreground/[.08]"
                    style={{
                      background: subAtivo ? PALETA[m.cor].bg : undefined,
                      color: subAtivo ? PALETA[m.cor].tx : undefined,
                    }}
                  >
                    <m.icone className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} style={{ color: subAtivo ? undefined : PALETA[m.cor].tx }} />
                    {m.nome}
                    {(avisos[m.id] ?? 0) > 0 && (
                      <span key={avisos[m.id]} className={`rc-pop ml-auto rounded-full px-1.5 text-[11px] leading-5 font-semibold ${classeContador(m.id)}`}>{textoAviso(m.id, avisos[m.id])}</span>
                    )}
                  </Link>
                ) : (
                  <span
                    key={m.id}
                    title={`${m.nome} — só para ${m.restrito === 'admin' ? 'administradores' : 'gestão'}`}
                    className="flex cursor-not-allowed items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-left text-[13px] font-semibold text-muted opacity-50"
                  >
                    <m.icone className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
                    {m.nome}
                  </span>
                )
              })}
              {(ATALHOS_DA_PASTA[id] ?? []).map((a) => {
                const href = `/painel/${slug}/${a.caminho}`
                const subAtivo = estaAtivo(pathname, href)
                return (
                  <Link
                    key={a.caminho}
                    href={href}
                    onClick={() => setAberto(false)}
                    className="flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-left text-[13px] font-medium text-foreground transition-colors hover:bg-brand/[.08] active:bg-foreground/[.08]"
                    style={{ background: subAtivo ? PALETA.neutro.bg : undefined, color: subAtivo ? PALETA.neutro.tx : undefined }}
                  >
                    <a.icone className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} style={{ color: subAtivo ? undefined : PALETA.neutro.tx }} />
                    {a.nome}
                  </Link>
                )
              })}
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}

// A pasta "Instrutores": Escalas, Registo de Horas e Férias vivem na mesma "pasta"
// da barra do computador/tablet: uma pílula só, que ao passar o rato
// mostra as três. No telemóvel continuam separadas (não há "hover").
const PASTA_HORARIOS: { id: string; rotulo: string }[] = [
  { id: 'horarios', rotulo: 'Escalas' },
  { id: 'assiduidade', rotulo: 'Registo de Horas' },
  { id: 'ferias', rotulo: 'Férias' },
]

export function NavLinkPastaHorarios({
  slug,
  bloqueados,
  escondidos = [],
}: {
  slug: string
  // id do módulo → motivo por que não está disponível para esta conta
  bloqueados: Record<string, string>
  // Itens que esta conta nem vê na pasta.
  escondidos?: string[]
}) {
  const pathname = usePathname()
  const modo = useModoBarra()
  const soIcone = modo === 'icones'
  const itens = PASTA_HORARIOS.filter((p) => !escondidos.includes(p.id)).map((p) => ({ ...p, modulo: moduloPorId(p.id), href: `/painel/${slug}/${p.id}` }))
  const disponiveis = itens.filter((i) => !bloqueados[i.id])
  const principal = disponiveis[0] ?? itens[0]
  // Mala de trabalho: lê-se bem em tamanho pequeno e identifica a pasta com a equipa (o
  // despertador das Escalas não dizia "Instrutores").
  const Icone = BriefcaseBusiness
  const ativo = itens.some((i) => estaAtivo(pathname, i.href))

  const [aberto, setAberto] = useState(false)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  const fecharRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pillRef = useRef<HTMLAnchorElement>(null)

  function abrir() {
    if (fecharRef.current) clearTimeout(fecharRef.current)
    const rect = pillRef.current?.getBoundingClientRect()
    if (!rect) return
    setPos({ left: rect.left, top: rect.bottom + 4 })
    setAberto(true)
  }
  function agendarFechar() {
    fecharRef.current = setTimeout(() => setAberto(false), 150)
  }
  function manterAberto() {
    if (fecharRef.current) clearTimeout(fecharRef.current)
  }

  return (
    <div className="shrink-0" onMouseEnter={abrir} onMouseLeave={agendarFechar} onFocus={abrir} onBlur={agendarFechar}>
      <Link
        ref={pillRef}
        href={principal.href}
        title={soIcone ? 'Instrutores' : undefined}
        aria-haspopup="menu"
        aria-expanded={aberto}
        className={`flex shrink-0 whitespace-nowrap font-medium tracking-tight text-foreground transition-colors ${formaPilula(modo)} ${ativo ? '' : 'hover:bg-foreground/[.05] active:bg-foreground/[.08]'}`}
        data-pilula={ativo ? 'ativa' : ''}
        style={{
          background: ativo ? 'var(--brand)' : undefined,
          color: ativo ? 'var(--ouro-texto)' : undefined,
        }}
      >
        <Icone className="h-3.5 w-3.5" strokeWidth={2.25} />
        {!soIcone && 'Instrutores'}
        {modo === 'nomes' && <ChevronDown className="h-3 w-3 opacity-60" strokeWidth={2.5} />}
      </Link>

      {aberto &&
        pos &&
        createPortal(
          <div onMouseEnter={manterAberto} onMouseLeave={agendarFechar} className="fixed z-50" style={{ left: pos.left, top: pos.top }}>
            <div role="menu" className="vidro-popover menu-entra flex flex-col gap-0.5 rounded-xl border p-1">
              {itens.map(({ id, rotulo, modulo: m, href }) => {
                const subAtivo = estaAtivo(pathname, href)
                const motivo = bloqueados[id]
                return motivo ? (
                  <span
                    key={id}
                    title={motivo}
                    className="flex cursor-not-allowed items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-left text-[13px] font-semibold text-muted opacity-50"
                  >
                    <m.icone className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
                    {rotulo}
                  </span>
                ) : (
                  <Link
                    key={id}
                    role="menuitem"
                    href={href}
                    onClick={() => setAberto(false)}
                    className="flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-left text-[13px] font-medium text-foreground transition-colors hover:bg-brand/[.08] active:bg-foreground/[.08]"
                    style={{
                      background: subAtivo ? PALETA[m.cor].bg : undefined,
                      color: subAtivo ? PALETA[m.cor].tx : undefined,
                    }}
                  >
                    <m.icone className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} style={{ color: subAtivo ? undefined : PALETA[m.cor].tx }} />
                    {rotulo}
                  </Link>
                )
              })}
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}

// Módulo ainda não acessível a este papel — mesma pílula visual dos
// outros, mas desativada, e também reage ao modo só-ícone.
export function NavLinkBloqueado({ id, titulo }: { id: string; titulo: string }) {
  const { icone: Icone, nome } = moduloPorId(id)
  const modo = useModoBarra()
  const soIcone = modo === 'icones'
  return (
    <span
      title={titulo}
      className={`flex shrink-0 cursor-not-allowed whitespace-nowrap font-medium tracking-tight text-muted opacity-40 ${formaPilula(modo)}`}
    >
      <Icone className="h-3.5 w-3.5" strokeWidth={2.5} />
      {!soIcone && nome}
    </span>
  )
}

// Telemóvel (<768px): barra fixa no fundo, ao estilo iOS — ícone +
// legenda pequena, sempre ao alcance do polegar.
export function NavLinkPhone({ href, id, aviso = 0, rotulo }: { href: string; id: string; aviso?: number; rotulo?: string }) {
  const { icone: Icone, nome: nomeModulo, curto: curtoModulo } = moduloPorId(id)
  const nome = rotulo ?? nomeModulo
  const curto = rotulo ?? curtoModulo
  const ativo = estaAtivo(usePathname(), href)
  return (
    <Link
      href={href}
      aria-label={nome}
      aria-current={ativo ? 'page' : undefined}
      className="item-separador relative flex min-w-0 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5"
      // --accent: o dourado que se lê em cada tema (mais escuro no claro).
      style={{ color: ativo ? 'var(--accent)' : 'var(--texto-vidro)' }}
    >
      <Icone className={`h-[22px] w-[22px] ${ativo ? 'rc-icone-ativo' : ''}`} strokeWidth={ativo ? 2.75 : 2.25} />
      {aviso > 0 && <span key={aviso} className={`rc-pop absolute top-0 left-1/2 ml-1.5 rounded-full px-1.5 text-[10px] leading-4 font-semibold ${classeContador(id)}`}>{textoAviso(id, aviso)}</span>}
      <span className={`max-w-full truncate text-[11px] ${ativo ? 'font-semibold' : 'font-medium'}`}>{curto ?? nome}</span>
    </Link>
  )
}

// Telemóvel e tablet ao alto (<1024px): barra de separadores com os
// módulos mais usados a que a conta tem acesso — quatro no telemóvel,
// seis no tablet — e um botão "Mais", que abre a lista completa (com
// nomes) numa folha ao fundo do ecrã. Antes era uma tira com todos os
// módulos, que obrigava a deslizar de lado às cegas; e no tablet ao alto
// a barra de cima ficava só com ícones, sem nomes.
const PRIORIDADE_TELEMOVEL = ['agenda', 'clientes', 'pagamentos', 'alertas', 'tarefas', 'treinos', 'aulas', 'leads', 'presencas']

export type ItemNavTelemovel = { id: string; acessivel: boolean; aviso: number; motivo?: string; rotulo?: string }

export function NavTelemovel({ slug, itens }: { slug: string; itens: ItemNavTelemovel[] }) {
  const pathname = usePathname()
  const [aberto, setAberto] = useState(false)
  const acessiveis = itens.filter((i) => i.acessivel)
  const principais = [
    ...PRIORIDADE_TELEMOVEL.map((id) => acessiveis.find((i) => i.id === id)).filter((i): i is ItemNavTelemovel => !!i),
    ...acessiveis.filter((i) => !PRIORIDADE_TELEMOVEL.includes(i.id)),
  ].slice(0, 6)
  const idsPrincipais = new Set(principais.map((i) => i.id))
  const resto = itens.filter((i) => !idsPrincipais.has(i.id))
  const avisosDe = (lista: ItemNavTelemovel[]) => lista.reduce((s, i) => s + (i.acessivel ? i.aviso : 0), 0)
  const ativoEm = (lista: ItemNavTelemovel[]) => lista.some((i) => i.acessivel && estaAtivo(pathname, `/painel/${slug}/${i.id}`))
  // No telemóvel o 5º e o 6º não aparecem na barra: os avisos e o "estás
  // aqui" deles contam para o botão "Mais" (versões à parte por tamanho).
  const soNoTablet = principais.slice(4)
  const avisosNoResto = avisosDe(resto)
  const avisosNoRestoTelemovel = avisosNoResto + avisosDe(soNoTablet)
  const ativoNoResto = ativoEm(resto)
  const ativoNoRestoTelemovel = ativoNoResto || ativoEm(soNoTablet)

  return (
    <>
      <nav
        aria-label="Módulos"
        // Pílula de vidro que flutua sobre o conteúdo (fase 3 da renovação).
        className="barra-flutuante vidro-espesso fixed inset-x-3 bottom-[calc(0.5rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-xl rounded-[28px] p-1 lg:hidden"
      >
        {principais.map((i, n) => (
          // O 5º e o 6º só cabem a partir do tablet.
          <div key={i.id} className={`min-w-0 flex-1 ${n >= 4 ? 'hidden sm:block' : ''}`}>
            <NavLinkPhone href={`/painel/${slug}/${i.id}`} id={i.id} aviso={i.aviso} rotulo={i.rotulo} />
          </div>
        ))}
        {resto.length > 0 && (
          <button
            type="button"
            onClick={() => setAberto(true)}
            aria-haspopup="dialog"
            aria-expanded={aberto}
            data-ativo={ativoNoRestoTelemovel || undefined}
            className="item-separador relative flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 sm:py-2"
          >
            {(
              [
                { ativo: ativoNoRestoTelemovel, avisos: avisosNoRestoTelemovel, cls: 'sm:hidden' },
                { ativo: ativoNoResto, avisos: avisosNoResto, cls: 'hidden sm:flex' },
              ] as const
            ).map((v) => (
              <span key={v.cls} className={`relative flex flex-col items-center gap-0.5 ${v.cls}`} style={{ color: v.ativo ? 'var(--foreground)' : 'var(--texto-vidro)' }}>
                <LayoutGrid className="h-[22px] w-[22px]" strokeWidth={v.ativo ? 2.75 : 2.25} />
                {v.avisos > 0 && (
                  <span key={v.avisos} className="rc-pop absolute -top-1.5 left-1/2 ml-1.5 rounded-full bg-serie-3 px-1.5 text-[10px] leading-4 font-semibold text-white">{v.avisos}</span>
                )}
                <span className={`text-[11px] ${v.ativo ? 'font-semibold' : 'font-medium'}`}>Mais</span>
              </span>
            ))}
          </button>
        )}
        {/* Gota de vidro que desliza para o separador onde se está. */}
        <IndicadorSegmento seletor='.item-separador[aria-current="page"], .item-separador[data-ativo]' alvoToque="a.item-separador" classe="gota-separador" />
      </nav>

      <FolhaInferior aberta={aberto} aoFechar={() => setAberto(false)} titulo="Todos os módulos" vidro>
        <ul className="grid grid-cols-3 gap-2 px-1 pt-1">
          {itens.flatMap((i) => {
            const { icone: Icone, cor, nome: nomeModulo, curto } = moduloPorId(i.id)
            const nome = i.rotulo ?? nomeModulo
            const href = `/painel/${slug}/${i.id}`
            // Atalhos de uma pasta (ex.: Aniversários) que entram logo a
            // seguir a este módulo, se a conta tiver acesso à pasta.
            const atalhos = Object.entries(ATALHOS_DA_PASTA).flatMap(([pasta, lista]) =>
              itens.some((x) => x.id === pasta && x.acessivel) ? lista.filter((a) => a.depoisDe === i.id) : []
            )
            const ativo = estaAtivo(pathname, href)
            const conteudo = (
              <>
                <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl" style={{ background: PALETA[cor].bg, color: PALETA[cor].tx }}>
                  <Icone className="h-[22px] w-[22px]" strokeWidth={2.25} />
                  {i.acessivel && i.aviso > 0 && (
                    <span className={`absolute -top-1.5 -right-1.5 rounded-full px-1.5 text-[10px] leading-4 font-semibold ring-2 ring-surface ${classeContador(i.id)}`}>{i.aviso}</span>
                  )}
                </span>
                <span className="mt-1.5 line-clamp-2 text-center text-xs leading-tight font-medium">{curto && nome.length > 16 ? curto : nome}</span>
              </>
            )
            return [
              <li key={i.id}>
                {i.acessivel ? (
                  <Link
                    href={href}
                    onClick={() => setAberto(false)}
                    aria-current={ativo ? 'page' : undefined}
                    className={`flex h-full min-h-[5.5rem] flex-col items-center rounded-2xl px-1.5 py-2.5 text-foreground transition-colors active:bg-foreground/[.06] ${ativo ? 'bg-foreground/[.06] ring-1 ring-border-strong' : ''}`}
                  >
                    {conteudo}
                  </Link>
                ) : (
                  <span title={i.motivo} className="flex h-full min-h-[5.5rem] cursor-not-allowed flex-col items-center rounded-2xl px-1.5 py-2.5 text-muted opacity-40">
                    {conteudo}
                  </span>
                )}
              </li>,
              ...atalhos.map((a) => {
                const hrefAtalho = `/painel/${slug}/${a.caminho}`
                const atalhoAtivo = estaAtivo(pathname, hrefAtalho)
                return (
                  <li key={a.caminho}>
                    <Link
                      href={hrefAtalho}
                      onClick={() => setAberto(false)}
                      aria-current={atalhoAtivo ? 'page' : undefined}
                      className={`flex h-full min-h-[5.5rem] flex-col items-center rounded-2xl px-1.5 py-2.5 text-foreground transition-colors active:bg-foreground/[.06] ${atalhoAtivo ? 'bg-foreground/[.06] ring-1 ring-border-strong' : ''}`}
                    >
                      <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl" style={{ background: PALETA.neutro.bg, color: PALETA.neutro.tx }}>
                        <a.icone className="h-[22px] w-[22px]" strokeWidth={2.25} />
                      </span>
                      <span className="mt-1.5 line-clamp-2 text-center text-xs leading-tight font-medium">{a.nome}</span>
                    </Link>
                  </li>
                )
              }),
            ]
          })}
        </ul>
      </FolhaInferior>
    </>
  )
}
