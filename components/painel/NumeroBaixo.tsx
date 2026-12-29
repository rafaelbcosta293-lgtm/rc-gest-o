import type { LucideIcon } from 'lucide-react'
import Link from '@/components/LinkRapido'
import NumeroQueConta from '@/components/NumeroQueConta'

// O cartão baixo de um número, igual em todas as páginas (Início do
// estúdio, Pagamentos, Presenças, Leads…): rótulo pequeno em maiúsculas
// com ícone, número a contar. "destaque" é o cartão dourado (o número
// principal da página; uma ilha clara, também no tema escuro); "aviso"
// pinta o número de rubi; "tom" de salva (bom) ou mel (atenção).
export default function NumeroBaixo({
  label,
  valor,
  icone: Icone,
  href,
  extra,
  sufixo,
  nota,
  tom,
  aviso = false,
  destaque = false,
}: {
  label: string
  valor: string | number
  icone?: LucideIcon
  href?: string
  // Texto ao passar o rato (ex.: os nomes dos aniversariantes).
  extra?: string
  // Texto pequeno ao lado do número (ex.: "de 84").
  sufixo?: string
  // Linha pequena por baixo do número (ex.: os dias sem registo).
  nota?: string
  // Cor do número quando não é aviso: "bom" verde, "atencao" âmbar.
  tom?: 'bom' | 'atencao'
  aviso?: boolean
  destaque?: boolean
}) {
  const classe = `flex min-w-0 flex-col justify-between rounded-2xl px-3 py-2.5 shadow-card sm:px-4 sm:py-3 ${
    destaque ? 'ilha-clara text-[color:var(--ouro-texto)]' : 'border border-border-subtle bg-surface'
  } ${href ? 'cartao-ligacao' : ''}`
  const estilo = destaque ? { background: 'var(--ouro-cartao)' } : undefined
  const conteudo = (
    <>
      <span
        className={`flex min-w-0 items-center gap-1 text-[10.5px] leading-tight font-semibold tracking-[0.05em] uppercase sm:text-[11px] ${
          destaque ? 'text-[color:var(--ouro-texto)]/70' : 'text-muted'
        }`}
      >
        {Icone && <Icone className="h-3.5 w-3.5 shrink-0 max-sm:hidden" strokeWidth={2.25} />}
        <span className="line-clamp-2">{label}</span>
      </span>
      <span className="mt-1.5 flex items-baseline gap-1.5">
        <span
          className={`block text-2xl leading-none font-medium tracking-[-0.025em] tabular-nums sm:text-[26px] ${
            aviso
              ? 'text-erro'
              : tom === 'bom'
                ? 'text-sucesso'
                : tom === 'atencao'
                  ? 'text-atencao'
                  : destaque ? 'text-[color:var(--ouro-texto)]' : 'text-foreground'
          }`}
        >
          <NumeroQueConta valor={valor} />
        </span>
        {sufixo && <span className={`truncate text-xs ${destaque ? 'text-[color:var(--ouro-texto)]/70' : 'text-muted'}`}>{sufixo}</span>}
      </span>
      {nota && <span className={`mt-1 line-clamp-2 text-[11px] leading-snug ${destaque ? 'text-[color:var(--ouro-texto)]/70' : 'text-muted'}`}>{nota}</span>}
    </>
  )
  return href ? (
    <Link href={href} title={extra} className={classe} style={estilo}>
      {conteudo}
    </Link>
  ) : (
    <div title={extra} className={classe} style={estilo}>
      {conteudo}
    </div>
  )
}
