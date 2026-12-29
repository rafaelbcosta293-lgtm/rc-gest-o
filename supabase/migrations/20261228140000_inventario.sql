-- Inventário dos consumíveis (pedido do Rafael, 28 dez 2026): cada estúdio
-- tem a sua lista de produtos, 100% editável, com uma quantidade mínima
-- própria por produto (2 rolos pode ser pouco, 2 garrafões pode chegar).
-- Quando uma contagem ou um uso deixa a quantidade no mínimo ou abaixo,
-- nasce um alerta para a gestão; volta a fechar-se sozinho quando o
-- produto é reposto acima do mínimo.

create table if not exists public.inventario_produtos (
  id uuid primary key default gen_random_uuid(),
  estudio_id smallint not null references public.estudios(id),
  nome text not null check (length(btrim(nome)) between 1 and 80),
  categoria text not null default 'Geral' check (length(btrim(categoria)) between 1 and 40),
  unidade text not null default 'un.' check (length(btrim(unidade)) between 1 and 15),
  quantidade numeric(10,2) not null default 0 check (quantidade >= 0),
  minimo numeric(10,2) not null default 0 check (minimo >= 0),
  notas text check (notas is null or length(notas) <= 300),
  contado_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references public.perfis(id) on delete set null
);

create unique index if not exists inventario_produtos_nome_unico
  on public.inventario_produtos (estudio_id, lower(btrim(nome)));
create index if not exists inventario_produtos_estudio on public.inventario_produtos (estudio_id);

-- Histórico: cada contagem, entrada (compra) ou saída (uso).
create table if not exists public.inventario_movimentos (
  id uuid primary key default gen_random_uuid(),
  produto_id uuid not null references public.inventario_produtos(id) on delete cascade,
  estudio_id smallint not null references public.estudios(id),
  tipo text not null check (tipo in ('contagem', 'entrada', 'saida')),
  antes numeric(10,2) not null,
  depois numeric(10,2) not null,
  feito_por uuid references public.perfis(id) on delete set null,
  feito_em timestamptz not null default now()
);
create index if not exists inventario_movimentos_produto on public.inventario_movimentos (produto_id, feito_em desc);

alter table public.inventario_produtos enable row level security;
alter table public.inventario_movimentos enable row level security;

create policy "gerir_inventario_produtos" on public.inventario_produtos for all
  using ((select e_gestao()) and (select tenho_estudio(estudio_id)))
  with check ((select e_gestao()) and (select tenho_estudio(estudio_id)));

create policy "gerir_inventario_movimentos" on public.inventario_movimentos for all
  using ((select e_gestao()) and (select tenho_estudio(estudio_id)))
  with check ((select e_gestao()) and (select tenho_estudio(estudio_id)));

-- O alerta fica ligado ao produto: não se repete enquanto estiver aberto e
-- desaparece com o produto, se este for apagado.
alter table public.alerts
  add column if not exists inventario_produto_id uuid references public.inventario_produtos(id) on delete cascade;
create index if not exists alerts_inventario_produto on public.alerts (inventario_produto_id) where inventario_produto_id is not null;

insert into public.alert_rules (chave, nome, descricao, severidade_base, ativo, limites) values
  ('inventario_a_terminar', 'Produto a terminar', 'Um produto do inventário chegou à quantidade mínima definida para ele.', 'Atenção', true, '{}')
on conflict (chave) do nothing;
