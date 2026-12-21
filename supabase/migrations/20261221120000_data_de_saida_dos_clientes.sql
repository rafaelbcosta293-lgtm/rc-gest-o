-- Data em que um cliente sai (pedido do dono, 21 dez 2026: "a data em
-- que o cliente sai também deve ficar registada"). Até aqui só o acerto
-- automático da noite preenchia "saiu_em"; quem passava um cliente a
-- Inativo na ficha deixava-o sem data. Agora é a própria base que a
-- grava, venha a mudança de onde vier, e guarda cada saída e regresso
-- em "clientes_saidas" (para medir quanto tempo os clientes ficam, mesmo
-- os que voltam).

create table if not exists public.clientes_saidas (
  id bigint generated always as identity primary key,
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  estudio_id smallint not null,
  data_saida date not null,
  data_regresso date,
  criado_em timestamptz not null default now()
);
create index if not exists clientes_saidas_cliente on public.clientes_saidas (cliente_id);
create index if not exists clientes_saidas_estudio_data on public.clientes_saidas (estudio_id, data_saida);

alter table public.clientes_saidas enable row level security;
create policy ver_clientes_saidas on public.clientes_saidas for select using ((select e_gestao()));

create or replace function public.registar_saida_cliente()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  hoje date := (now() at time zone 'Europe/Lisbon')::date;
begin
  if new.estado is not distinct from old.estado then
    return new;
  end if;
  if new.estado = 'Inativo' then
    new.saiu_em := coalesce(new.saiu_em, hoje);
    if not new.teste then
      insert into public.clientes_saidas (cliente_id, estudio_id, data_saida)
      values (new.id, new.estudio_id, new.saiu_em);
    end if;
  elsif old.estado = 'Inativo' then
    new.saiu_em := null;
    update public.clientes_saidas
       set data_regresso = hoje
     where cliente_id = new.id and data_regresso is null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_saida_cliente on public.clientes;
create trigger trg_saida_cliente
  before update of estado on public.clientes
  for each row execute function public.registar_saida_cliente();

-- O mesmo por serviço (a ficha de um serviço que o cliente deixa).
create or replace function public.registar_saida_servico()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.estado is not distinct from old.estado then
    return new;
  end if;
  if new.estado = 'Inativo' then
    new.saiu_em := coalesce(new.saiu_em, (now() at time zone 'Europe/Lisbon')::date);
  elsif old.estado = 'Inativo' then
    new.saiu_em := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_saida_servico on public.clientes_servicos;
create trigger trg_saida_servico
  before update of estado on public.clientes_servicos
  for each row execute function public.registar_saida_servico();
