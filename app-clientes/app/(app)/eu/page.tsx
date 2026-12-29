import { Suspense } from 'react'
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
    <div className="rc-cascata">
      <header className="flex items-center gap-4 pt-3">
        <span className="avatar flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-xl font-semibold">
          {conta.nome.trim().charAt(0).toUpperCase() || 'C'}
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-[1.6rem] leading-tight font-bold tracking-tight">{conta.nome}</h1>
          <p className="text-sm text-muted">
            {conta.estudio_nome} · Nº <span className="font-semibold tracking-wide text-foreground tabular-nums">{conta.numero}</span>
          </p>
        </div>
      </header>

      {/* O cabeçalho e a conta não esperam pelas avaliações. */}
      <Suspense fallback={<EsqueletoProgresso />}>
        <Progresso />
      </Suspense>

      <Seccao titulo="Conta">
        <Cartao className="divide-y divide-border/60 overflow-hidden text-sm">
          <Notificacoes chave={chave} modo="linha" />
          <p className="px-4 py-3.5">
            <span className="font-semibold">Mudar a password:</span> <span className="text-muted">peça à equipa um link por SMS.</span>
          </p>
          <p className="so-no-browser px-4 py-3.5">
            <span className="font-semibold">Usar como app:</span> <span className="text-muted">no menu do browser, «Adicionar ao ecrã principal».</span>
          </p>
          <form action={sair}>
            <button className="flex min-h-12 w-full items-center justify-center gap-2 text-[0.95rem] font-semibold text-[var(--perigo)] transition-colors duration-150 active:bg-erro-fundo active:duration-0">
              <LogOut className="h-[1.1rem] w-[1.1rem]" /> Terminar sessão
            </button>
          </form>
        </Cartao>
      </Seccao>
    </div>
  )
}

// Enquanto as avaliações chegam: a forma da secção (quatro números e um cartão).
function EsqueletoProgresso() {
  return (
    <div aria-busy="true" aria-label="A carregar o progresso" className="mt-7">
      <div className="esqueleto h-3.5 w-36 rounded" />
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="esqueleto h-[6.5rem] rounded-[18px]" />
        ))}
      </div>
      <div className="esqueleto mt-7 h-3.5 w-28 rounded" />
      <div className="esqueleto mt-3 h-40 rounded-[18px]" />
    </div>
  )
}
