import { Suspense } from 'react'
import BotaoTema from '@/components/BotaoTema'
import { classeCabecalho, classeDoTema, logotipoDoTema, temaAtual } from '@/lib/tema'
import Link from '@/components/LinkRapido'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getSessaoAtual } from '@/lib/data/sessao'
import { podeAcederCoordenacao } from '@/lib/data/acessos'
import { obterEstadosBanner } from '@/lib/data/smsGateway'
import { listarContactosAgendados } from '@/lib/data/contactosAgendados'
import BarraSmsGatewayOffline from '@/components/BarraSmsGatewayOffline'
import AlertaContactosAgendados from '@/components/AlertaContactosAgendados'
import AvisosHorario from '@/components/AvisosHorario'
import CoordenacaoNav from './CoordenacaoNav'
import SeparadoresCoordenacao from '@/components/painel/SeparadoresCoordenacao'
import { contarTarefasUrgentes } from '@/lib/data/tarefas'
import { contarProdutosATerminar } from '@/lib/data/inventario'
import { hojeEmLisboa } from '@/lib/data/hoje'

// Coordenação é só para o dono e para a conta geral do negócio —
// verificado por email antes de sequer chegar à password partilhada da
// área (essa é uma segunda camada opcional, esta é obrigatória).
export default async function CoordenacaoLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const tema = await temaAtual()
  const [sessao, estadosBanner, contactosAgendados, tarefasUrgentes, produtosATerminar] = await Promise.all([
    getSessaoAtual(),
    obterEstadosBanner(supabase),
    listarContactosAgendados(supabase),
    contarTarefasUrgentes(supabase, hojeEmLisboa()),
    contarProdutosATerminar(supabase),
  ])

  if (!podeAcederCoordenacao(sessao.email)) {
    redirect('/painel?erro=sem-acesso')
  }

  return (
    // O mesmo tema dos estúdios: fundo escuro, o que se toca em claro.
    <div className={`${classeDoTema(tema)} flex min-h-full flex-col`}>
      {/* Faixa + barra num único wrapper sticky — ver nota equivalente
          em app/painel/[estudio]/layout.tsx. */}
      <div className="topo-seguro sticky top-0 z-10 flex flex-col">
        <BarraSmsGatewayOffline estadosIniciais={estadosBanner} />
        <AlertaContactosAgendados contactosIniciais={contactosAgendados} />
        {/* Em Suspense: o aviso tem a sua própria consulta e, sem isto, a
            página inteira só era enviada depois de ela responder. Assim a
            página sai logo e o aviso entra quando chegar. */}
        <Suspense fallback={null}>
          <AvisosHorario supabase={supabase} userId={sessao.userId} email={sessao.email} />
        </Suspense>
        <header className={`${classeCabecalho(tema)} tema-proprio shadow-deep flex items-center gap-3 border-b border-border-subtle bg-surface/80 px-4 py-2.5 backdrop-blur-xl`}>
          <Link href="/painel" className="flex shrink-0 items-center">
            <Image src={logotipoDoTema(tema)} alt="RC Private Fitness Studio" width={638} height={257} className="h-8 w-auto" priority />
          </Link>
          <CoordenacaoNav tarefasUrgentes={tarefasUrgentes} produtosATerminar={produtosATerminar} />
          <BotaoTema tema={tema} className="ml-auto flex shrink-0 items-center justify-center rounded-full p-2 text-muted hover:bg-brand/[.07] hover:text-foreground pointer-coarse:p-[11px]" />
        </header>
      </div>
      <div className="flex-1">
        <SeparadoresCoordenacao />
        {children}
      </div>
    </div>
  )
}
