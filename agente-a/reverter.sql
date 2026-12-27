-- REVERTER a sincronização pela Edge Function (volta tudo ao Vercel, em
-- 1 minuto, sem perder dados). Correr no SQL Editor de cada base.

-- ── Base rc-gestao ────────────────────────────────────────────────────
-- 1) Parar de acordar a Edge Function (as marcas ficam; não fazem mal).
update public.app_clientes_sync set acordar = false where id = 1;
-- 2) Voltar a pôr a volta do minuto no Vercel (se já tinha sido desligada).
select cron.unschedule(jobid) from cron.job where jobname = 'app-clientes-sync';
select cron.schedule('app-clientes-sync', '* * * * *', $cron$
  select net.http_get(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'app_clientes_url_sync'),
    headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'app_clientes_cron_secret')),
    timeout_milliseconds := 60000
  )
  where exists (select 1 from public.app_clientes_contas where ativa)
     or exists (select 1 from public.app_clientes_contas_a_remover);
$cron$);
-- (A volta de segurança app-clientes-volta para sozinha com acordar = false.)

-- ── Base rc-clientes ──────────────────────────────────────────────────
-- 3) A campainha volta a tocar no Vercel (o segredo é o mesmo).
--    Trocar <VERCEL> pelo endereço da gestão.
-- select vault.update_secret(
--   (select id from vault.secrets where name = 'gestao_aviso_url'),
--   'https://<VERCEL>/api/app-clientes/aviso');
