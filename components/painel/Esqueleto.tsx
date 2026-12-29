// Peças do esqueleto que aparece enquanto uma página carrega (loading.tsx
// de cada área). Têm a forma das páginas a sério, para nada saltar quando
// os dados chegam. O brilho é a classe "esqueleto" (app/globals.css) e
// pára com "reduzir movimento".

// "← Resumo", título e a linha de números por baixo (CabecalhoPagina).
export function EsqueletoCabecalho({ voltar = true }: { voltar?: boolean }) {
  return (
    <div>
      {voltar && <div className="esqueleto mb-2 h-4 w-20 rounded-full" />}
      <div className="esqueleto h-8 w-56 rounded-xl" />
      <div className="esqueleto mt-2 h-3.5 w-64 max-w-full rounded-full" />
    </div>
  )
}

// Fila de cartões de números (CartaoNumero, NumeroBaixo).
export function EsqueletoNumeros({ n = 4, alto = 'h-[68px] sm:h-24', className = 'grid-cols-2 lg:grid-cols-4' }: { n?: number; alto?: string; className?: string }) {
  return (
    <div className={`grid gap-3 sm:gap-4 ${className}`}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className={`esqueleto rounded-2xl ${alto}`} />
      ))}
    </div>
  )
}

// Um cartão com título e linhas de lista (clientes, pagamentos, leads).
export function EsqueletoLista({ linhas = 6 }: { linhas?: number }) {
  return (
    <div className="rounded-2xl border border-border-subtle p-4">
      <div className="esqueleto h-3 w-28 rounded-full" />
      <div className="mt-4 space-y-3">
        {Array.from({ length: linhas }, (_, i) => (
          <div key={i} className="flex items-center gap-3">
            <div className="esqueleto h-9 w-9 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1">
              <div className="esqueleto h-3.5 rounded-full" style={{ width: `${60 - ((i * 13) % 30)}%` }} />
              <div className="esqueleto mt-1.5 h-3 w-1/4 rounded-full" />
            </div>
            <div className="esqueleto h-6 w-16 shrink-0 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  )
}

// Separadores em pílula (segmentado).
export function EsqueletoSeparadores({ n = 3 }: { n?: number }) {
  return (
    <div className="mx-auto flex w-fit gap-1 rounded-full bg-[var(--seg-calha)] p-1">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="esqueleto h-8 w-24 rounded-full" />
      ))}
    </div>
  )
}
