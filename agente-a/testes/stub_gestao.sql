-- Esquema mínimo da gestão para testar os gatilhos novos (só as colunas usadas).
create role anon; create role authenticated; create role service_role;
create schema vault; create schema net; create schema cron;
create table vault.decrypted_secrets (name text primary key, decrypted_secret text);
create table net.pedidos (id bigserial primary key, url text, headers jsonb, body jsonb, xid text default txid_current()::text, criado timestamptz default clock_timestamp());
create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 2000)
returns bigint language sql as $$ insert into net.pedidos (url, headers, body) values (url, headers, body) returning id $$;
create table cron.job (jobid serial primary key, jobname text, schedule text, command text);
create function cron.schedule(n text, s text, c text) returns bigint language sql as $$ insert into cron.job (jobname, schedule, command) values (n, s, c) returning jobid $$;
create function cron.unschedule(id int) returns boolean language sql as $$ delete from cron.job where jobid = id returning true $$;

create table public.estudios (id smallint primary key, slug text, nome text);
create table public.clientes (id uuid primary key, estudio_id smallint, nome text, nome_preferido text);
create table public.perfis (id uuid primary key, nome text);
create table public.servicos (id smallint primary key, chave text, nome text, ativo boolean default true, reserva_abre_horas smallint);
create type public.tipo_evento as enum ('Treino','Avaliação','Reunião','Outro','Sessão experimental');
create table public.agenda_eventos (id uuid primary key default gen_random_uuid(), estudio_id smallint, cliente_id uuid, pt_id uuid, tipo public.tipo_evento, data date, hora_inicio time, duracao_min smallint, estado text, servico_id smallint, lembrete_enviado boolean default false);
create table public.presencas (id uuid primary key default gen_random_uuid(), cliente_id uuid, data date, estado text, nota text);
create table public.avaliacoes (id uuid primary key default gen_random_uuid(), cliente_id uuid, data date, peso_kg numeric);
create table public.aulas (id uuid primary key default gen_random_uuid(), estudio_id smallint, servico_id smallint, data date, hora_inicio time, duracao_min smallint, instrutor_id uuid, lotacao smallint, estado text, nota text);
create table public.aulas_inscricoes (id uuid primary key default gen_random_uuid(), aula_id uuid, cliente_id uuid, estado text, lembrete_enviado boolean default false);
create table public.aulas_lista_espera (id uuid primary key default gen_random_uuid(), aula_id uuid, cliente_id uuid, estado text default 'em_espera', criado_em timestamptz default now());
create table public.app_clientes_avisos (id uuid primary key default gen_random_uuid(), cliente_id uuid, titulo text);
create table public.nutricao_consultas (id uuid primary key default gen_random_uuid(), cliente_id uuid, estudio_id smallint, data date, hora_inicio time, duracao_min smallint, modo text, primeira boolean, estado text, confirmacao text, ajustada_em timestamptz, nota text);
create table public.nutricao_disponibilidade (id uuid primary key default gen_random_uuid(), estudio_id smallint, data date);
create table public.clientes_servicos (cliente_id uuid, servico_id smallint, estado text, primary key (cliente_id, servico_id));
create table public.aulas_virtuais (id uuid primary key default gen_random_uuid(), titulo text, publicada boolean);
create table public.planos (id uuid primary key default gen_random_uuid(), valor numeric, ativo boolean, servico_id smallint, taxa text, nome text);
create table public.sessoes (id uuid primary key default gen_random_uuid(), cliente_id uuid, na_app boolean default false, foco text);
create table public.sessao_exercicios (id uuid primary key default gen_random_uuid(), sessao_id uuid, exercicio_nome text);
create table public.app_clientes_contas (cliente_id uuid primary key, conta_id uuid not null unique, ativa boolean not null default true, sincronizado_em timestamptz, hash_dados text);
create table public.app_clientes_contas_a_remover (conta_id uuid primary key);
create table public.app_clientes_pedidos (id uuid primary key, cliente_id uuid, estado text, respondido_app boolean default false);
create table public.app_clientes_sync (id smallint primary key default 1, em_curso_ate timestamptz);
insert into public.app_clientes_sync (id) values (1);
-- Gatilhos que já existiam (versões originais, para a migração as substituir).
create function public.plano_na_app_mudou() returns trigger language plpgsql as $$ begin return null; end $$;
create trigger plano_na_app_mudou after insert or update or delete on public.sessoes for each row execute function public.plano_na_app_mudou();
create trigger plano_na_app_mudou after insert or update or delete on public.sessao_exercicios for each row execute function public.plano_na_app_mudou();
