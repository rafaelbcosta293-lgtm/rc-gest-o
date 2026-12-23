import { LinhaDefinicao, campoCompacto, botaoCompacto } from '@/components/ListaDefinicoes'
import SubmitButton from '@/components/SubmitButton'
import { guardarConfigZsgo } from '@/app/painel/admin/acessos/actions'

// Um código do ZS Go (método de pagamento ou artigo), numa linha com
// "Guardar". Usado em Acessos (métodos) e em Serviços / Produtos (artigos).
// Com "opcoes" (a lista do próprio ZS Go) escolhe-se pelo nome em vez de
// copiar o código; sem ela (ZS Go sem resposta) fica o campo de texto.
export default function CampoZsgo({
  chave,
  label,
  valor,
  destino,
  opcoes,
  semValor = 'Por preencher',
}: {
  chave: string
  label: string
  valor: string
  destino: string
  opcoes?: { id: string; nome: string }[] | null
  // Texto quando está vazio (ex.: "Usa o do serviço").
  semValor?: string
}) {
  const desconhecido = !!opcoes && !!valor && !opcoes.some((o) => o.id === valor)
  return (
    <form action={guardarConfigZsgo}>
      <input type="hidden" name="chave" value={chave} />
      <input type="hidden" name="destino" value={destino} />
      <LinhaDefinicao
        rotulo={<label htmlFor={`zsgo-${chave}`}>{label}</label>}
        detalhe={!valor ? <span className="font-semibold text-amber-700 dark:text-amber-300">{semValor}</span> : undefined}
      >
        {opcoes ? (
          <select id={`zsgo-${chave}`} name="valor" defaultValue={valor} className={`${campoCompacto} w-56 max-sm:flex-1`}>
            <option value="">— escolher —</option>
            {desconhecido && <option value={valor}>Código antigo: {valor.slice(0, 8)}…</option>}
            {opcoes.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nome}
              </option>
            ))}
          </select>
        ) : (
          <input id={`zsgo-${chave}`} type="text" name="valor" defaultValue={valor} className={`${campoCompacto} w-56 font-mono max-sm:flex-1`} />
        )}
        <SubmitButton pendingText="…" className={botaoCompacto}>
          Guardar
        </SubmitButton>
      </LinhaDefinicao>
    </form>
  )
}
