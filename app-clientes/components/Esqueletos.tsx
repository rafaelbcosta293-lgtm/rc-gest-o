// Esqueletos com a forma de cada ecrã, mostrados enquanto os dados chegam
// (loading.tsx de cada separador). Só aparecem passado um instante (assim
// não piscam nas navegações rápidas) e têm um brilho que passa por cima
// (app/globals.css: .esqueleto, .esqueleto-pagina). A classe
// .esqueleto-pagina também diz ao TransicaoDePagina para esperar.

function Caixa({ className }: { className: string }) {
  return <div className={`esqueleto ${className}`} />
}

function Pagina({ children }: { children: React.ReactNode }) {
  return (
    <div aria-busy="true" aria-label="A carregar" className="esqueleto-pagina pt-3">
      {children}
    </div>
  )
}

function Titulo() {
  return <Caixa className="h-8 w-44 rounded-lg" />
}

function Linhas({ n, altura = 'h-16' }: { n: number; altura?: string }) {
  return (
    <div className="mt-2 overflow-hidden rounded-[18px]">
      {Array.from({ length: n }, (_, i) => (
        <Caixa key={i} className={`${altura} ${i ? 'mt-px' : ''}`} />
      ))}
    </div>
  )
}

// Hoje: saudação, o cartão escuro da sessão e os dois botões.
export function EsqueletoHoje() {
  return (
    <Pagina>
      <Caixa className="h-3.5 w-32 rounded" />
      <Caixa className="mt-2 h-8 w-52 rounded-lg" />
      <div className="vidro-escuro mt-5 h-[11.5rem] rounded-3xl p-5 opacity-80">
        <div className="h-3 w-28 rounded bg-white/15" />
        <div className="mt-4 h-10 w-28 rounded-lg bg-white/15" />
        <div className="mt-4 h-4 w-48 rounded bg-white/10" />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <Caixa className="h-[4.5rem] rounded-[22px]" />
        <Caixa className="h-[4.5rem] rounded-[22px]" />
      </div>
      <Caixa className="mt-6 h-14 rounded-[18px]" />
    </Pagina>
  )
}

// Marcações: grupos por dia com linhas de 64 px.
export function EsqueletoMarcacoes() {
  return (
    <Pagina>
      <Titulo />
      <Caixa className="mt-6 h-3.5 w-20 rounded" />
      <Linhas n={2} />
      <Caixa className="mt-6 h-3.5 w-24 rounded" />
      <Linhas n={1} />
      <Caixa className="mt-8 h-3.5 w-28 rounded" />
      <Caixa className="mt-3 h-11 rounded-full" />
      <Linhas n={3} />
    </Pagina>
  )
}

// Planos: a lista dos planos e a ligação às aulas em vídeo.
export function EsqueletoPlanos() {
  return (
    <Pagina>
      <Titulo />
      <div className="mt-4">
        <Linhas n={3} altura="h-[4.5rem]" />
      </div>
      <Caixa className="mt-8 h-3.5 w-28 rounded" />
      <Caixa className="mt-3 h-[4.75rem] rounded-[18px]" />
    </Pagina>
  )
}

// Eu: avatar e nome, os quatro números e a conta.
export function EsqueletoEu() {
  return (
    <Pagina>
      <div className="flex items-center gap-4">
        <Caixa className="h-14 w-14 shrink-0 rounded-full" />
        <div className="flex-1">
          <Caixa className="h-7 w-40 rounded-lg" />
          <Caixa className="mt-2 h-3.5 w-28 rounded" />
        </div>
      </div>
      <Caixa className="mt-8 h-3.5 w-36 rounded" />
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {[0, 1, 2, 3].map((i) => (
          <Caixa key={i} className="h-[6.5rem] rounded-[18px]" />
        ))}
      </div>
      <Caixa className="mt-8 h-3.5 w-20 rounded" />
      <Linhas n={3} altura="h-14" />
    </Pagina>
  )
}

// Aulas virtuais: categorias e capas 16:9.
export function EsqueletoVideos() {
  return (
    <Pagina>
      <Caixa className="h-5 w-20 rounded" />
      <Caixa className="mt-3 h-8 w-48 rounded-lg" />
      <div className="mt-4 flex gap-2">
        <Caixa className="h-9 w-24 rounded-full" />
        <Caixa className="h-9 w-20 rounded-full" />
        <Caixa className="h-9 w-28 rounded-full" />
      </div>
      <div className="mt-6 space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3.5">
            <Caixa className="aspect-video w-[7.25rem] shrink-0 rounded-xl" />
            <div className="flex-1">
              <Caixa className="h-4 w-full rounded" />
              <Caixa className="mt-2 h-3.5 w-24 rounded" />
            </div>
          </div>
        ))}
      </div>
    </Pagina>
  )
}

// Descobrir (e as páginas de um serviço): título e cartões de serviço.
export function EsqueletoServicos() {
  return (
    <Pagina>
      <Titulo />
      <Caixa className="mt-2.5 h-4 w-24 rounded" />
      <div className="mt-4 space-y-3.5">
        <Caixa className="h-60 rounded-[22px]" />
        <Caixa className="h-60 rounded-[22px]" />
      </div>
    </Pagina>
  )
}
