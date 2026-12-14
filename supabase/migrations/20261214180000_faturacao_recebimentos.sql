-- Faturação: confirmação de que o dinheiro de um pagamento (ou de uma
-- venda) chegou mesmo — MB Way, TPA, transferência ou numerário. Fica
-- numa tabela à parte para não mexer nos pagamentos já registados.
-- Lê e escreve só a gestão (a conta da Coordenação e a do dono): o ecrã
-- Faturação da Coordenação e da Administração.
create table if not exists public.faturacao_recebimentos (
  id uuid primary key default gen_random_uuid(),
  pagamento_id uuid unique references public.pagamentos(id) on delete cascade,
  receita_id uuid unique references public.receitas_outras(id) on delete cascade,
  confirmado_por uuid references public.perfis(id),
  confirmado_em timestamptz not null default now(),
  constraint faturacao_recebimentos_uma_origem check (num_nonnulls(pagamento_id, receita_id) = 1)
);

alter table public.faturacao_recebimentos enable row level security;
revoke all on public.faturacao_recebimentos from anon, authenticated;
grant select, insert, delete on public.faturacao_recebimentos to authenticated;
create policy gestao_faturacao_recebimentos on public.faturacao_recebimentos
  for all to authenticated
  using ((select e_gestao()))
  with check ((select e_gestao()));
