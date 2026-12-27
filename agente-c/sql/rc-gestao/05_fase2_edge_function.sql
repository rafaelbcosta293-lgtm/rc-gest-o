-- rc-gestao — FASE 2 (opcional, recomendada): as tarefas que correm MAIS vezes
-- (sincronização minuto a minuto, fila de SMS) e as de SMS deixam de gastar o
-- alojamento da app e passam para a Edge Function "tarefas-rc" deste projeto
-- (código: edge/tarefas-rc/index.ts, gerado do próprio código da app).
-- Consumo previsto: 1 440 (sync) + ~50 (campainha) + fila SMS + 5 SMS/dia ≈ 45–50 mil
-- invocações/mês, de 500 000 incluídas no Free (10 %).
--
-- PRÉ-REQUISITOS: função publicada; segredos definidos (ver edge/segredos-edge.txt) com
-- TAREFAS_SECRET = o valor atual do segredo do Vault 'app_clientes_cron_secret'
-- (assim os jobs existentes não mudam de segredo, só de endereço).

-- 1) Sincronização gestão ↔ cliente: só muda o endereço.
select vault.update_secret(
  (select id from vault.secrets where name = 'app_clientes_url_sync'),
  'https://ttlrwfdxslbuhaaxwhev.supabase.co/functions/v1/tarefas-rc?tarefa=app-clientes');

-- 2) Fila de SMS avulsos: o job antigo derivava o endereço com regexp; passa a fixo.
select cron.schedule('sms-avulsos', '* * * * *', $cron$
  select net.http_post(
    url := 'https://ttlrwfdxslbuhaaxwhev.supabase.co/functions/v1/tarefas-rc?tarefa=sms-avulsos',
    headers := jsonb_build_object('Authorization', 'Bearer ' ||
      (select decrypted_secret from vault.decrypted_secrets where name = 'app_clientes_cron_secret')),
    timeout_milliseconds := 60000)
  where exists (select 1 from public.sms_avulsos where estado in ('pendente', 'aceite'));
$cron$);

-- 3) SMS diários: deixam de chamar a app.
create or replace function privado.chamar_tarefa(p_tarefa text, p_timeout_ms integer default 150000)
returns bigint language sql security definer set search_path = '' as $$
  select net.http_post(
    url := 'https://ttlrwfdxslbuhaaxwhev.supabase.co/functions/v1/tarefas-rc?tarefa=' || p_tarefa,
    headers := jsonb_build_object('Authorization', 'Bearer ' ||
      (select decrypted_secret from vault.decrypted_secrets where name = 'app_clientes_cron_secret')),
    timeout_milliseconds := p_timeout_ms);
$$;
revoke execute on function privado.chamar_tarefa(text, integer) from public, anon, authenticated;

select cron.schedule('lembretes-sms',          '0 10 * * *', $$ select privado.chamar_tarefa('lembretes-sms&primeira=1') $$);
select cron.schedule('lembretes-sms-meio-dia', '0 11 * * *', $$ select privado.chamar_tarefa('lembretes-sms') $$);
select cron.schedule('lembretes-sms-tarde',    '0 15 * * *', $$ select privado.chamar_tarefa('lembretes-sms') $$);
select cron.schedule('lembretes-sms-noite',    '0 19 * * *', $$ select privado.chamar_tarefa('lembretes-sms') $$);
select cron.schedule('aniversarios-sms',       '10 9 * * *', $$ select privado.chamar_tarefa('aniversarios-sms') $$);
-- (cron.schedule com o mesmo nome substitui o job da Fase 1.)

-- 4) Campainha da BD rc-clientes → ver ../rc-clientes/01_campainha_para_edge.sql
