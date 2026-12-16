-- App do cliente: avisos, lista de espera, notas no plano, convites e
-- pedidos de informação sobre outros serviços.
--
-- Como sempre, a app só PEDE e só LÊ o que é da própria conta. A gestão
-- vem buscar o que é novo (pedidos, notas do plano, convites) e copia
-- para cá o que o cliente tem de ver (avisos, lugar na lista de espera).
--
-- 1) Avisos: "o horário da sua aula mudou" / "ganhou lugar na aula".
--    O cliente responde com um pedido "responder_aviso" (nota =
--    confirmou | cancelou | nao_posso).
-- 2) Lista de espera: pedidos "lista_espera" e "sair_lista_espera"; a
--    gestão copia a posição de cada conta.
-- 3) Notas do plano: o cliente escreve notas livres em cada exercício
--    (cargas, como correu) e, ao concluir, uma nota final opcional.
-- 4) Convites: cada conta tem um código; quem recebe o link deixa o nome
--    e o telefone (com consentimento) e a gestão cria uma lead.
-- 5) Pedido "interesse_servico": "quero saber mais sobre <serviço>".

-- ---------------------------------------------------------------------
-- Pedidos: tipos novos e validação
alter table public.pedidos drop constraint if exists pedidos_tipo_check;
alter table public.pedidos add constraint pedidos_tipo_check check (tipo in (
  'inscrever_aula', 'cancelar_aula', 'desmarcar_treino',
  'lista_espera', 'sair_lista_espera', 'responder_aviso', 'interesse_servico'
));

-- ---------------------------------------------------------------------
-- 1) Avisos (copiados pela gestão; o cliente só lê os seus)
create table if not exists public.avisos (
  id uuid primary key,
  conta_id uuid not null references public.contas(id) on delete cascade,
  tipo text not null check (tipo in ('horario_alterado', 'lugar_lista_espera')),
  alvo_tipo text not null check (alvo_tipo in ('aula', 'treino')),
  alvo_id uuid not null,
  titulo text not null,
  data_antes date,
  hora_antes text,
  data date not null,
  hora text not null,
  criado_em timestamptz not null
);
create index if not exists avisos_conta_idx on public.avisos (conta_id);

-- 2) Lista de espera (posição de cada conta, copiada pela gestão)
create table if not exists public.lista_espera (
  conta_id uuid not null references public.contas(id) on delete cascade,
  aula_id uuid not null,
  posicao int not null,
  primary key (conta_id, aula_id)
);

alter table public.avisos enable row level security;
alter table public.lista_espera enable row level security;
revoke all on public.avisos, public.lista_espera from anon, authenticated;
grant select on public.avisos, public.lista_espera to authenticated;
drop policy if exists ver_os_meus_avisos on public.avisos;
create policy ver_os_meus_avisos on public.avisos for select to authenticated
  using (conta_id = (select auth.uid()) and (select public.estudio_da_minha_conta()) is not null);
drop policy if exists ver_a_minha_lista_espera on public.lista_espera;
create policy ver_a_minha_lista_espera on public.lista_espera for select to authenticated
  using (conta_id = (select auth.uid()) and (select public.estudio_da_minha_conta()) is not null);

create or replace function privado.validar_pedido()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_estudio text;
  v_servicos text[];
  v_n int;
begin
  -- A gestão (sync) nunca insere pedidos; isto é só para os clientes.
  select c.estudio_slug, c.servicos into v_estudio, v_servicos from public.contas c where c.id = new.conta_id and c.ativa;
  if v_estudio is null then raise exception 'Conta inativa.'; end if;
  new.estado := 'pendente';
  new.resposta := null;
  new.tratado_em := null;
  new.criado_em := now();
  new.nota := nullif(trim(new.nota), '');

  if new.tipo in ('inscrever_aula', 'cancelar_aula', 'lista_espera', 'sair_lista_espera') then
    if not exists (select 1 from public.aulas a where a.id = new.alvo and a.estudio_slug = v_estudio) then
      raise exception 'Aula não encontrada.';
    end if;
    if new.tipo in ('inscrever_aula', 'lista_espera') and v_servicos is not null
       and not exists (select 1 from public.aulas a where a.id = new.alvo and a.servico = any (v_servicos)) then
      raise exception 'Esta aula não faz parte dos seus serviços. Fale com a equipa do estúdio.';
    end if;
  elsif new.tipo = 'responder_aviso' then
    if not exists (select 1 from public.avisos a where a.id = new.alvo and a.conta_id = new.conta_id) then
      raise exception 'Este aviso já não está ativo.';
    end if;
    if new.nota is null or new.nota not in ('confirmou', 'cancelou', 'nao_posso') then
      raise exception 'Resposta inválida.';
    end if;
  elsif new.tipo = 'interesse_servico' then
    -- alvo = a própria conta; nota = nome do serviço.
    if new.alvo <> new.conta_id or new.nota is null or char_length(new.nota) > 60 then
      raise exception 'Pedido inválido.';
    end if;
    if exists (select 1 from public.pedidos p where p.conta_id = new.conta_id and p.tipo = 'interesse_servico'
                and p.nota = new.nota and p.criado_em > now() - interval '7 days') then
      raise exception 'Já pediu informações sobre este serviço. A equipa vai contactá-lo.';
    end if;
  elsif not exists (select 1 from public.treinos t where t.id = new.alvo and t.conta_id = new.conta_id) then
    raise exception 'Treino não encontrado.';
  end if;

  if new.tipo <> 'interesse_servico' and exists (
       select 1 from public.pedidos p where p.conta_id = new.conta_id and p.alvo = new.alvo
          and p.tipo = new.tipo and p.estado in ('pendente', 'em_analise')) then
    raise exception 'Já tem este pedido em curso.';
  end if;
  select count(*) into v_n from public.pedidos p where p.conta_id = new.conta_id and p.criado_em > now() - interval '1 hour';
  if v_n >= 30 then raise exception 'Demasiados pedidos. Tente mais tarde.'; end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 3) Notas do cliente no plano
create table if not exists public.registos_plano (
  id uuid primary key default gen_random_uuid(),
  conta_id uuid not null default auth.uid() references public.contas(id) on delete cascade,
  -- Sem ligação forte a "planos": a gestão volta a escrever os planos a
  -- cada cópia e as notas não se podem perder com isso.
  plano_id uuid not null,
  data date not null default (now() at time zone 'Europe/Lisbon')::date,
  -- [{i, exercicio, nota}], pela ordem do plano.
  notas jsonb not null default '[]'::jsonb,
  nota_final text,
  concluido_em timestamptz,
  atualizado_em timestamptz not null default now(),
  -- Quando a gestão leu a última versão (null = por ler).
  enviado_em timestamptz,
  unique (conta_id, plano_id, data)
);
create index if not exists registos_plano_por_enviar_idx on public.registos_plano (atualizado_em) where enviado_em is null;

alter table public.registos_plano enable row level security;
revoke all on public.registos_plano from anon, authenticated;
grant select on public.registos_plano to authenticated;
grant insert (plano_id, notas, nota_final, concluido_em) on public.registos_plano to authenticated;
grant update (notas, nota_final, concluido_em) on public.registos_plano to authenticated;
drop policy if exists ver_os_meus_registos on public.registos_plano;
create policy ver_os_meus_registos on public.registos_plano for select to authenticated
  using (conta_id = (select auth.uid()));
drop policy if exists criar_os_meus_registos on public.registos_plano;
create policy criar_os_meus_registos on public.registos_plano for insert to authenticated
  with check (conta_id = (select auth.uid()) and (select public.estudio_da_minha_conta()) is not null);
drop policy if exists mudar_os_meus_registos on public.registos_plano;
create policy mudar_os_meus_registos on public.registos_plano for update to authenticated
  using (conta_id = (select auth.uid()) and (select public.estudio_da_minha_conta()) is not null)
  with check (conta_id = (select auth.uid()));

create or replace function privado.validar_registo_plano()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_hoje date := (now() at time zone 'Europe/Lisbon')::date;
  e jsonb;
  v_n int;
begin
  -- Sem sessão de cliente = a gestão (sync) a marcar como lido.
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.data := v_hoje;
    new.enviado_em := null;
    if not exists (select 1 from public.planos p where p.id = new.plano_id and p.conta_id = new.conta_id) then
      raise exception 'Plano não encontrado.';
    end if;
    select count(*) into v_n from public.registos_plano r where r.conta_id = new.conta_id and r.data = v_hoje;
    if v_n >= 5 then raise exception 'Já registou muitos treinos hoje.'; end if;
    if new.concluido_em is not null then new.concluido_em := now(); end if;
  else
    -- Só se mexe nas notas (e só até ao dia seguinte ao treino).
    new.id := old.id;
    new.conta_id := old.conta_id;
    new.plano_id := old.plano_id;
    new.data := old.data;
    new.enviado_em := null;
    if old.data < v_hoje - 1 then raise exception 'Este treino já não se pode alterar.'; end if;
    if old.concluido_em is not null then new.concluido_em := old.concluido_em;
    elsif new.concluido_em is not null then new.concluido_em := now();
    end if;
  end if;

  if jsonb_typeof(new.notas) <> 'array' or jsonb_array_length(new.notas) > 80 then
    raise exception 'Notas inválidas.';
  end if;
  for e in select * from jsonb_array_elements(new.notas) loop
    if jsonb_typeof(e) <> 'object' or jsonb_typeof(e->'i') <> 'number'
       or char_length(coalesce(e->>'exercicio', '')) > 120 or char_length(coalesce(e->>'nota', '')) > 500 then
      raise exception 'Notas inválidas.';
    end if;
  end loop;
  new.nota_final := nullif(trim(new.nota_final), '');
  if char_length(coalesce(new.nota_final, '')) > 1000 then raise exception 'A nota final é demasiado longa.'; end if;
  new.atualizado_em := now();
  return new;
end $$;
revoke all on function privado.validar_registo_plano() from public, anon, authenticated;
drop trigger if exists validar_registo_plano on public.registos_plano;
create trigger validar_registo_plano before insert or update on public.registos_plano
  for each row execute function privado.validar_registo_plano();

-- Ao concluir o treino, a gestão fica a saber logo.
drop trigger if exists avisar_gestao_treino_concluido on public.registos_plano;
create trigger avisar_gestao_treino_concluido after update of concluido_em on public.registos_plano
  for each row when (old.concluido_em is null and new.concluido_em is not null)
  execute function privado.avisar_gestao();
drop trigger if exists avisar_gestao_treino_concluido_novo on public.registos_plano;
create trigger avisar_gestao_treino_concluido_novo after insert on public.registos_plano
  for each row when (new.concluido_em is not null)
  execute function privado.avisar_gestao();

-- ---------------------------------------------------------------------
-- 4) Convites
alter table public.contas add column if not exists codigo_convite text unique;

create table if not exists public.convites (
  id uuid primary key default gen_random_uuid(),
  conta_id uuid not null references public.contas(id) on delete cascade,
  nome text not null check (char_length(nome) between 2 and 80),
  telefone text not null check (telefone ~ '^[0-9]{9,15}$'),
  interesse text check (char_length(interesse) <= 60),
  criado_em timestamptz not null default now(),
  enviado_em timestamptz
);
create index if not exists convites_por_enviar_idx on public.convites (criado_em) where enviado_em is null;
create index if not exists convites_conta_idx on public.convites (conta_id, criado_em desc);
alter table public.convites enable row level security;
revoke all on public.convites from anon, authenticated;

-- O código da própria conta (cria-o da primeira vez).
create or replace function public.meu_codigo_convite()
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_codigo text;
  v_bytes bytea;
  i int;
begin
  select c.codigo_convite into v_codigo from public.contas c where c.id = auth.uid() and c.ativa;
  if not found then raise exception 'Conta inativa.'; end if;
  if v_codigo is not null then return v_codigo; end if;
  loop
    v_bytes := extensions.gen_random_bytes(8);
    v_codigo := '';
    for i in 0..7 loop
      v_codigo := v_codigo || substr(v_alfabeto, (get_byte(v_bytes, i) % 32) + 1, 1);
    end loop;
    begin
      update public.contas set codigo_convite = v_codigo where id = auth.uid() and codigo_convite is null;
      exit;
    exception when unique_violation then
      -- código repetido (muito raro): tenta outro
    end;
  end loop;
  select c.codigo_convite into v_codigo from public.contas c where c.id = auth.uid();
  return v_codigo;
end $$;
revoke all on function public.meu_codigo_convite() from public, anon;
grant execute on function public.meu_codigo_convite() to authenticated;

-- Página pública do convite: só o primeiro nome de quem convida, o
-- estúdio e os serviços. Nada mais sai daqui.
create or replace function public.dados_convite(p_codigo text)
returns table (nome text, estudio text, servicos jsonb)
language sql stable security definer set search_path = '' as $$
  select split_part(c.nome, ' ', 1), c.estudio_nome,
         coalesce((select i.valor::jsonb from public.info i where i.chave = 'servicos'), '[]'::jsonb)
    from public.contas c
   where c.codigo_convite = upper(trim(p_codigo)) and c.ativa
   limit 1;
$$;
revoke all on function public.dados_convite(text) from public;
grant execute on function public.dados_convite(text) to anon, authenticated;

create or replace function public.registar_convite(p_codigo text, p_nome text, p_telefone text, p_interesse text, p_consentimento boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_conta uuid;
  v_nome text := nullif(regexp_replace(trim(coalesce(p_nome, '')), '\s+', ' ', 'g'), '');
  v_tel text := regexp_replace(coalesce(p_telefone, ''), '[^0-9]', '', 'g');
  v_interesse text := nullif(trim(coalesce(p_interesse, '')), '');
begin
  if p_consentimento is not true then raise exception 'Para continuar, aceite ser contactado pelo estúdio.'; end if;
  if v_nome is null or char_length(v_nome) < 2 or char_length(v_nome) > 80 then raise exception 'Escreva o seu nome.'; end if;
  if v_tel like '00%' then v_tel := substr(v_tel, 3); end if;
  if char_length(v_tel) = 12 and v_tel like '351%' then v_tel := substr(v_tel, 4); end if;
  if v_tel !~ '^[0-9]{9,15}$' then raise exception 'Escreva um número de telemóvel válido.'; end if;
  if v_interesse is not null and char_length(v_interesse) > 60 then v_interesse := left(v_interesse, 60); end if;

  select c.id into v_conta from public.contas c where c.codigo_convite = upper(trim(p_codigo)) and c.ativa;
  if v_conta is null then raise exception 'Este convite já não é válido.'; end if;

  -- Limites contra abusos: por convite, no total, e o mesmo número só uma vez.
  if (select count(*) from public.convites x where x.conta_id = v_conta and x.criado_em > now() - interval '1 day') >= 10
     or (select count(*) from public.convites x where x.criado_em > now() - interval '1 hour') >= 100 then
    raise exception 'Não foi possível registar agora. Tente mais tarde.';
  end if;
  if exists (select 1 from public.convites x where x.telefone = v_tel and x.criado_em > now() - interval '30 days') then
    return; -- já registado: o estúdio vai contactar
  end if;
  insert into public.convites (conta_id, nome, telefone, interesse) values (v_conta, v_nome, v_tel, v_interesse);
end $$;
revoke all on function public.registar_convite(text, text, text, text, boolean) from public;
grant execute on function public.registar_convite(text, text, text, text, boolean) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Sincronização (só a gestão, com o token)

-- Dados de cada conta: mais avisos e lista de espera.
create or replace function public.sync_substituir_dados(p_token text, p_dados jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v jsonb;
  v_conta uuid;
  v_n int := 0;
begin
  perform privado.exigir_token(p_token);
  for v in select * from jsonb_array_elements(coalesce(p_dados, '[]'::jsonb)) loop
    v_conta := (v->>'conta_id')::uuid;
    if not exists (select 1 from public.contas c where c.id = v_conta and c.ativa) then continue; end if;

    delete from public.inscricoes where conta_id = v_conta;
    insert into public.inscricoes (conta_id, aula_id, estado)
    select v_conta, i.aula_id, i.estado from jsonb_populate_recordset(null::public.inscricoes, coalesce(v->'inscricoes', '[]'::jsonb)) i
     where exists (select 1 from public.aulas a where a.id = i.aula_id)
    on conflict do nothing;

    delete from public.treinos where conta_id = v_conta;
    insert into public.treinos (id, conta_id, data, hora_inicio, duracao_min, servico, instrutor, estado)
    select t.id, v_conta, t.data, t.hora_inicio, t.duracao_min, t.servico, t.instrutor, t.estado
      from jsonb_populate_recordset(null::public.treinos, coalesce(v->'treinos', '[]'::jsonb)) t
    on conflict (id) do nothing;

    delete from public.presencas where conta_id = v_conta;
    insert into public.presencas (id, conta_id, data, estado, tipo)
    select p.id, v_conta, p.data, p.estado, p.tipo from jsonb_populate_recordset(null::public.presencas, coalesce(v->'presencas', '[]'::jsonb)) p
    on conflict (id) do nothing;

    delete from public.avaliacoes where conta_id = v_conta;
    insert into public.avaliacoes (id, conta_id, data, peso_kg, altura_cm, massa_gorda_pct, massa_gorda_kg, massa_magra_kg, massa_muscular_kg,
                                   gordura_visceral, hidratacao_pct, metabolismo_kcal, idade_metabolica, imc, proxima_reavaliacao)
    select a.id, v_conta, a.data, a.peso_kg, a.altura_cm, a.massa_gorda_pct, a.massa_gorda_kg, a.massa_magra_kg, a.massa_muscular_kg,
           a.gordura_visceral, a.hidratacao_pct, a.metabolismo_kcal, a.idade_metabolica, a.imc, a.proxima_reavaliacao
      from jsonb_populate_recordset(null::public.avaliacoes, coalesce(v->'avaliacoes', '[]'::jsonb)) a
    on conflict (id) do nothing;

    if v ? 'planos' then
      delete from public.planos where conta_id = v_conta;
      insert into public.planos (id, conta_id, data, titulo, autor, exercicios)
      select (p->>'id')::uuid,
             v_conta,
             (p->>'data')::date,
             left(coalesce(nullif(trim(p->>'titulo'), ''), 'Plano de treino'), 120),
             nullif(trim(p->>'autor'), ''),
             case when jsonb_typeof(p->'exercicios') = 'array' then p->'exercicios' else '[]'::jsonb end
        from jsonb_array_elements(case when jsonb_typeof(v->'planos') = 'array' then v->'planos' else '[]'::jsonb end) p
      on conflict (id) do nothing;
    end if;

    if v ? 'servicos' then
      update public.contas
         set servicos = array(select jsonb_array_elements_text(case when jsonb_typeof(v->'servicos') = 'array' then v->'servicos' else '[]'::jsonb end))
       where id = v_conta;
    end if;

    if v ? 'avisos' then
      delete from public.avisos where conta_id = v_conta;
      insert into public.avisos (id, conta_id, tipo, alvo_tipo, alvo_id, titulo, data_antes, hora_antes, data, hora, criado_em)
      select a.id, v_conta, a.tipo, a.alvo_tipo, a.alvo_id, a.titulo, a.data_antes, a.hora_antes, a.data, a.hora, a.criado_em
        from jsonb_populate_recordset(null::public.avisos, case when jsonb_typeof(v->'avisos') = 'array' then v->'avisos' else '[]'::jsonb end) a
      on conflict (id) do nothing;
    end if;

    if v ? 'espera' then
      delete from public.lista_espera where conta_id = v_conta;
      insert into public.lista_espera (conta_id, aula_id, posicao)
      select v_conta, e.aula_id, e.posicao
        from jsonb_populate_recordset(null::public.lista_espera, case when jsonb_typeof(v->'espera') = 'array' then v->'espera' else '[]'::jsonb end) e
      on conflict do nothing;
    end if;

    if v ? 'nome' then
      update public.contas set nome = coalesce(nullif(trim(v->>'nome'), ''), nome), atualizado_em = now() where id = v_conta;
    end if;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- Lista de serviços do estúdio (para "Outros serviços" e para o convite).
create or replace function public.sync_guardar_info(p_token text, p_chave text, p_valor text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_token(p_token);
  if p_chave not in ('servicos') then raise exception 'Chave inválida.'; end if;
  insert into public.info (chave, valor) values (p_chave, p_valor)
  on conflict (chave) do update set valor = excluded.valor where public.info.valor is distinct from excluded.valor;
end $$;

-- Notas do plano por ler, e marcar como lidas (só a versão lida: se o
-- cliente mexeu entretanto, volta a ir).
create or replace function public.sync_registos_pendentes(p_token text)
returns setof public.registos_plano language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_token(p_token);
  return query select * from public.registos_plano r where r.enviado_em is null order by r.atualizado_em limit 200;
end $$;

create or replace function public.sync_marcar_registos(p_token text, p_lidos jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare v_n int;
begin
  perform privado.exigir_token(p_token);
  update public.registos_plano r set enviado_em = now()
    from jsonb_to_recordset(coalesce(p_lidos, '[]'::jsonb)) as l(id uuid, atualizado_em timestamptz)
   where r.id = l.id and r.atualizado_em = l.atualizado_em;
  get diagnostics v_n = row_count;
  delete from public.registos_plano where data < (now() at time zone 'Europe/Lisbon')::date - 400;
  return v_n;
end $$;

-- Convites por ler, e marcar como lidos (os dados do amigo saem daqui
-- 30 dias depois: ficam na gestão, como lead).
create or replace function public.sync_convites_pendentes(p_token text)
returns table (id uuid, conta_id uuid, nome text, telefone text, interesse text, criado_em timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_token(p_token);
  return query select x.id, x.conta_id, x.nome, x.telefone, x.interesse, x.criado_em
                 from public.convites x where x.enviado_em is null order by x.criado_em limit 200;
end $$;

create or replace function public.sync_marcar_convites(p_token text, p_ids uuid[])
returns int language plpgsql security definer set search_path = '' as $$
declare v_n int;
begin
  perform privado.exigir_token(p_token);
  update public.convites set enviado_em = now() where id = any (coalesce(p_ids, '{}'::uuid[])) and enviado_em is null;
  get diagnostics v_n = row_count;
  delete from public.convites where enviado_em < now() - interval '30 days';
  return v_n;
end $$;

-- Como as outras funções sync_: abertas ao papel anon (a gestão liga-se
-- com a chave pública + token). Sem o token não fazem nada.
revoke all on function public.sync_guardar_info(text, text, text) from public;
revoke all on function public.sync_registos_pendentes(text) from public;
revoke all on function public.sync_marcar_registos(text, jsonb) from public;
revoke all on function public.sync_convites_pendentes(text) from public;
revoke all on function public.sync_marcar_convites(text, uuid[]) from public;
grant execute on function public.sync_guardar_info(text, text, text) to anon;
grant execute on function public.sync_registos_pendentes(text) to anon;
grant execute on function public.sync_marcar_registos(text, jsonb) to anon;
grant execute on function public.sync_convites_pendentes(text) to anon;
grant execute on function public.sync_marcar_convites(text, uuid[]) to anon;
