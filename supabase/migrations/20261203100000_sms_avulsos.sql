-- SMS avulsos: mensagens soltas que saem pelo telemóvel de um estúdio,
-- uma de cada vez e com confirmação de envio (ver lib/data/smsAvulsos.ts).
--
-- A fila só é escrita pela base de dados/servidor: não tem regras de
-- acesso para as contas da aplicação, por isso nenhum utilizador a lê
-- nem lhe acrescenta mensagens a partir do browser.
create table public.sms_avulsos (
  id uuid primary key default gen_random_uuid(),
  estudio_id integer not null references public.estudios (id),
  lote text,
  ordem integer not null default 0,
  destinatario text,
  telefone text not null,
  texto text not null,
  estado text not null default 'pendente'
    check (estado in ('pendente', 'a_enviar', 'aceite', 'enviado', 'falhou')),
  gateway_id text,
  tentativas smallint not null default 0,
  erro text,
  criado_em timestamptz not null default now(),
  aceite_em timestamptz,
  enviado_em timestamptz
);

create index sms_avulsos_fila_idx on public.sms_avulsos (estudio_id, ordem, criado_em)
  where estado in ('pendente', 'a_enviar', 'aceite');

alter table public.sms_avulsos enable row level security;
revoke all on table public.sms_avulsos from anon, authenticated;

-- De minuto a minuto, e só quando há alguma coisa na fila. O endereço e
-- o segredo são os da sincronização da app do cliente, já guardados no
-- cofre — muda só o caminho.
select cron.schedule('sms-avulsos', '* * * * *', $cron$
  select net.http_get(
    url := regexp_replace(
      (select decrypted_secret from vault.decrypted_secrets where name = 'app_clientes_url_sync'),
      '/api/.*$', '/api/cron/sms-avulsos'),
    headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'app_clientes_cron_secret')),
    timeout_milliseconds := 60000
  )
  where exists (select 1 from public.sms_avulsos where estado in ('pendente', 'aceite'));
$cron$);
