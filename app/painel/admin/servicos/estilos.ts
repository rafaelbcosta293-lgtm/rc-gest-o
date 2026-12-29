// Estilos das listas compactas das Definições (ficheiro simples, sem
// 'use client', para poder ser usado tanto no servidor como no browser).

// Campos sem moldura até se passar por cima ou escrever: parece uma
// tabela, mas cada célula edita-se no sítio.
export const celula =
  'w-full min-w-0 rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-[13px] hover:border-border-subtle focus:border-brand focus:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--anel-foco)]'

// Planos: uma linha por plano, como numa folha de cálculo. No telemóvel
// fica em três colunas.
export const GRELHA =
  'grid items-center gap-x-1 grid-cols-3 md:grid-cols-[1.25rem_9rem_11rem_minmax(8rem,1fr)_6rem_5rem_3rem_5rem_1.75rem]'

// Produtos: nome, categoria, preço, ativo, guardar, eliminar.
export const GRELHA_PRODUTOS =
  'grid items-center gap-x-1 grid-cols-3 md:grid-cols-[minmax(8rem,1fr)_11rem_6rem_3rem_5rem_1.75rem]'
