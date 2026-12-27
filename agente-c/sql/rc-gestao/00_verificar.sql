-- rc-gestao (ttlrwfdxslbuhaaxwhev) — SÓ LEITURA. Correr antes e depois de cada passo.
-- 1) Jobs agendados
select jobid, jobname, schedule, active from cron.job order by jobname;
-- 2) Últimas 24 h por job: corridas, falhas, duração (é só o tempo de pôr o pedido na fila do pg_net)
select j.jobname, d.status, count(*), max(d.start_time) ultimo
  from cron.job_run_details d join cron.job j using (jobid)
 where d.start_time > now() - interval '24 hours' group by 1, 2 order by 1, 2;
-- 3) Respostas HTTP das chamadas pg_net (o pg_net guarda ~6 h). Tudo o que não for 2xx é problema.
select status_code, timed_out, count(*), max(created) ultimo, left(max(error_msg), 120) erro
  from net._http_response group by 1, 2 order by 1;
-- 4) Tamanho da BD e do histórico do cron
select pg_size_pretty(pg_database_size(current_database())) bd,
       pg_size_pretty(pg_total_relation_size('cron.job_run_details')) historico_cron;
-- 5) Snapshots de KPI: a hora de criação deve ser no MESMO dia da coluna "data" (hora de Lisboa)
select data, estudio_id, criado_em at time zone 'Europe/Lisbon' criado_lisboa
  from public.kpi_snapshots_daily order by data desc, estudio_id limit 6;
