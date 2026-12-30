import { LogOut } from 'lucide-react'
import Notificacoes from '@/components/Notificacoes'
import { Cartao, Seccao, TituloPagina, Voltar } from '@/components/ui'
import { chaveNotificacoes } from '@/lib/dados'
import { sair } from '../../entrar/actions'

export const metadata = { title: 'Conta' }

// O que é da conta (notificações, palavra-passe, terminar sessão) numa
// página só, a partir da página Eu (pedido de 30 dez 2026).
export default async function ContaPage() {
  const chave = await chaveNotificacoes()
  return (
    <div className="rc-cascata">
      <Voltar href="/eu">Eu</Voltar>
      <TituloPagina titulo="Conta" />
      <Seccao titulo="Definições">
        <Cartao className="divide-y divide-border/60 overflow-hidden text-sm">
          <Notificacoes chave={chave} modo="linha" />
          <p className="px-4 py-3.5">
            <span className="font-semibold">Mudar a password:</span> <span className="text-muted">peça à equipa um link por SMS.</span>
          </p>
          <p className="so-no-browser px-4 py-3.5">
            <span className="font-semibold">Usar como app:</span> <span className="text-muted">no menu do browser, «Adicionar ao ecrã principal».</span>
          </p>
        </Cartao>
      </Seccao>
      <Cartao className="mt-6 overflow-hidden">
        <form action={sair}>
          <button className="flex min-h-12 w-full items-center justify-center gap-2 text-[0.95rem] font-semibold text-[var(--perigo)] transition-colors duration-150 active:bg-erro-fundo active:duration-0">
            <LogOut className="h-[1.1rem] w-[1.1rem]" /> Terminar sessão
          </button>
        </form>
      </Cartao>
    </div>
  )
}
