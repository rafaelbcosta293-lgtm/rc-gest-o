-- Arquivo mensal do histórico do pg_cron (cron.job_run_details).
--
-- O histórico ocupava 88 MB dos 149 MB da BD e crescia ~80 MB/mês (dois
-- jobs a cada minuto); o plano Free tem 500 MB por organização. Em vez de
-- apagar, a Edge Function arquivar-historico-cron grava cada mês em
-- ficheiros no bucket privado "arquivo-historico" (CSV comprimido),
-- relê-os e compara o SHA-256, e só então apaga essas linhas.
-- Ficam sempre 7 dias na BD. Código em supabase/functions/arquivar-historico-cron.
--
-- Aplicado a 27/12/2026 (primeira volta: outubro, novembro e 1–20/12,
-- 80 551 linhas arquivadas). Este ficheiro é idempotente.
-- Para desfazer: select cron.unschedule('arquivar-historico-cron');

insert into storage.buckets (id, name, public)
values ('arquivo-historico', 'arquivo-historico', false)
on conflict (id) do nothing;

-- O segredo é gerado dentro da BD e nunca sai dela; a função lê-o do Vault.
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'arquivo_historico_segredo',
  'Chave para chamar a Edge Function arquivar-historico-cron')
where not exists (select 1 from vault.secrets where name = 'arquivo_historico_segredo');

-- Dia 1 de cada mês, 6 chamadas (03:00–03:50 UTC); cada uma trata um mês.
select cron.schedule('arquivar-historico-cron', '*/10 3 1 * *', $$
  select net.http_post(
    url := 'https://ttlrwfdxslbuhaaxwhev.supabase.co/functions/v1/arquivar-historico-cron',
    headers := jsonb_build_object('Content-Type','application/json',
       'x-arquivo-segredo', (select decrypted_secret from vault.decrypted_secrets where name='arquivo_historico_segredo')),
    body := '{}'::jsonb, timeout_milliseconds := 140000)
$$);
