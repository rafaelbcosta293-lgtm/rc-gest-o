// Definições do ZS Go guardadas em "config": o método de pagamento de cada
// forma de pagar e o artigo de cada mensalidade e taxa. Os métodos
// editam-se em Administração → Acessos; os artigos em Serviços / Produtos,
// junto do que se vende (pedido do Rafael, 22 dez 2026).
export const CHAVES_ZSGO: { chave: string; label: string; grupo: 'metodos' | 'artigos' }[] = [
  { chave: 'zsgo_metodo_numerario', label: 'Numerário', grupo: 'metodos' },
  { chave: 'zsgo_metodo_mb_way', label: 'MB Way', grupo: 'metodos' },
  { chave: 'zsgo_metodo_multibanco', label: 'Multibanco', grupo: 'metodos' },
  { chave: 'zsgo_metodo_transferencia', label: 'Transferência', grupo: 'metodos' },
  { chave: 'zsgo_produto_mensalidade', label: 'Mensalidade de Treino Personalizado', grupo: 'artigos' },
  { chave: 'zsgo_produto_mensalidade_acompanhado', label: 'Mensalidade de Treino Acompanhado', grupo: 'artigos' },
  { chave: 'zsgo_produto_mensalidade_pilates', label: 'Mensalidade de Pilates', grupo: 'artigos' },
  { chave: 'zsgo_produto_mensalidade_nutricao', label: 'Mensalidade de Nutrição', grupo: 'artigos' },
  { chave: 'zsgo_produto_mensalidade_virtuais', label: 'Mensalidade de Aulas Virtuais', grupo: 'artigos' },
  { chave: 'zsgo_produto_inscricao', label: 'Taxa de inscrição', grupo: 'artigos' },
  { chave: 'zsgo_produto_seguro', label: 'Seguro anual', grupo: 'artigos' },
  { chave: 'zsgo_produto_reativacao', label: 'Taxa de reativação', grupo: 'artigos' },
]
