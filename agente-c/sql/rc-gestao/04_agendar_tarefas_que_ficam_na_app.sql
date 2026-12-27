-- rc-gestao — FASE 1 ("caminho mais curto"): o pg_cron desta BD passa a ser o ÚNICO
-- relógio. As rotas /api/cron/* continuam na app (onde quer que ela fique alojada);
-- muda só QUEM as chama. Substitui: vercel.json "crons" (6) e os workflows agendados
-- alertas.yml e agenda-series.yml (o GitHub Actions falha a hora: alertas de hora a hora
-- correram 28 vezes em 7 dias em vez de 168; diários com 6–9 h de atraso).
--
-- PRÉ-REQUISITOS (no painel Supabase → Project Settings → Vault, ou SQL abaixo):
--   rc_app_base_url  = endereço público da app de gestão, sem barra final (ex.: https://gestao.dominio.pt)
--   rc_cron_secret   = o MESMO valor da variável CRON_SECRET da app (as rotas só aceitam esse)
--   select vault.create_secret('<url>', 'rc_app_base_url');
--   select vault.create_secret('<segredo>', 'rc_cron_secret');
--
-- ORDEM DE ATIVAÇÃO (evita SMS em duplicado): 1) publicar a app SEM a secção "crons"
-- do vercel.json (ou já no alojamento novo); 2) correr este ficheiro no mesmo dia,
-- antes das 09:10 UTC; 3) apagar os workflows alertas.yml e agenda-series.yml.

create schema if not exists privado;
revoke all on schema privado from public, anon, authenticated;

-- Chama uma rota da app com o segredo dos crons. O pg_net é assíncrono: o job do
-- pg_cron termina logo; a resposta fica em net._http_response (~6 h) — ver 00_verificar.sql.
create or replace function privado.chamar_app(p_caminho text, p_timeout_ms integer default 300000)
returns bigint
language sql
security definer
set search_path = ''
as $$
  select net.http_get(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'rc_app_base_url') || p_caminho,
    headers := jsonb_build_object('Authorization',
      'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'rc_cron_secret')),
    timeout_milliseconds := p_timeout_ms
  );
$$;
revoke execute on function privado.chamar_app(text, integer) from public, anon, authenticated;

-- Horas em UTC (o pg_cron do Supabase usa UTC), iguais às de hoje.
-- SMS (SMS Gate no telemóvel de cada estúdio). Cada passagem só envia o que falta.
select cron.schedule('lembretes-sms',          '0 10 * * *',     $$ select privado.chamar_app('/api/cron/lembretes-sms') $$);
select cron.schedule('lembretes-sms-meio-dia', '0 11 * * *',     $$ select privado.chamar_app('/api/cron/lembretes-sms-meio-dia') $$);
select cron.schedule('lembretes-sms-tarde',    '0 15 * * *',     $$ select privado.chamar_app('/api/cron/lembretes-sms-tarde') $$);
select cron.schedule('lembretes-sms-noite',    '0 19 * * *',     $$ select privado.chamar_app('/api/cron/lembretes-sms-noite') $$);
select cron.schedule('aniversarios-sms',       '10 9 * * *',     $$ select privado.chamar_app('/api/cron/aniversarios-sms') $$);
-- Arquivo mensal em PDF (dias 1, 6 e 12). ATENÇÃO: hoje grava no Vercel Blob — ver relatório.
select cron.schedule('registos-instrutores',   '20 5 1,6,12 * *', $$ select privado.chamar_app('/api/cron/registos-instrutores', 60000) $$);
-- Motor de alertas + despesas recorrentes (de hora a hora, como foi desenhado).
select cron.schedule('alertas',                '0 * * * *',      $$ select privado.chamar_app('/api/cron/alertas', 60000) $$);
-- Séries indefinidas da Agenda + aulas de grupo das próximas semanas.
select cron.schedule('agenda-series',          '30 6 * * *',     $$ select privado.chamar_app('/api/cron/agenda-series', 120000) $$);

-- Os dois jobs que já existem (app-clientes-sync e sms-avulsos) ficam como estão; quando
-- o endereço da app mudar, basta atualizar o segredo do Vault 'app_clientes_url_sync':
--   select vault.update_secret((select id from vault.secrets where name = 'app_clientes_url_sync'),
--                              '<novo-endereço>/api/cron/app-clientes');
-- (o job sms-avulsos deriva o seu endereço deste mesmo segredo.)
