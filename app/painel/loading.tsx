// Enquanto a página carrega: o esqueleto do que vem aí, com um brilho a
// passar por cima (classe "esqueleto" em app/globals.css), em vez de
// caixas a piscar.
export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10" aria-busy="true" aria-label="A carregar">
      <div className="esqueleto h-4 w-20 rounded-full" />
      <div className="esqueleto mt-4 h-8 w-56 rounded-xl" />
      <div className="esqueleto mt-2 h-4 w-72 rounded-full" />

      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="esqueleto h-28 rounded-2xl" />
        ))}
      </div>
      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="esqueleto h-64 rounded-2xl lg:col-span-2" />
        <div className="esqueleto h-64 rounded-2xl" />
      </div>
    </div>
  )
}
