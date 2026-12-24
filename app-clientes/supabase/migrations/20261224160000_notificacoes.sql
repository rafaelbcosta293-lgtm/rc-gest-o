-- Notificações no telemóvel (decisão do Rafael, 24 dez 2026).
--
-- Quem aceita as notificações fica em notificacoes_subscricoes (uma linha
-- por telemóvel/browser). O que há para avisar entra em privado.notificacoes
-- (a fila), por gatilhos nas tabelas que a app já tem:
--   * avisos (horário alterado, ganhou lugar na lista de espera);
--   * pedidos respondidos pela equipa depois de o cliente sair da app;
--   * planos de treino novos.
-- Cada vez que entra algo na fila, a base chama a função "notificar"
-- (Edge Function deste projeto), que envia e marca como enviado. Chamá-la
-- sem nada na fila não faz nada, por isso não precisa de segredo.
--
-- A sincronização apaga e volta a inserir avisos e planos de minuto a
-- minuto: privado.notificacoes_feitas guarda o que já foi avisado, para o
-- mesmo aviso nunca sair duas vezes.

create table public.notificacoes_subscricoes (
  id uuid primary key default gen_random_uuid(),
  conta_id uuid not null references public.contas (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  criado_em timestamptz not null default now()
);
create index on public.notificacoes_subscricoes (conta_id);
alter table public.notificacoes_subscricoes enable row level security;
-- Sem políticas: a app grava e apaga pelas funções abaixo (com auth.uid()).

create table privado.notificacoes (
  id bigint generated always as identity primary key,
  conta_id uuid not null,
  titulo text not null,
  corpo text not null,
  url text not null default '/',
  criado_em timestamptz not null default now(),
  enviada_em timestamptz,
  resultado text
);
create index on privado.notificacoes (enviada_em) where enviada_em is null;

create table privado.notificacoes_feitas (
  origem text not null,
  origem_id uuid not null,
  primary key (origem, origem_id)
);

-- Chaves VAPID: geradas e guardadas pela própria função "notificar" na
-- primeira vez que corre (ninguém as vê). A pública vai para public.info
-- (chave 'vapid_publica'), onde a app a lê para pedir a subscrição.
create table privado.vapid (
  id boolean primary key default true check (id),
  publica text not null,
  privada text not null
);

-- O que já existe não se avisa: só o que chegar daqui em diante.
insert into privado.notificacoes_feitas (origem, origem_id)
select 'aviso', id from public.avisos
union all
select 'plano', id from public.planos
on conflict do nothing;

-- ---------------------------------------------------------------- app

create or replace function public.guardar_subscricao(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  if auth.uid() is null or public.estudio_da_minha_conta() is null then
    raise exception 'sem conta';
  end if;
  if p_endpoint !~ '^https://' or length(p_endpoint) > 1000 or length(p_p256dh) > 200 or length(p_auth) > 100 then
    raise exception 'subscrição inválida';
  end if;
  insert into public.notificacoes_subscricoes (conta_id, endpoint, p256dh, auth)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set conta_id = excluded.conta_id, p256dh = excluded.p256dh, auth = excluded.auth, criado_em = now();
end $$;

create or replace function public.apagar_subscricao(p_endpoint text)
returns void
language sql
security definer
set search_path to ''
as $$
  delete from public.notificacoes_subscricoes where endpoint = p_endpoint and conta_id = auth.uid();
$$;

revoke all on function public.guardar_subscricao(text, text, text) from public, anon;
revoke all on function public.apagar_subscricao(text) from public, anon;
grant execute on function public.guardar_subscricao(text, text, text) to authenticated;
grant execute on function public.apagar_subscricao(text) to authenticated;

-- ------------------------------------------------------------- fila

create or replace function privado.dia_curto(d date)
returns text
language sql
immutable
set search_path to ''
as $$
  select (array['domingo','segunda','terça','quarta','quinta','sexta','sábado'])[extract(dow from d)::int + 1]
         || ', ' || to_char(d, 'DD/MM');
$$;

-- Põe na fila, uma vez por origem, e só para quem tem notificações ligadas.
create or replace function privado.notificar_uma_vez(
  p_origem text, p_origem_id uuid, p_conta uuid, p_titulo text, p_corpo text, p_url text
)
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  insert into privado.notificacoes_feitas (origem, origem_id) values (p_origem, p_origem_id)
  on conflict do nothing;
  if not found then return; end if;
  if not exists (select 1 from public.notificacoes_subscricoes s where s.conta_id = p_conta) then return; end if;
  insert into privado.notificacoes (conta_id, titulo, corpo, url) values (p_conta, p_titulo, p_corpo, p_url);
end $$;

create or replace function privado.notificar_aviso()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_quando text := privado.dia_curto(new.data) || coalesce(' às ' || left(new.hora, 5), '');
begin
  if new.tipo = 'lugar_lista_espera' then
    perform privado.notificar_uma_vez('aviso', new.id, new.conta_id,
      'Ganhou lugar na aula',
      coalesce(new.titulo || ', ', '') || v_quando || '. O seu lugar está guardado.',
      '/');
  else
    perform privado.notificar_uma_vez('aviso', new.id, new.conta_id,
      case when new.alvo_tipo = 'aula' then 'Mudou o horário da aula' else 'Mudou o horário do seu treino' end,
      coalesce(new.titulo || ': ', '') || 'agora é ' || v_quando || '. Abra a app para confirmar.',
      '/');
  end if;
  return null;
exception when others then
  return null;
end $$;

create or replace function privado.notificar_plano()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  perform privado.notificar_uma_vez('plano', new.id, new.conta_id,
    'Tem um plano de treino novo',
    coalesce(nullif(trim(new.titulo), ''), 'Plano de treino') || coalesce(' · ' || privado.dia_curto(new.data), ''),
    '/plano');
  return null;
exception when others then
  return null;
end $$;

-- Pedido respondido pela equipa. Os que a app resolve logo (reservar com
-- lugar, cancelar, check-in) já mostram a resposta no ecrã: só se avisa
-- quando a resposta chega mais de 2 minutos depois do pedido.
create or replace function privado.notificar_pedido()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_assunto text := case new.tipo
    when 'desmarcar_treino' then 'desmarcar o treino'
    when 'inscrever_aula' then 'reservar a aula'
    when 'cancelar_aula' then 'cancelar a aula'
    when 'lista_espera' then 'entrar na lista de espera'
    when 'interesse_servico' then 'conhecer outro serviço'
    when 'voucher' then 'o voucher'
    when 'marcar_nutricao' then 'marcar a consulta de nutrição'
    when 'desmarcar_nutricao' then 'desmarcar a consulta de nutrição'
    else null end;
begin
  if v_assunto is null or old.estado <> 'em_analise' or new.estado not in ('aceite', 'recusado') then return null; end if;
  if coalesce(new.tratado_em, now()) - new.criado_em < interval '2 minutes' then return null; end if;
  perform privado.notificar_uma_vez('pedido', new.id, new.conta_id,
    case when new.estado = 'aceite' then 'Pedido aceite' else 'Pedido recusado' end,
    'O seu pedido para ' || v_assunto || ' foi ' || case when new.estado = 'aceite' then 'aceite' else 'recusado' end || '.'
      || coalesce(' ' || nullif(trim(new.resposta), ''), ''),
    '/');
  return null;
exception when others then
  return null;
end $$;

create trigger notificar_aviso after insert on public.avisos
  for each row execute function privado.notificar_aviso();
create trigger notificar_plano after insert on public.planos
  for each row execute function privado.notificar_plano();
create trigger notificar_pedido after update of estado on public.pedidos
  for each row execute function privado.notificar_pedido();

-- Fila com coisas novas → chama a função de envio (uma vez por comando).
create or replace function privado.chamar_notificar()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  perform net.http_post(
    url := 'https://wmroyttflesppzgcbizd.supabase.co/functions/v1/notificar',
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json'),
    timeout_milliseconds := 30000
  );
  return null;
exception when others then
  return null;
end $$;

create trigger chamar_notificar after insert on privado.notificacoes
  for each statement execute function privado.chamar_notificar();

revoke all on function privado.dia_curto(date) from public, anon, authenticated;
revoke all on function privado.notificar_uma_vez(text, uuid, uuid, text, text, text) from public, anon, authenticated;
revoke all on function privado.notificar_aviso() from public, anon, authenticated;
revoke all on function privado.notificar_plano() from public, anon, authenticated;
revoke all on function privado.notificar_pedido() from public, anon, authenticated;
revoke all on function privado.chamar_notificar() from public, anon, authenticated;
