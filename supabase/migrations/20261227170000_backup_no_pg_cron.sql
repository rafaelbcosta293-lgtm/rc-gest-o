-- A cópia de segurança diária (/api/cron/backup → Vercel Blob) passa do
-- GitHub Actions para o pg_cron, como as outras tarefas (ver
-- 20261227160000_tarefas_no_pg_cron.sql): o GitHub corria-a com ~7 h de
-- atraso. Mesma hora de antes (03:10 UTC). A rota passa a gravar
-- comprimido (.json.gz); as cópias antigas não mudam.
-- Para desfazer: select cron.unschedule('backup'); e repor
-- .github/workflows/backup.yml a partir do histórico do git.
select cron.schedule('backup', '10 3 * * *', $$ select privado.chamar_app('/api/cron/backup') $$);
