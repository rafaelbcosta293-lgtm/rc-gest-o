-- Quando os serviços de um cliente mudam (inscrever, passar a Inativo,
-- apagar), a conta dele na app do cliente fica marcada para ser copiada
-- na volta seguinte da sincronização (até um minuto), em vez de esperar
-- pela cópia periódica de 5 em 5 minutos. É o que decide que aulas o
-- cliente pode ver e reservar na app.
create or replace function public.servicos_do_cliente_mudaram()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_cliente uuid := coalesce(new.cliente_id, old.cliente_id);
begin
  update public.app_clientes_contas
     set sincronizado_em = null
   where cliente_id = v_cliente and ativa and sincronizado_em is not null;
  return null;
end $$;
revoke all on function public.servicos_do_cliente_mudaram() from public, anon, authenticated;

drop trigger if exists servicos_do_cliente_mudaram on public.clientes_servicos;
create trigger servicos_do_cliente_mudaram after insert or update or delete on public.clientes_servicos
  for each row execute function public.servicos_do_cliente_mudaram();
