import Marca from '@/components/Marca'
import { criarSupabase } from '@/lib/supabase'
import FormConvite from './FormConvite'

export const metadata = { title: 'Convite' }

// Página pública do convite: quem a abre vê quem o convidou (só o
// primeiro nome) e deixa o contacto. Não mostra mais nada da conta.
export default async function ConvitePage({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params
  const supabase = await criarSupabase()
  const { data } = await supabase.rpc('dados_convite', { p_codigo: codigo.slice(0, 20) })
  const convite = (Array.isArray(data) ? data[0] : null) as { nome: string; estudio: string; servicos: { nome: string }[] } | null

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col px-6 pt-[max(3rem,10vh)] pb-8">
      <div className="flex justify-center">
        <Marca largura={168} />
      </div>
      {convite ? (
        <>
          <h1 className="mt-10 text-[1.7rem] leading-tight font-bold tracking-tight">Tem um convite</h1>
          <p className="mt-2 text-[0.95rem] leading-snug text-muted">
            {convite.nome} treina no RC Private Fitness Studio{convite.estudio ? `, em ${convite.estudio},` : ''} e deixou-lhe um convite para conhecer o
            estúdio. Deixe o seu contacto e marcamos uma visita.
          </p>
          <FormConvite codigo={codigo} servicos={(convite.servicos ?? []).map((s) => s.nome).filter(Boolean)} />
        </>
      ) : (
        <>
          <h1 className="mt-10 text-[1.7rem] leading-tight font-bold tracking-tight">Convite sem efeito</h1>
          <p className="mt-2 text-[0.95rem] leading-snug text-muted">Este link já não é válido. Peça um novo a quem o convidou.</p>
        </>
      )}
      <p className="mt-auto pt-8 text-center text-xs text-zinc-400">RC Private Fitness Studio</p>
    </main>
  )
}
