-- Inscrição, seguro e reativação passam a ser "planos" de um serviço
-- (Administração → Serviços / Produtos), com o preço lá definido, em vez
-- dos três valores fixos de config. Vazio = mensalidade.
alter table public.planos
  add column if not exists taxa text
  check (taxa in ('inscricao', 'seguro', 'reativacao'));

comment on column public.planos.taxa is
  'Vazio = mensalidade. inscricao/seguro/reativacao = taxa vendida com este preço (grupo "Taxas" no registo do pagamento).';
