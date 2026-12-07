-- Planos de treino na app do cliente.
--
-- Um plano (sessoes + sessao_exercicios) pode ser mostrado ao cliente na
-- app: no Treino Acompanhado cada cliente segue o seu plano individual e
-- consulta-o no telemóvel durante a sessão. Pode haver mais de um plano à
-- vista ao mesmo tempo (ex.: Treino A e Treino B).
--
-- Só vai para a app o que o cliente precisa para treinar: título, data,
-- quem fez o plano e os exercícios (séries, repetições, carga, descanso e
-- a nota de cada exercício). Nunca as notas internas ("como correu",
-- nota para o próximo PT).
alter table public.sessoes add column if not exists na_app boolean not null default false;
create index if not exists sessoes_na_app_idx on public.sessoes (cliente_id) where na_app;

-- Quando um plano que está na app muda (ou entra/sai da app), a conta do
-- cliente fica marcada para ser copiada na volta seguinte da
-- sincronização (até um minuto), em vez de esperar pela cópia periódica.
create or replace function public.plano_na_app_mudou()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_cliente uuid;
begin
  if tg_table_name = 'sessoes' then
    if tg_op = 'DELETE' then
      if old.na_app then v_cliente := old.cliente_id; end if;
    elsif tg_op = 'INSERT' then
      if new.na_app then v_cliente := new.cliente_id; end if;
    elsif new.na_app or old.na_app then
      v_cliente := new.cliente_id;
    end if;
  elsif tg_op = 'DELETE' then
    select s.cliente_id into v_cliente from public.sessoes s where s.id = old.sessao_id and s.na_app;
  else
    select s.cliente_id into v_cliente from public.sessoes s where s.id = new.sessao_id and s.na_app;
  end if;

  if v_cliente is not null then
    update public.app_clientes_contas
       set sincronizado_em = null
     where cliente_id = v_cliente and ativa and sincronizado_em is not null;
  end if;
  return null;
end $$;
revoke all on function public.plano_na_app_mudou() from public, anon, authenticated;

drop trigger if exists plano_na_app_mudou on public.sessoes;
create trigger plano_na_app_mudou after insert or update or delete on public.sessoes
  for each row execute function public.plano_na_app_mudou();

drop trigger if exists plano_na_app_mudou on public.sessao_exercicios;
create trigger plano_na_app_mudou after insert or update or delete on public.sessao_exercicios
  for each row execute function public.plano_na_app_mudou();
