import Link from '@/components/LinkRapido'
import { Check, CircleAlert, Clock } from 'lucide-react'
import { ESTILO_EM_ATRASO, ESTILO_PAGO, ESTILO_POR_PAGAR } from '@/lib/estiloEstado'
import type { SupabaseClient } from '@supabase/supabase-js'
import { CATEGORIA_AJUSTE, type EstadoDespesa, ROTULO_ESTADO } from '@/lib/data/despesas'
import type { CategoriaOpcao } from './CamposCategoria'

export const ROTA_DESPESAS = '/painel/admin/despesas'

// As peças comuns da app (app/globals.css): o campo com anel de foco e os
// botões. Os nomes ficam para não mexer em quem os usa.
export const inputCls = 'campo'
export const botaoCls = 'botao botao-primario botao-pequeno'
export const botaoSecCls = 'botao botao-secundario botao-pequeno'

export const eur = (v: number) =>
  `${v < 0 ? '−' : ''}€${Math.abs(v)
    .toFixed(2)
    .replace('.', ',')
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}`

export const dataPt = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`

const NOMES_MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const nomeMes = (mes: string) => `${NOMES_MES[Number(mes.slice(5, 7)) - 1]} de ${mes.slice(0, 4)}`

// Cores dos estados (proposta B, 24/12/2026 — ver lib/estiloEstado.ts):
// paga a verde, em atraso a vermelho, a vencer com contorno dourado.
const COR_ESTADO: Record<EstadoDespesa, string> = {
  paga: ESTILO_PAGO,
  em_atraso: ESTILO_EM_ATRASO,
  a_vencer: ESTILO_POR_PAGAR,
  por_pagar: 'pilula-neutra',
}
const SIMBOLO_ESTADO: Record<EstadoDespesa, typeof Check | null> = { paga: Check, em_atraso: CircleAlert, a_vencer: Clock, por_pagar: null }

export function EtiquetaEstado({ estado }: { estado: EstadoDespesa }) {
  const Simbolo = SIMBOLO_ESTADO[estado]
  return (
    <span className={`pilula ${COR_ESTADO[estado]}`}>
      {Simbolo && <Simbolo className="h-3 w-3" strokeWidth={2.75} />}
      {ROTULO_ESTADO[estado]}
    </span>
  )
}

const SEPARADORES = [
  { href: ROTA_DESPESAS, label: 'Despesas do mês' },
  { href: `${ROTA_DESPESAS}/anual`, label: 'Vista anual (tabela)' },
  { href: `${ROTA_DESPESAS}/recorrentes`, label: 'Recorrentes e avisos' },
  { href: `${ROTA_DESPESAS}/categorias`, label: 'Categorias' },
]

export function SeparadoresDespesas({ ativo, qs = '' }: { ativo: string; qs?: string }) {
  return (
    <nav aria-label="Despesas" className="barra desliza mt-4 w-fit max-w-full">
      {SEPARADORES.map((s) => (
        <Link key={s.href} href={`${s.href}${qs}`} aria-current={s.href === ativo ? 'page' : undefined} className="barra-item">
          {s.label}
        </Link>
      ))}
    </nav>
  )
}

export function Mensagens({ error, ok }: { error?: string; ok?: string }) {
  const TEXTOS: Record<string, string> = {
    criada: 'Despesa registada.',
    editada: 'Despesa atualizada.',
    paga: 'Despesa marcada como paga.',
    'por-pagar': 'Despesa voltou a ficar por pagar.',
    anulada: 'Despesa anulada.',
    grelha: 'Tabela guardada.',
    'recorrente-criada': 'Despesa recorrente criada — as próximas ocorrências já estão no balanço.',
    'recorrente-editada': 'Despesa recorrente atualizada.',
    'recorrente-ativa': 'Despesa recorrente reativada.',
    'recorrente-parada': 'Despesa recorrente parada — deixou de gerar novas ocorrências.',
    'recorrente-eliminada': 'Despesa recorrente eliminada.',
    'categoria-criada': 'Categoria criada.',
    'subcategoria-criada': 'Subcategoria criada.',
    'categoria-renomeada': 'Categoria renomeada (as despesas já lançadas acompanham o novo nome).',
    'subcategoria-renomeada': 'Subcategoria renomeada (as despesas já lançadas acompanham o novo nome).',
    desativada: 'Desativada — deixa de aparecer nas listas de escolha.',
    reativada: 'Reativada.',
  }
  return (
    <>
      {error && <p role="alert" className="aviso aviso-erro mt-4">{error}</p>}
      {ok && TEXTOS[ok] && <p className="aviso aviso-sucesso mt-4">{TEXTOS[ok]}</p>}
    </>
  )
}

// Categorias ativas com as suas subcategorias ativas, pela ordem do Excel.
export async function carregarCategorias(supabase: SupabaseClient): Promise<CategoriaOpcao[]> {
  const { data, error } = await supabase
    .from('despesa_categorias')
    .select('nome, ordem, ativo, subs:despesa_subcategorias(nome, ativo)')
    .order('ordem')
  if (error) throw new Error(error.message)
  return (data ?? [])
    .filter((c) => c.ativo && c.nome !== CATEGORIA_AJUSTE)
    .map((c) => ({
      nome: c.nome,
      subs: ((c.subs ?? []) as { nome: string; ativo: boolean }[])
        .filter((s) => s.ativo)
        .map((s) => s.nome)
        .sort((a, b) => a.localeCompare(b, 'pt')),
    }))
}
