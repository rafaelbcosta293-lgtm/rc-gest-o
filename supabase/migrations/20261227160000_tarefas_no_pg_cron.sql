-- Tarefas agendadas que corriam no GitHub Actions passam para o pg_cron.
--
-- Porquê: o agendador do GitHub não cumpre horários. Medido em 7 dias
-- (20–27/12/2026): os alertas "de hora a hora" correram 28 vezes em vez
-- de 168, e as tarefas diárias chegaram 4 a 9 horas atrasadas. O snapshot
-- de KPIs (21:50 UTC) corria depois da meia-noite e gravava os números
-- com a data do dia seguinte.
--
-- As rotas continuam na app, sem mudar o que fazem; muda só quem as
-- chama. Usa o mesmo endereço e o mesmo segredo que os jobs
-- app-clientes-sync e sms-avulsos já usam (Vault). As rotas passam a
-- aceitar esse segredo além do CRON_SECRET.
--
-- O workflow presencas-agenda.yml também sai: o job pg_cron
-- "presencas-agenda" já faz o mesmo em SQL (marcar_presencas_agenda).
-- Os crons do vercel.json (lembretes e aniversários por SMS, registos
-- dos instrutores) ficam na Vercel, que os cumpre à hora.
--
-- Para desfazer: select cron.unschedule(n) from unnest(array['alertas',
-- 'estado-clientes','agenda-series','kpi-snapshot']) n; e repor os
-- workflows a partir do histórico do git.

create schema if not exists privado;
revoke all on schema privado from public, anon, authenticated;

-- Chama uma rota /api/cron/* da app de gestão. O pg_net é assíncrono: o
-- job termina logo e a resposta fica em net._http_response (~6 h).
create or replace function privado.chamar_app(p_caminho text, p_timeout_ms integer default 300000)
returns bigint
language sql
security definer
set search_path = ''
as $$
  select net.http_get(
    url := regexp_replace(
      (select decrypted_secret from vault.decrypted_secrets where name = 'app_clientes_url_sync'),
      '/api/.*$', '') || p_caminho,
    headers := jsonb_build_object('Authorization', 'Bearer ' ||
      (select decrypted_secret from vault.decrypted_secrets where name = 'app_clientes_cron_secret')),
    timeout_milliseconds := p_timeout_ms
  );
$$;
revoke execute on function privado.chamar_app(text, integer) from public, anon, authenticated;

-- Horas em UTC (o pg_cron usa UTC), iguais às que estavam nos workflows.
select cron.schedule('alertas',         '0 * * * *',   $$ select privado.chamar_app('/api/cron/alertas') $$);
select cron.schedule('estado-clientes', '20 6 * * *',  $$ select privado.chamar_app('/api/cron/estado-clientes') $$);
select cron.schedule('agenda-series',   '30 6 * * *',  $$ select privado.chamar_app('/api/cron/agenda-series') $$);
select cron.schedule('kpi-snapshot',    '50 21 * * *', $$ select privado.chamar_app('/api/cron/kpi-snapshot') $$);
