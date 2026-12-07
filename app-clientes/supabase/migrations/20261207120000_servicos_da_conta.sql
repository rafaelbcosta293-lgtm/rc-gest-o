-- Serviços em que o cliente está inscrito na gestão (pelo nome, como
-- aparece em cada aula): na app, só as aulas desses serviços se podem
-- reservar — as outras continuam à vista, para dar a conhecer, mas sem
-- botão. Vazio (null) até a gestão o enviar pela primeira vez: enquanto
-- não se sabe, a app não esconde nenhum botão (a gestão valida sempre a
-- reserva, com ou sem isto).
alter table public.contas add column if not exists servicos text[];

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

    if v ? 'nome' then
      update public.contas set nome = coalesce(nullif(trim(v->>'nome'), ''), nome), atualizado_em = now() where id = v_conta;
    end if;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- A mesma regra do lado da base de dados: um pedido de reserva para uma
-- aula de um serviço em que a pessoa não está inscrita nem chega a
-- entrar (a gestão voltaria a recusá-lo, mas assim nem sai daqui).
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

  if new.tipo in ('inscrever_aula', 'cancelar_aula') then
    if not exists (select 1 from public.aulas a where a.id = new.alvo and a.estudio_slug = v_estudio) then
      raise exception 'Aula não encontrada.';
    end if;
    if new.tipo = 'inscrever_aula' and v_servicos is not null
       and not exists (select 1 from public.aulas a where a.id = new.alvo and a.servico = any (v_servicos)) then
      raise exception 'Esta aula não faz parte dos seus serviços. Fale com a equipa do estúdio.';
    end if;
  elsif not exists (select 1 from public.treinos t where t.id = new.alvo and t.conta_id = new.conta_id) then
    raise exception 'Treino não encontrado.';
  end if;

  if exists (select 1 from public.pedidos p where p.conta_id = new.conta_id and p.alvo = new.alvo
              and p.tipo = new.tipo and p.estado in ('pendente', 'em_analise')) then
    raise exception 'Já tem este pedido em curso.';
  end if;
  select count(*) into v_n from public.pedidos p where p.conta_id = new.conta_id and p.criado_em > now() - interval '1 hour';
  if v_n >= 30 then raise exception 'Demasiados pedidos. Tente mais tarde.'; end if;
  return new;
end $$;
