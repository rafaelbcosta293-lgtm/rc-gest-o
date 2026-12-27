-- rc-gestao — desfazer o que os ficheiros 01–05 agendaram (não apaga dados).
select cron.unschedule(jobname) from cron.job
 where jobname in ('limpar-historico-cron','kpi-snapshot','estado-clientes','lembretes-sms',
   'lembretes-sms-meio-dia','lembretes-sms-tarde','lembretes-sms-noite','aniversarios-sms',
   'registos-instrutores','alertas','agenda-series');
-- Fase 2 → voltar a chamar a app na sincronização:
--   select vault.update_secret((select id from vault.secrets where name='app_clientes_url_sync'),
--                              '<endereço-da-app>/api/cron/app-clientes');
--   e voltar a criar o job sms-avulsos de supabase/migrations/20261203100000_sms_avulsos.sql.
-- Funções criadas (podem ficar; não correm sozinhas): public.gravar_kpi_snapshot,
-- public.aplicar_estado_automatico_clientes, public.transicao_estado_automatico,
-- privado.chamar_app, privado.chamar_tarefa.
