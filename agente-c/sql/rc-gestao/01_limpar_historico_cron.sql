-- rc-gestao — PROBLEMA MEDIDO a 27/12/2026: cron.job_run_details tem 101 212 linhas
-- e 88 MB (59 % dos 149 MB da BD). Cresce ~3 000 linhas/dia (2 jobs minuto a minuto)
-- ≈ 80 MB/mês. Sem limpeza, a BD passa os 500 MB do plano Free em ~4-5 meses.
-- Recomendação oficial (supabase.com/docs/guides/cron/quickstart, "Clean up job run history").

-- (a) Limpeza diária: guarda 7 dias de histórico (03:40 UTC).
select cron.schedule(
  'limpar-historico-cron',
  '40 3 * * *',
  $$ delete from cron.job_run_details where end_time < now() - interval '7 days' $$
);

-- (b) Uma vez, já: apagar o histórico antigo (em lotes, para não gerar WAL de uma vez
--     — o disco do Free é de 2 GB e o WAL conta). Repetir até devolver 0 linhas.
delete from cron.job_run_details
 where runid in (select runid from cron.job_run_details
                  where end_time < now() - interval '7 days' limit 20000);

-- (c) O espaço só volta a contar como livre depois de compactar a tabela.
--     A tabela pertence a supabase_admin: se o "vacuum full" der erro de permissões,
--     basta o autovacuum (o espaço é reaproveitado pelas linhas novas e a tabela
--     deixa de crescer; o número "Database size" fica em ~88 MB até ao próximo
--     upgrade do projeto, que compacta). A confirmar no SQL Editor.
-- vacuum full cron.job_run_details;

-- Opcional: os jobs minuto a minuto que não fazem nada (fila vazia) também ficam
-- registados. Para não registar NADA do pg_cron (perde-se o histórico para
-- diagnóstico — não recomendado):  alter system set cron.log_run = off;  (exige suporte)
