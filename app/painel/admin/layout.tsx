import { Suspense } from 'react'
import BotaoTema from '@/components/BotaoTema'
import { classeCabecalho, classeDoTema, logotipoDoTema, temaAtual } from '@/lib/tema'
import Link from '@/components/LinkRapido'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getSessaoAtual } from '@/lib/data/sessao'
import { podeAcederAdmin } from '@/lib/data/acessos'
import { obterEstadosBanner } from '@/lib/data/smsGateway'
import { listarContactosAgendados } from '@/lib/data/contactosAgendados'
import BarraSmsGatewayOffline from '@/components/BarraSmsGatewayOffline'
import AlertaContactosAgendados from '@/components/AlertaContactosAgendados'
import AlertaDespesas from '@/components/AlertaDespesas'
import { hojeEmLisboa, listarAvisosDespesas } from '@/lib/data/despesas'
import AvisosHorario from '@/components/AvisosHorario'
import AvisoAcessos from '@/components/AvisoAcessos'
import { contarLembretesPorTratar } from '@/lib/data/lembretes'
import { contarFechosPorAprovar } from '@/lib/data/horasEquipa'
import AdminNav from './AdminNav'

// Administração é só para o dono da app — verificado por email antes de
// sequer chegar à password partilhada da área (essa é uma segunda
// camada opcional, esta é obrigatória).
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const tema = await temaAtual()
  const hoje = hojeEmLisboa()
  const [sessao, estadosBanner, contactosAgendados, avisosDespesas, { count: pendentesFaturas }, lembretesPorTratar, horasPorAprovar] = await Promise.all([
    getSessaoAtual(),
    obterEstadosBanner(supabase),
    listarContactosAgendados(supabase),
    listarAvisosDespesas(supabase, hoje),
    supabase
      .from('pedidos_fatura')
      .select('id', { count: 'exact', head: true })
      .in('estado', ['pendente', 'erro', 'a_emitir']),
    contarLembretesPorTratar(supabase, hoje),
    contarFechosPorAprovar(supabase),
  ])

  if (!podeAcederAdmin(sessao.email)) {
    redirect('/painel?erro=sem-acesso')
  }

  return (
    // "contraste": o mesmo tema dos estúdios e da Coordenação — fundo
    // escuro, tudo o que se toca ou edita em claro (ver app/globals.css).
    // Só a barra de cima fica toda escura ("dark").
    // "campos-claros": todas as caixas de texto da área ficam brancas.
    <div className={`${classeDoTema(tema)} campos-claros flex min-h-full flex-col`}>
      {/* Faixa + barra num único wrapper sticky — ver nota equivalente
          em app/painel/[estudio]/layout.tsx. */}
      <div className="topo-seguro sticky top-0 z-10 flex flex-col">
        <BarraSmsGatewayOffline estadosIniciais={estadosBanner} />
        <AlertaContactosAgendados contactosIniciais={contactosAgendados} />
        <AlertaDespesas avisos={avisosDespesas} />
        {/* Em Suspense: o aviso tem a sua própria consulta e, sem isto, a
            página inteira só era enviada depois de ela responder. Assim a
            página sai logo e o aviso entra quando chegar. */}
        <Suspense fallback={null}>
          <AvisoAcessos supabase={supabase} />
          <AvisosHorario supabase={supabase} userId={sessao.userId} email={sessao.email} />
        </Suspense>
        <header className={`${classeCabecalho(tema)} tema-proprio shadow-deep flex items-center gap-3 border-b border-border-subtle bg-surface/80 px-4 py-2.5 backdrop-blur-xl`}>
          <Link href="/painel" className="flex shrink-0 items-center">
            <Image src={logotipoDoTema(tema)} alt="RC Private Fitness Studio" width={638} height={257} className="h-8 w-auto" priority />
          </Link>
          <AdminNav pendentesFaturas={pendentesFaturas ?? 0} despesasAPagar={avisosDespesas.length} lembretesPorTratar={lembretesPorTratar} horasPorAprovar={horasPorAprovar} escuro={tema === 'escuro'} />
          <BotaoTema tema={tema} className="ml-auto flex shrink-0 items-center justify-center rounded-full p-2 text-muted hover:bg-foreground/[.06] hover:text-foreground pointer-coarse:p-[11px]" />
        </header>
      </div>
      <div className="flex-1">{children}</div>
    </div>
  )
}
