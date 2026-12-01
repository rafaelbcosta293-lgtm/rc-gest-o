-- Qualquer pagamento pode pedir fatura — também as vendas de produtos e
-- de vouchers, que não são pagamentos de um cliente (ficam em
-- receitas_outras e quem compra pode nem ter ficha). O pedido passa a
-- poder nascer de uma venda: tem "receita_id" em vez de "pagamento_id",
-- e o cliente é opcional (o nome e o NIF de quem compra vão no rascunho).
alter table public.pedidos_fatura alter column pagamento_id drop not null;
alter table public.pedidos_fatura alter column cliente_id drop not null;
alter table public.pedidos_fatura
  add column if not exists receita_id uuid references public.receitas_outras (id) on delete cascade;

-- Um pedido é sempre de uma coisa só: de um pagamento ou de uma venda.
alter table public.pedidos_fatura
  add constraint pedidos_fatura_uma_origem check (num_nonnulls(pagamento_id, receita_id) = 1);

create unique index if not exists pedidos_fatura_um_por_receita
  on public.pedidos_fatura (receita_id) where (estado <> 'rejeitada');
