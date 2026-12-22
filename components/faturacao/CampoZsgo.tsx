import { LinhaDefinicao, campoCompacto, botaoCompacto } from '@/components/ListaDefinicoes'
import SubmitButton from '@/components/SubmitButton'
import { guardarConfigZsgo } from '@/app/painel/admin/acessos/actions'

// Um código do ZS Go (método de pagamento ou artigo), numa linha com
// "Guardar". Usado em Acessos (métodos) e em Serviços / Produtos (artigos).
export default function CampoZsgo({ chave, label, valor, destino }: { chave: string; label: string; valor: string; destino: string }) {
  return (
    <form action={guardarConfigZsgo}>
      <input type="hidden" name="chave" value={chave} />
      <input type="hidden" name="destino" value={destino} />
      <LinhaDefinicao
        rotulo={<label htmlFor={`zsgo-${chave}`}>{label}</label>}
        detalhe={!valor ? <span className="font-semibold text-amber-700 dark:text-amber-300">Por preencher</span> : undefined}
      >
        <input id={`zsgo-${chave}`} type="text" name="valor" defaultValue={valor} className={`${campoCompacto} w-56 font-mono max-sm:flex-1`} />
        <SubmitButton pendingText="…" className={botaoCompacto}>
          Guardar
        </SubmitButton>
      </LinhaDefinicao>
    </form>
  )
}
