import Link from 'next/link'
import { ChevronRight, LogOut, MonitorPlay } from 'lucide-react'
import BotaoConvite from '@/components/BotaoConvite'
import OferecerVoucher from '@/components/OferecerVoucher'
import Progresso from '@/components/Progresso'
import { Cartao, Etiqueta, Seccao } from '@/components/ui'
import { contaAtual, servicosDoEstudio, totalAulasVirtuais } from '@/lib/dados'
import { plural } from '@/lib/vistas'
import { sair } from '../../entrar/actions'

export const metadata = { title: 'Eu' }

// Eu: progresso (avaliações e presenças), aulas em vídeo e a conta.
export default async function EuPage() {
  const conta = await contaAtual()
  const [totalVideos, servicos] = await Promise.all([totalAulasVirtuais(), servicosDoEstudio()])

  return (
    <div>
      <header className="flex items-center gap-4 pt-3">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-xl font-bold text-brand dark:bg-soft">
          {conta.nome.trim().charAt(0).toUpperCase() || 'C'}
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-[1.7rem] leading-tight font-bold tracking-tight">{conta.nome}</h1>
          <p className="text-sm text-muted">
            {conta.estudio_nome} · Nº <span className="font-mono font-semibold tracking-wide text-foreground">{conta.numero}</span>
          </p>
        </div>
      </header>

      {(conta.aulas_virtuais || totalVideos > 0) && (
        <Link href="/videos" className="mt-5 flex items-center gap-3.5 rounded-2xl bg-surface p-4 shadow-card ring-1 ring-border active:bg-soft">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-brand dark:bg-soft">
            <MonitorPlay className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2 font-semibold">
              Aulas em vídeo
              {!conta.aulas_virtuais && <Etiqueta tom="info">Novo</Etiqueta>}
            </span>
            {conta.aulas_virtuais && totalVideos > 0 && (
              <span className="mt-0.5 block text-sm leading-snug text-muted">{plural(totalVideos, 'aula', 'aulas')}</span>
            )}
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-faint" />
        </Link>
      )}

      <Progresso />

      <Seccao titulo="Convidar um amigo">
        <Cartao className="p-4">
          <p className="text-[0.95rem] leading-snug">Conhece alguém que gostava de treinar connosco? Envie-lhe o seu convite.</p>
          <div className="mt-3">
            <BotaoConvite />
          </div>
        </Cartao>
      </Seccao>

      <Seccao titulo="Oferecer um voucher">
        <Cartao className="p-4">
          <p className="text-[0.95rem] leading-snug">Ofereça treino a alguém de quem gosta. A equipa combina consigo o valor.</p>
          <div className="mt-3">
            <OferecerVoucher servicos={servicos.map((s) => s.nome)} contaId={conta.id} />
          </div>
        </Cartao>
      </Seccao>

      <Seccao titulo="Conta">
        <Cartao className="divide-y divide-border text-sm">
          <p className="px-4 py-3.5">
            <span className="font-semibold">Mudar a password:</span> <span className="text-muted">peça à equipa um link por SMS.</span>
          </p>
          <p className="px-4 py-3.5">
            <span className="font-semibold">Usar como app:</span> <span className="text-muted">no menu do browser, «Adicionar ao ecrã principal».</span>
          </p>
        </Cartao>
        <form action={sair} className="mt-3">
          <button className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-surface text-[0.95rem] font-semibold text-red-700 dark:text-red-400 ring-1 ring-border active:bg-soft">
            <LogOut className="h-[1.1rem] w-[1.1rem]" /> Terminar sessão
          </button>
        </form>
      </Seccao>
    </div>
  )
}
