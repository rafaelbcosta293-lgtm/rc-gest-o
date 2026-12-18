-- Consultas de nutrição marcadas pela app (18 de dezembro de 2026).
-- A gestão copia para cá os horários livres (info 'nutricao') e as
-- consultas de cada conta; o cliente só cria pedidos: marcar, desmarcar
-- e confirmar na véspera se vem. Quem decide é a gestão.

create table if not exists public.consultas (
  id uuid primary key,
  conta_id uuid not null references public.contas(id) on delete cascade,
  data date not null,
  hora_inicio time not null,
  duracao_min smallint not null,
  modo text not null check (modo in ('presencial', 'online')),
  estudio_nome text,
  primeira boolean not null default false,
  estado text not null,
  confirmacao text,
  ajustada boolean not null default false
);
create index if not exists consultas_conta_idx on public.consultas (conta_id, data);
alter table public.consultas enable row level security;
revoke all on public.consultas from anon, authenticated;
grant select on public.consultas to authenticated;
drop policy if exists ver_as_minhas_consultas on public.consultas;
create policy ver_as_minhas_consultas on public.consultas for select to authenticated
  using (conta_id = (select auth.uid()) and (select public.estudio_da_minha_conta()) is not null);

alter table public.pedidos drop constraint if exists pedidos_tipo_check;
alter table public.pedidos add constraint pedidos_tipo_check check (tipo in (
  'inscrever_aula', 'cancelar_aula', 'desmarcar_treino',
  'lista_espera', 'sair_lista_espera', 'responder_aviso', 'interesse_servico', 'voucher', 'checkin',
  'marcar_nutricao', 'desmarcar_nutricao', 'confirmar_nutricao'
));

create or replace function privado.validar_pedido()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_estudio text;
  v_servicos text[];
  v_n int;
begin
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
    if new.alvo <> new.conta_id or new.nota is null or char_length(new.nota) > 60 then
      raise exception 'Pedido inválido.';
    end if;
    if exists (select 1 from public.pedidos p where p.conta_id = new.conta_id and p.tipo = 'interesse_servico'
                and p.nota = new.nota and p.estado <> 'recusado'
                and (p.criado_em at time zone 'Europe/Lisbon')::date = (now() at time zone 'Europe/Lisbon')::date) then
      raise exception 'Já pediu hoje informações sobre este serviço. A equipa vai contactá-lo.';
    end if;
  elsif new.tipo = 'voucher' then
    -- Voucher de oferta: o que oferecer, a quem e como pagar vêm na nota
    -- (JSON curto); a gestão confirma e a equipa trata da venda.
    if new.alvo <> new.conta_id or new.nota is null or char_length(new.nota) > 300 then
      raise exception 'Pedido inválido.';
    end if;
    select count(*) into v_n from public.pedidos p
      where p.conta_id = new.conta_id and p.tipo = 'voucher' and p.estado in ('pendente', 'em_analise');
    if v_n >= 3 then
      raise exception 'Já tem 3 pedidos de voucher em curso. A equipa vai falar consigo.';
    end if;
  elsif new.tipo = 'checkin' then
    -- O código do QR (12 letras/algarismos, muda a cada 30 s). No máximo
    -- 10 leituras por hora.
    if new.alvo <> new.conta_id or new.nota is null or new.nota !~ '^[0-9a-f]{12}$' then
      raise exception 'Este código não é do estúdio. Leia o código do tablet da receção.';
    end if;
    select count(*) into v_n from public.pedidos p
      where p.conta_id = new.conta_id and p.tipo = 'checkin' and p.criado_em > now() - interval '1 hour';
    if v_n >= 10 then
      raise exception 'Demasiadas leituras. Use o seu nº de cliente no tablet.';
    end if;
  elsif new.tipo = 'marcar_nutricao' then
    -- Dia, hora, estúdio, primeira consulta e modo vêm na nota (JSON
    -- curto); a gestão confirma que o horário ainda está livre.
    if new.alvo <> new.conta_id or new.nota is null or char_length(new.nota) > 200 then
      raise exception 'Pedido inválido.';
    end if;
  elsif new.tipo in ('desmarcar_nutricao', 'confirmar_nutricao') then
    if not exists (select 1 from public.consultas c where c.id = new.alvo and c.conta_id = new.conta_id and c.estado = 'Marcada') then
      raise exception 'Consulta não encontrada.';
    end if;
    if new.tipo = 'confirmar_nutricao' and (new.nota is null or new.nota not in ('vem', 'nao_vem')) then
      raise exception 'Resposta inválida.';
    end if;
  elsif not exists (select 1 from public.treinos t where t.id = new.alvo and t.conta_id = new.conta_id) then
    raise exception 'Treino não encontrado.';
  end if;

  if new.tipo not in ('interesse_servico', 'voucher', 'checkin') and exists (
       select 1 from public.pedidos p where p.conta_id = new.conta_id and p.alvo = new.alvo
          and p.tipo = new.tipo and p.estado in ('pendente', 'em_analise')) then
    raise exception 'Já tem este pedido em curso.';
  end if;
  select count(*) into v_n from public.pedidos p where p.conta_id = new.conta_id and p.criado_em > now() - interval '1 hour';
  if v_n >= 30 then raise exception 'Demasiados pedidos. Tente mais tarde.'; end if;
  return new;
end $function$;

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

    if v ? 'consultas' then
      delete from public.consultas where conta_id = v_conta;
      insert into public.consultas (id, conta_id, data, hora_inicio, duracao_min, modo, estudio_nome, primeira, estado, confirmacao, ajustada)
      select c.id, v_conta, c.data, c.hora_inicio, c.duracao_min, c.modo, c.estudio_nome, c.primeira, c.estado, c.confirmacao, coalesce(c.ajustada, false)
        from jsonb_populate_recordset(null::public.consultas, case when jsonb_typeof(v->'consultas') = 'array' then v->'consultas' else '[]'::jsonb end) c
      on conflict (id) do nothing;
    end if;

    if v ? 'nome' then
      update public.contas set nome = coalesce(nullif(trim(v->>'nome'), ''), nome), atualizado_em = now() where id = v_conta;
    end if;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

create or replace function public.sync_guardar_info(p_token text, p_chave text, p_valor text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_token(p_token);
  if p_chave not in ('servicos', 'nutricao') then raise exception 'Chave inválida.'; end if;
  insert into public.info (chave, valor) values (p_chave, p_valor)
  on conflict (chave) do update set valor = excluded.valor where public.info.valor is distinct from excluded.valor;
end $$;
