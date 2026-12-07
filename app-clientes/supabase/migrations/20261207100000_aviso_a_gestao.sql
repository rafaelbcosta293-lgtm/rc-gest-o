-- Aviso imediato à gestão quando entra um pedido (reservar, cancelar,
-- desmarcar): em vez de o pedido esperar pela volta de minuto a minuto,
-- esta base "toca à campainha" da gestão, que o vem buscar logo.
--
-- É só um toque: não leva o pedido nem dado nenhum, e a resposta é
-- ignorada. Quem lê, valida e responde continua a ser a gestão, com as
-- credenciais dela. O endereço e o segredo ficam no Vault (inseridos à
-- parte, não aqui) e só o dono da base os lê:
--   gestao_aviso_url      → https://<gestão>/api/app-clientes/aviso
--   gestao_aviso_segredo  → igual a APP_CLIENTES_AVISO_SECRET no Vercel
-- O segredo é só dessa rota: não abre mais nada na gestão. Sem os dois
-- valores no Vault não acontece nada (o pedido segue na volta do minuto).
create extension if not exists pg_net;

-- As funções de chamadas à internet (esquema "net") ficam só ao alcance
-- do servidor: esse esquema não está exposto na API da base, por isso os
-- clientes da app nunca as conseguem chamar. (As permissões dentro do
-- esquema são da Supabase e não se conseguem retirar daqui.)

create or replace function privado.avisar_gestao()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_url text;
  v_segredo text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'gestao_aviso_url';
  select decrypted_secret into v_segredo from vault.decrypted_secrets where name = 'gestao_aviso_segredo';
  if v_url is null or v_segredo is null then return null; end if;
  perform net.http_post(
    url := v_url,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_segredo, 'Content-Type', 'application/json'),
    timeout_milliseconds := 30000
  );
  return null;
exception when others then
  -- O aviso só serve para acelerar: se falhar, o pedido fica na mesma e
  -- é tratado na volta do minuto. Nunca pode impedir o pedido de entrar.
  return null;
end $$;
revoke all on function privado.avisar_gestao() from public, anon, authenticated;

drop trigger if exists avisar_gestao on public.pedidos;
create trigger avisar_gestao after insert on public.pedidos
  for each statement execute function privado.avisar_gestao();
