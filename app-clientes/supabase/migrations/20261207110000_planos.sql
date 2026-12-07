-- Planos de treino que o estúdio mostra ao cliente (ex.: o plano
-- individual de quem faz Treino Acompanhado, para consultar no telemóvel
-- durante a sessão). Vêm da gestão já prontos, só para ler: título, data,
-- quem fez o plano e os exercícios (bloco, nome, séries, repetições,
-- carga, descanso e nota). Cada pessoa só vê os seus.
create table public.planos (
  id uuid primary key,
  conta_id uuid not null references public.contas(id) on delete cascade,
  data date not null,
  titulo text not null,
  autor text,
  -- [{bloco, nome, series, reps, carga, descanso, nota}], pela ordem do plano.
  exercicios jsonb not null default '[]'::jsonb,
  atualizado_em timestamptz not null default now()
);
create index planos_conta_data_idx on public.planos (conta_id, data desc);

alter table public.planos enable row level security;
revoke all on public.planos from anon, authenticated;
grant select on public.planos to authenticated;
create policy ver_os_meus_planos on public.planos for select to authenticated
  using (conta_id = (select auth.uid()) and (select public.estudio_da_minha_conta()) is not null);

-- A cópia dos dados de cada conta passa a trazer também os planos. Só
-- mexe neles quando a gestão os envia (chave "planos"), para uma versão
-- antiga da gestão não os apagar.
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

    if v ? 'nome' then
      update public.contas set nome = coalesce(nullif(trim(v->>'nome'), ''), nome), atualizado_em = now() where id = v_conta;
    end if;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;
-- (As permissões da função mantêm-se: só é chamada pelo servidor da
-- gestão, com o token de sincronização.)
