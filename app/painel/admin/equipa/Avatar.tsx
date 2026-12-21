import { iniciais } from '@/lib/data/equipaRH'

// Foto da pessoa, ou as iniciais num círculo dourado.
export default function Avatar({ nome, foto, tamanho = 48 }: { nome: string; foto: string | null; tamanho?: number }) {
  const estilo = { width: tamanho, height: tamanho }
  if (foto) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={foto} alt={nome} style={estilo} className="shrink-0 rounded-full object-cover ring-1 ring-black/5" />
  }
  return (
    <span
      aria-hidden
      style={{ ...estilo, fontSize: Math.round(tamanho * 0.36), background: 'linear-gradient(135deg, #ecd9a3, var(--brand))' }}
      className="grid shrink-0 place-items-center rounded-full font-semibold tracking-wide text-zinc-900"
    >
      {iniciais(nome)}
    </span>
  )
}
