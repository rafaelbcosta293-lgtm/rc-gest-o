import { LogOut } from 'lucide-react'
import Notificacoes from '@/components/Notificacoes'
import Progresso from '@/components/Progresso'
import { Cartao, Seccao } from '@/components/ui'
import { chaveNotificacoes, contaAtual } from '@/lib/dados'
import { sair } from '../../entrar/actions'

export const metadata = { title: 'Eu' }

// Eu: progresso (avaliações e presenças) e a conta. As aulas em vídeo
// estão em Planos; convidar um amigo no Hoje; o voucher em Descobrir.
export default async function EuPage() {
  const [conta, chave] = await Promise.all([contaAtual(), chaveNotificacoes()])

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

      <Progresso />

      <Seccao titulo="Conta">
        <Cartao className="divide-y divide-border text-sm">
          <Notificacoes chave={chave} modo="linha" />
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
