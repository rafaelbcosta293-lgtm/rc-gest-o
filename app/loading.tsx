// Esqueleto das páginas fora do painel (entrar, recuperar a palavra-passe):
// um cartão ao centro, com o logótipo e os campos, como a página de entrada.
export default function Loading() {
  return (
    <div className="flex flex-1 items-center justify-center px-4" aria-busy="true" aria-label="A carregar">
      <div className="w-full max-w-sm rounded-3xl border border-border-subtle bg-surface p-8 shadow-card">
        <div className="esqueleto mx-auto h-9 w-24 rounded-lg" />
        <div className="esqueleto mt-8 h-11 rounded-xl" />
        <div className="esqueleto mt-3 h-11 rounded-xl" />
        <div className="esqueleto mt-6 h-11 rounded-full" />
      </div>
    </div>
  )
}
