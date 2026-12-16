-- App do cliente: avisos, lista de espera e o que o cliente regista no plano.
--
-- 1) Avisos ao cliente. Quando muda o dia ou a hora de uma aula (ou de um
--    treino da Agenda) com clientes marcados, cada um recebe um aviso na
--    app ("Horário alterado") e escolhe: mantém ou cancela. Continua
--    inscrito até escolher. Se não responder, a gestão envia um SMS (só
--    depois de o texto estar aprovado e ligado em config). O lembrete da
--    véspera volta a sair, já com a hora nova.
--    O mesmo aviso serve para "ganhou lugar" na lista de espera.
-- 2) Lista de espera nas aulas cheias: quando sai alguém, entra o primeiro
--    da lista (até 2 horas antes da aula, o prazo de cancelamento).
-- 3) Notas que o cliente escreve no plano durante o treino (cargas, como
--    correu) e a nota final do treino: chegam da app e a equipa vê-as.

-- ---------------------------------------------------------------------
-- 1) Avisos
create table if not exists public.app_clientes_avisos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  estudio_id smallint not null,
  tipo text not null check (tipo in ('horario_alterado', 'lugar_lista_espera')),
  alvo_tipo text not null check (alvo_tipo in ('aula', 'treino')),
  alvo_id uuid not null,
  titulo text not null,
  data_antes date,
  hora_antes time,
  data date not null,
  hora time not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  -- confirmou = mantém; cancelou = saiu da aula; nao_posso = pediu para
  -- desmarcar o treino (a equipa trata na Agenda).
  resposta text check (resposta in ('confirmou', 'cancelou', 'nao_posso')),
  respondido_em timestamptz,
  -- SMS de recurso, quando o cliente não respondeu a tempo.
  sms_em timestamptz,
  sms_estado text
);
create unique index if not exists app_clientes_avisos_aberto_idx
  on public.app_clientes_avisos (cliente_id, tipo, alvo_id) where respondido_em is null;
create index if not exists app_clientes_avisos_estudio_idx on public.app_clientes_avisos (estudio_id, criado_em desc);

alter table public.app_clientes_avisos enable row level security;
revoke all on public.app_clientes_avisos from anon, authenticated;
grant select on public.app_clientes_avisos to authenticated;
drop policy if exists equipa_ve_avisos_app on public.app_clientes_avisos;
create policy equipa_ve_avisos_app on public.app_clientes_avisos for select to authenticated using (tenho_estudio(estudio_id));

-- Marca as contas na app destes clientes para serem copiadas já (até um minuto).
create or replace function public.copiar_ja_para_app(p_clientes uuid[])
returns void language sql security definer set search_path = public as $$
  update public.app_clientes_contas set sincronizado_em = null
   where cliente_id = any (p_clientes) and ativa and sincronizado_em is not null;
$$;
revoke all on function public.copiar_ja_para_app(uuid[]) from public, anon, authenticated;

-- Aula com dia ou hora mudados: aviso a cada inscrito.
create or replace function public.aula_mudou_de_horario()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_servico text;
  v_clientes uuid[];
begin
  if (new.data, new.hora_inicio) is not distinct from (old.data, old.hora_inicio) then return null; end if;
  if new.estado <> 'Aberta' or ((new.data + new.hora_inicio) at time zone 'Europe/Lisbon') <= now() then return null; end if;

  select array_agg(i.cliente_id) into v_clientes
    from public.aulas_inscricoes i where i.aula_id = new.id and i.estado = 'Inscrito' and i.cliente_id is not null;
  -- O lembrete da véspera volta a sair, com a hora nova (também para quem vem experimentar).
  update public.aulas_inscricoes set lembrete_enviado = false, lembrete_enviado_em = null
   where aula_id = new.id and estado = 'Inscrito' and lembrete_enviado;
  if v_clientes is null then return null; end if;

  select nome into v_servico from public.servicos where id = new.servico_id;
  insert into public.app_clientes_avisos (cliente_id, estudio_id, tipo, alvo_tipo, alvo_id, titulo, data_antes, hora_antes, data, hora)
  select c, new.estudio_id, 'horario_alterado', 'aula', new.id, coalesce(v_servico, 'Aula'), old.data, old.hora_inicio, new.data, new.hora_inicio
    from unnest(v_clientes) c
  on conflict (cliente_id, tipo, alvo_id) where respondido_em is null
  do update set data = excluded.data, hora = excluded.hora, atualizado_em = now(), sms_em = null, sms_estado = null;
  -- Voltou ao dia e à hora de antes: o aviso deixa de fazer sentido.
  delete from public.app_clientes_avisos
   where alvo_id = new.id and tipo = 'horario_alterado' and respondido_em is null and data = data_antes and hora = hora_antes;
  perform public.copiar_ja_para_app(v_clientes);
  return null;
end $$;
revoke all on function public.aula_mudou_de_horario() from public, anon, authenticated;
drop trigger if exists aula_mudou_de_horario on public.aulas;
create trigger aula_mudou_de_horario after update of data, hora_inicio on public.aulas
  for each row execute function public.aula_mudou_de_horario();

-- Treino (ou avaliação) da Agenda com dia ou hora mudados. Não conta um
-- acerto feito logo a seguir a marcar (nos primeiros 15 minutos).
create or replace function public.treino_mudou_de_horario()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_titulo text;
begin
  if (new.data, new.hora_inicio) is not distinct from (old.data, old.hora_inicio) then return null; end if;
  if new.cliente_id is null or new.tipo not in ('Treino', 'Avaliação') or new.estado <> 'Agendado' then return null; end if;
  if ((new.data + new.hora_inicio) at time zone 'Europe/Lisbon') <= now() or old.criado_em > now() - interval '15 minutes' then return null; end if;

  if new.tipo = 'Avaliação' then v_titulo := 'Avaliação física';
  else select nome into v_titulo from public.servicos where id = new.servico_id;
  end if;
  insert into public.app_clientes_avisos (cliente_id, estudio_id, tipo, alvo_tipo, alvo_id, titulo, data_antes, hora_antes, data, hora)
  values (new.cliente_id, new.estudio_id, 'horario_alterado', 'treino', new.id, coalesce(v_titulo, 'Treino'), old.data, old.hora_inicio, new.data, new.hora_inicio)
  on conflict (cliente_id, tipo, alvo_id) where respondido_em is null
  do update set data = excluded.data, hora = excluded.hora, atualizado_em = now(), sms_em = null, sms_estado = null;
  delete from public.app_clientes_avisos
   where alvo_id = new.id and tipo = 'horario_alterado' and respondido_em is null and data = data_antes and hora = hora_antes;
  perform public.copiar_ja_para_app(array[new.cliente_id]);
  return null;
end $$;
revoke all on function public.treino_mudou_de_horario() from public, anon, authenticated;
drop trigger if exists treino_mudou_de_horario on public.agenda_eventos;
create trigger treino_mudou_de_horario after update of data, hora_inicio on public.agenda_eventos
  for each row execute function public.treino_mudou_de_horario();

-- ---------------------------------------------------------------------
-- 2) Lista de espera
create table if not exists public.aulas_lista_espera (
  id uuid primary key default gen_random_uuid(),
  aula_id uuid not null references public.aulas(id) on delete cascade,
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  estado text not null default 'em_espera' check (estado in ('em_espera', 'entrou', 'saiu')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create unique index if not exists aulas_lista_espera_ativa_idx on public.aulas_lista_espera (aula_id, cliente_id) where estado = 'em_espera';
create index if not exists aulas_lista_espera_cliente_idx on public.aulas_lista_espera (cliente_id) where estado = 'em_espera';

alter table public.aulas_lista_espera enable row level security;
revoke all on public.aulas_lista_espera from anon, authenticated;
grant select, update, delete on public.aulas_lista_espera to authenticated;
drop policy if exists equipa_lista_espera on public.aulas_lista_espera;
create policy equipa_lista_espera on public.aulas_lista_espera for all to authenticated
  using (exists (select 1 from public.aulas a where a.id = aulas_lista_espera.aula_id and tenho_estudio(a.estudio_id)));

-- Vagas livres numa aula: passa a primeira pessoa da lista (que tenha a
-- mensalidade em dia) para inscrita, até 2 horas antes do início.
create or replace function public.promover_lista_espera(p_aula uuid)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_aula public.aulas%rowtype;
  v_ocupadas int;
  v_servico text;
  e record;
  v_n int := 0;
begin
  select * into v_aula from public.aulas where id = p_aula for update;
  if not found or v_aula.estado <> 'Aberta' then return 0; end if;
  if now() > ((v_aula.data + v_aula.hora_inicio) at time zone 'Europe/Lisbon') - interval '2 hours' then return 0; end if;
  select nome into v_servico from public.servicos where id = v_aula.servico_id;

  for e in
    select l.id, l.cliente_id from public.aulas_lista_espera l
     where l.aula_id = p_aula and l.estado = 'em_espera' order by l.criado_em
  loop
    select count(*) into v_ocupadas from public.aulas_inscricoes where aula_id = p_aula and estado <> 'Cancelada';
    exit when v_ocupadas >= v_aula.lotacao;
    if exists (select 1 from public.aulas_inscricoes i where i.aula_id = p_aula and i.cliente_id = e.cliente_id and i.estado <> 'Cancelada') then
      update public.aulas_lista_espera set estado = 'entrou', atualizado_em = now() where id = e.id;
      continue;
    end if;
    if not public.mensalidade_em_dia(e.cliente_id, v_aula.servico_id, (now() at time zone 'Europe/Lisbon')::date) then continue; end if;

    insert into public.aulas_inscricoes (aula_id, cliente_id, estado, origem, criado_por)
    values (p_aula, e.cliente_id, 'Inscrito', 'cliente', null)
    on conflict (aula_id, cliente_id) do update set estado = 'Inscrito', origem = 'cliente', atualizado_em = now();
    update public.aulas_lista_espera set estado = 'entrou', atualizado_em = now() where id = e.id;
    insert into public.app_clientes_avisos (cliente_id, estudio_id, tipo, alvo_tipo, alvo_id, titulo, data, hora)
    values (e.cliente_id, v_aula.estudio_id, 'lugar_lista_espera', 'aula', p_aula, coalesce(v_servico, 'Aula'), v_aula.data, v_aula.hora_inicio)
    on conflict (cliente_id, tipo, alvo_id) where respondido_em is null do nothing;
    perform public.copiar_ja_para_app(array[e.cliente_id]);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;
revoke all on function public.promover_lista_espera(uuid) from public, anon, authenticated;

-- Saiu alguém (cancelou, foi retirado) ou a lotação subiu: tenta a lista.
create or replace function public.vaga_libertada()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'aulas' then
    if new.lotacao > old.lotacao then perform public.promover_lista_espera(new.id); end if;
  elsif tg_op = 'DELETE' then
    if old.estado <> 'Cancelada' then perform public.promover_lista_espera(old.aula_id); end if;
  elsif old.estado <> 'Cancelada' and new.estado = 'Cancelada' then
    perform public.promover_lista_espera(new.aula_id);
  end if;
  return null;
end $$;
revoke all on function public.vaga_libertada() from public, anon, authenticated;
drop trigger if exists vaga_libertada on public.aulas_inscricoes;
create trigger vaga_libertada after update of estado or delete on public.aulas_inscricoes
  for each row execute function public.vaga_libertada();
drop trigger if exists vaga_libertada on public.aulas;
create trigger vaga_libertada after update of lotacao on public.aulas
  for each row execute function public.vaga_libertada();

-- Pedidos da app: entrar e sair da lista de espera (a gestão chama com a
-- chave do servidor, depois de saber de que cliente é a conta).
create or replace function public.entrar_lista_espera_app(p_aula uuid, p_cliente uuid)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_aula public.aulas%rowtype;
  v_inicio timestamptz;
  v_abre smallint;
  v_servico text;
  v_pos int;
begin
  select * into v_aula from public.aulas where id = p_aula;
  if not found then raise exception 'Aula não encontrada.'; end if;
  if v_aula.estado <> 'Aberta' then raise exception 'Esta aula foi cancelada.'; end if;
  if not exists (select 1 from public.clientes c where c.id = p_cliente and c.estudio_id = v_aula.estudio_id) then
    raise exception 'Aula de outro estúdio.';
  end if;
  v_inicio := (v_aula.data + v_aula.hora_inicio) at time zone 'Europe/Lisbon';
  if now() > v_inicio - interval '2 hours' then raise exception 'Já não é possível entrar na lista de espera desta aula.'; end if;
  select reserva_abre_horas, nome into v_abre, v_servico from public.servicos where id = v_aula.servico_id;
  if v_abre is not null and now() < v_inicio - make_interval(hours => v_abre) then
    raise exception 'As reservas para esta aula só abrem % horas antes.', v_abre;
  end if;
  if not public.mensalidade_em_dia(p_cliente, v_aula.servico_id, (now() at time zone 'Europe/Lisbon')::date) then
    raise exception 'Para reservar, a mensalidade de % tem de estar em dia. Fale com a equipa do estúdio.', coalesce(v_servico, 'este serviço');
  end if;
  if exists (select 1 from public.aulas_inscricoes i where i.aula_id = p_aula and i.cliente_id = p_cliente and i.estado <> 'Cancelada') then
    raise exception 'Já tem lugar nesta aula.';
  end if;
  if (select count(*) from public.aulas_inscricoes i where i.aula_id = p_aula and i.estado <> 'Cancelada') < v_aula.lotacao then
    raise exception 'Já há vaga nesta aula: pode reservar o lugar.';
  end if;
  insert into public.aulas_lista_espera (aula_id, cliente_id) values (p_aula, p_cliente)
  on conflict (aula_id, cliente_id) where estado = 'em_espera' do nothing;
  select count(*) into v_pos from public.aulas_lista_espera l
   where l.aula_id = p_aula and l.estado = 'em_espera'
     and l.criado_em <= (select criado_em from public.aulas_lista_espera where aula_id = p_aula and cliente_id = p_cliente and estado = 'em_espera');
  return v_pos;
end $$;

create or replace function public.sair_lista_espera_app(p_aula uuid, p_cliente uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.aulas_lista_espera set estado = 'saiu', atualizado_em = now()
   where aula_id = p_aula and cliente_id = p_cliente and estado = 'em_espera';
end $$;

-- Responder a um aviso de horário alterado. "cancelou" numa aula tira o
-- cliente da aula mesmo dentro das 2 horas: a mudança foi do estúdio.
create or replace function public.responder_aviso_app(p_aviso uuid, p_cliente uuid, p_resposta text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v public.app_clientes_avisos%rowtype;
begin
  select * into v from public.app_clientes_avisos where id = p_aviso and cliente_id = p_cliente for update;
  if not found then raise exception 'Aviso não encontrado.'; end if;
  if v.respondido_em is not null then return v.resposta; end if;
  if p_resposta not in ('confirmou', 'cancelou', 'nao_posso') then raise exception 'Resposta inválida.'; end if;
  if p_resposta = 'cancelou' then
    if v.alvo_tipo <> 'aula' then raise exception 'Resposta inválida.'; end if;
    update public.aulas_inscricoes set estado = 'Cancelada', atualizado_em = now()
     where aula_id = v.alvo_id and cliente_id = p_cliente and estado = 'Inscrito';
  end if;
  update public.app_clientes_avisos set resposta = p_resposta, respondido_em = now(), atualizado_em = now() where id = p_aviso;
  perform public.copiar_ja_para_app(array[p_cliente]);
  return p_resposta;
end $$;

revoke all on function public.entrar_lista_espera_app(uuid, uuid) from public, anon, authenticated;
revoke all on function public.sair_lista_espera_app(uuid, uuid) from public, anon, authenticated;
revoke all on function public.responder_aviso_app(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.entrar_lista_espera_app(uuid, uuid) to service_role;
grant execute on function public.sair_lista_espera_app(uuid, uuid) to service_role;
grant execute on function public.responder_aviso_app(uuid, uuid, text) to service_role;

-- ---------------------------------------------------------------------
-- 3) Notas do cliente no plano
create table if not exists public.planos_registos_cliente (
  id uuid primary key,
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  estudio_id smallint not null,
  sessao_id uuid references public.sessoes(id) on delete set null,
  data date not null,
  -- [{i, exercicio, nota}], pela ordem do plano.
  notas jsonb not null default '[]'::jsonb,
  nota_final text,
  concluido_em timestamptz,
  atualizado_em timestamptz not null,
  recebido_em timestamptz not null default now(),
  visto_em timestamptz,
  visto_por uuid
);
create index if not exists planos_registos_cliente_sessao_idx on public.planos_registos_cliente (sessao_id, data desc);
create index if not exists planos_registos_cliente_por_ver_idx on public.planos_registos_cliente (estudio_id) where visto_em is null;

alter table public.planos_registos_cliente enable row level security;
revoke all on public.planos_registos_cliente from anon, authenticated;
grant select on public.planos_registos_cliente to authenticated;
grant update (visto_em, visto_por) on public.planos_registos_cliente to authenticated;
drop policy if exists equipa_ve_registos_cliente on public.planos_registos_cliente;
create policy equipa_ve_registos_cliente on public.planos_registos_cliente for select to authenticated using (tenho_estudio(estudio_id));
drop policy if exists equipa_marca_registos_vistos on public.planos_registos_cliente;
create policy equipa_marca_registos_vistos on public.planos_registos_cliente for update to authenticated
  using (tenho_estudio(estudio_id)) with check (tenho_estudio(estudio_id));

-- ---------------------------------------------------------------------
-- 4) Pedidos novos vindos da app: lista de espera, resposta a um aviso e
--    "quero saber mais" sobre um serviço.
alter table public.app_clientes_pedidos drop constraint if exists app_clientes_pedidos_tipo_check;
alter table public.app_clientes_pedidos add constraint app_clientes_pedidos_tipo_check check (tipo in (
  'inscrever_aula', 'cancelar_aula', 'desmarcar_treino',
  'lista_espera', 'sair_lista_espera', 'responder_aviso', 'interesse_servico'
));
