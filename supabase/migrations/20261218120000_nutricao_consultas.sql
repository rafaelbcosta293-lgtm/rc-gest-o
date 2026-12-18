-- Consultas de nutrição (pedido do Rafael, 18 de dezembro de 2026).
-- A nutricionista diz em que dias e horas está disponível em cada
-- estúdio; os clientes marcam pela app (1 hora na primeira consulta,
-- 45 minutos nas seguintes), presencial ou online. A marcação fica logo
-- confirmada; a nutricionista revê-a depois e pode ajustar o horário.

create table public.nutricao_disponibilidade (
  id uuid primary key default gen_random_uuid(),
  estudio_id smallint not null references public.estudios(id),
  data date not null,
  hora_inicio time not null,
  hora_fim time not null,
  criado_por uuid references public.perfis(id) on delete set null,
  criado_em timestamptz not null default now(),
  constraint nutricao_disponibilidade_horas check (hora_fim > hora_inicio)
);
create index nutricao_disponibilidade_data_idx on public.nutricao_disponibilidade (data, estudio_id);

create table public.nutricao_consultas (
  id uuid primary key default gen_random_uuid(),
  -- Estúdio do horário (numa consulta online, o estúdio onde a
  -- nutricionista estava disponível).
  estudio_id smallint not null references public.estudios(id),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  -- O nome fica guardado: um cliente de Fátima pode marcar em Leiria, e a
  -- equipa de Leiria não vê as fichas de Fátima.
  cliente_nome text not null,
  data date not null,
  hora_inicio time not null,
  duracao_min smallint not null check (duracao_min between 15 and 180),
  primeira boolean not null default false,
  modo text not null default 'presencial' check (modo in ('presencial', 'online')),
  estado text not null default 'Marcada' check (estado in ('Marcada', 'Cancelada', 'Concluída')),
  origem text not null default 'gestao' check (origem in ('app', 'gestao')),
  -- Marcações da app ficam por rever até a nutricionista as ver.
  revista_em timestamptz,
  revista_por uuid references public.perfis(id) on delete set null,
  -- Confirmação na véspera, pela app: null = ainda não respondeu.
  confirmacao text check (confirmacao in ('vem', 'nao_vem')),
  confirmacao_em timestamptz,
  pedido_id uuid unique,
  nota text,
  motivo_cancelamento text,
  cancelada_em timestamptz,
  criado_por uuid references public.perfis(id) on delete set null,
  criado_em timestamptz not null default now()
);
create index nutricao_consultas_data_idx on public.nutricao_consultas (data, estudio_id);
create index nutricao_consultas_cliente_idx on public.nutricao_consultas (cliente_id, data);

alter table public.nutricao_disponibilidade enable row level security;
alter table public.nutricao_consultas enable row level security;
create policy gerir_nutricao_disponibilidade on public.nutricao_disponibilidade for all to authenticated
  using ((select public.e_admin()) or estudio_id = any ((select public.estudios_acessiveis())::smallint[]))
  with check ((select public.e_admin()) or estudio_id = any ((select public.estudios_acessiveis())::smallint[]));
create policy gerir_nutricao_consultas on public.nutricao_consultas for all to authenticated
  using ((select public.e_admin()) or estudio_id = any ((select public.estudios_acessiveis())::smallint[]))
  with check ((select public.e_admin()) or estudio_id = any ((select public.estudios_acessiveis())::smallint[]));

-- Marca uma consulta, garantindo que não se sobrepõe a outra do mesmo
-- dia (em nenhum estúdio: a nutricionista é uma só). Da app, o horário
-- tem de caber numa disponibilidade, ser a partir de amanhã e até ao fim
-- do mês seguinte, e o cliente não pode ter mais de 2 consultas marcadas.
-- Corre com as permissões de quem chama (a gestão no ecrã, ou a
-- sincronização da app com a chave de serviço).
create or replace function public.marcar_consulta_nutricao(
  p_cliente uuid,
  p_estudio smallint,
  p_data date,
  p_hora time,
  p_duracao smallint,
  p_primeira boolean,
  p_modo text,
  p_origem text,
  p_pedido uuid default null,
  p_nota text default null,
  p_criado_por uuid default null
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_fim time := p_hora + make_interval(mins => p_duracao);
  v_hoje date := (now() at time zone 'Europe/Lisbon')::date;
  v_nome text;
  v_id uuid;
begin
  if p_modo not in ('presencial', 'online') or p_origem not in ('app', 'gestao') or p_duracao is null or p_duracao < 15 then
    raise exception 'Pedido inválido.';
  end if;
  if v_fim <= p_hora then raise exception 'Este horário passa da meia-noite.'; end if;
  if p_pedido is not null then
    select c.id into v_id from public.nutricao_consultas c where c.pedido_id = p_pedido;
    if v_id is not null then return v_id; end if;
  end if;

  -- Uma marcação de cada vez para o mesmo dia.
  perform pg_advisory_xact_lock(hashtext('nutricao:' || p_data::text));

  if p_origem = 'app' then
    if p_data <= v_hoje then raise exception 'As consultas marcam-se a partir de amanhã.'; end if;
    if p_data > (date_trunc('month', v_hoje) + interval '2 months - 1 day')::date then
      raise exception 'Ainda não há horários para essa data.';
    end if;
    if not exists (
      select 1 from public.nutricao_disponibilidade d
       where d.estudio_id = p_estudio and d.data = p_data and d.hora_inicio <= p_hora and d.hora_fim >= v_fim
    ) then
      raise exception 'Este horário já não está disponível. Escolha outro.';
    end if;
    if (select count(*) from public.nutricao_consultas c
         where c.cliente_id = p_cliente and c.estado = 'Marcada' and c.data >= v_hoje) >= 2 then
      raise exception 'Já tem 2 consultas marcadas. Para marcar outra, fale com o estúdio.';
    end if;
  end if;

  if exists (
    select 1 from public.nutricao_consultas c
     where c.data = p_data and c.estado = 'Marcada'
       and c.hora_inicio < v_fim and p_hora < c.hora_inicio + make_interval(mins => c.duracao_min)
  ) then
    raise exception 'Este horário acabou de ser ocupado. Escolha outro.';
  end if;

  select c.nome into v_nome from public.clientes c where c.id = p_cliente;
  if v_nome is null then raise exception 'Cliente não encontrado.'; end if;

  insert into public.nutricao_consultas (estudio_id, cliente_id, cliente_nome, data, hora_inicio, duracao_min, primeira, modo, origem,
                                         revista_em, pedido_id, nota, criado_por)
  values (p_estudio, p_cliente, v_nome, p_data, p_hora, p_duracao, p_primeira, p_modo, p_origem,
          case when p_origem = 'gestao' then now() end, p_pedido, nullif(trim(p_nota), ''), p_criado_por)
  returning id into v_id;
  return v_id;
end $$;

revoke all on function public.marcar_consulta_nutricao(uuid, smallint, date, time, smallint, boolean, text, text, uuid, text, uuid) from public, anon;
grant execute on function public.marcar_consulta_nutricao(uuid, smallint, date, time, smallint, boolean, text, text, uuid, text, uuid) to authenticated, service_role;

-- Quando a nutricionista muda o dia ou a hora de uma consulta, a app
-- mostra ao cliente que o horário foi ajustado.
alter table public.nutricao_consultas add column ajustada_em timestamptz;
