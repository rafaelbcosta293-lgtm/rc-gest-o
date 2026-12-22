import type { ReactNode } from 'react'
import { Barra, BarraOpcoes } from '@/components/Barra'

// Páginas da Administração juntas com separadores no cabeçalho (pedidos
// do Rafael, 22 dez 2026). Finanças: o Simulador dentro do Financeiro, os
// Vouchers dentro dos Pagamentos e as Faturas dentro da Faturação.
// Definições: as Contas dentro dos Acessos. Cada separador continua a ser
// a sua rota (os links antigos não se perdem); só o cabeçalho e o menu os
// juntam.

type Separador = { chave: string; href: string; rotulo: string; estudio: boolean }

const GRUPOS = {
  financeiro: [
    { chave: 'resumo', href: '/painel/admin/financeiro', rotulo: 'Resumo', estudio: true },
    { chave: 'simulador', href: '/painel/admin/simulador', rotulo: 'E se…', estudio: true },
  ],
  pagamentos: [
    { chave: 'pagamentos', href: '/painel/admin/pagamentos', rotulo: 'Pagamentos', estudio: true },
    { chave: 'vouchers', href: '/painel/admin/vouchers', rotulo: 'Vouchers', estudio: true },
  ],
  faturacao: [
    { chave: 'mes', href: '/painel/admin/faturacao', rotulo: 'Do mês', estudio: true },
    { chave: 'pendentes', href: '/painel/admin/faturas?ver=pendentes', rotulo: 'Por validar', estudio: true },
    { chave: 'emitidas', href: '/painel/admin/faturas?ver=emitidas', rotulo: 'Emitidas', estudio: true },
    { chave: 'rejeitadas', href: '/painel/admin/faturas?ver=rejeitadas', rotulo: 'Rejeitadas', estudio: true },
  ],
  acessos: [
    { chave: 'contas', href: '/painel/admin/contas', rotulo: 'Contas', estudio: false },
    { chave: 'protecao', href: '/painel/admin/acessos', rotulo: 'Proteção e faturação', estudio: false },
  ],
} satisfies Record<string, Separador[]>

export type GrupoSeparadores = keyof typeof GRUPOS

export default function SeparadoresAdmin({
  grupo,
  ativo,
  estudio,
  contagens,
}: {
  grupo: GrupoSeparadores
  ativo: string
  // Estúdio escolhido (slug): os separadores mantêm-no.
  estudio?: string
  // Um número pequeno ao lado do nome (ex.: faturas por validar).
  contagens?: Partial<Record<string, number>>
}) {
  return (
    <Barra rotulo="O que ver" className="w-fit max-w-full">
      <BarraOpcoes
        segmentado
        opcoes={GRUPOS[grupo].map((s: Separador) => {
          const n = contagens?.[s.chave]
          const rotulo: ReactNode = n ? (
            <>
              {s.rotulo} <span className="font-normal text-muted">{n}</span>
            </>
          ) : (
            s.rotulo
          )
          const href = estudio && s.estudio ? `${s.href}${s.href.includes('?') ? '&' : '?'}estudio=${estudio}` : s.href
          return { href, rotulo, ativo: s.chave === ativo }
        })}
      />
    </Barra>
  )
}
