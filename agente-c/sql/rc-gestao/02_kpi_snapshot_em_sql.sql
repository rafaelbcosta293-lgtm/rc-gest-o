-- rc-gestao — Substitui /api/cron/kpi-snapshot + .github/workflows/kpi-snapshot.yml.
--
-- ERRO MEDIDO a 27/12/2026: o GitHub Actions marcado para 21:50 UTC corre, na
-- prática, entre as 00:02 e as 02:52 UTC do dia SEGUINTE (atraso médio 3,7 h em
-- 7 dias). A rota usa a data UTC "de agora", por isso cada snapshot fica gravado
-- com a data do dia novo, quando esse dia ainda mal começou (ver 00_verificar.sql,
-- consulta 5: criado_em sempre na madrugada da própria "data"). O histórico da
-- Timeline da empresa está deslocado/vazio.
--
-- Aqui: mesma lógica (quadro_do_dia + clientes ativos de PT, sem valores em €),
-- dentro da BD, à hora certa, com o dia de Lisboa.
create or replace function public.gravar_kpi_snapshot(
  p_dia date default (now() at time zone 'Europe/Lisbon')::date
) returns integer
language plpgsql
set search_path = public
as $$
declare
  e record;
  q record;
  v_ativos bigint;
  v_n integer := 0;
begin
  for e in select id from estudios where ativo order by id loop
    select * into q from quadro_do_dia(e.id, p_dia);
    select count(*) into v_ativos
      from clientes
     where estudio_id = e.id and estado = 'Ativo' and cliente_pt and not teste;

    insert into kpi_snapshots_daily (estudio_id, data, metricas)
    values (e.id, p_dia, jsonb_build_object(
      'leads_novas',       coalesce(q.leads_novas, 0),
      'contactos',         coalesce(q.contactos, 0),
      'contactos_sucesso', coalesce(q.contactos_sucesso, 0),
      'sessoes_agendadas', coalesce(q.sessoes_agendadas, 0),
      'sessoes_para_hoje', coalesce(q.sessoes_para_hoje, 0),
      'vendas',            coalesce(q.vendas, 0),
      'clientes_ativos',   v_ativos))
    on conflict (estudio_id, data) do update set metricas = excluded.metricas;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

revoke execute on function public.gravar_kpi_snapshot(date) from public, anon, authenticated;

-- 21:50 UTC = 21:50 em Lisboa no inverno, 22:50 no verão (igual à intenção original).
select cron.schedule('kpi-snapshot', '50 21 * * *', $$ select public.gravar_kpi_snapshot(); $$);

-- Teste sem escrever (correr à mão; não grava nada):
--   select * from quadro_do_dia(1::smallint, (now() at time zone 'Europe/Lisbon')::date);
-- Depois de ativar: apagar .github/workflows/kpi-snapshot.yml (e, mais tarde, a rota).
-- Opcional — corrigir o histórico: os snapshots com criado_em < 06:00 de Lisboa do
-- próprio dia "data" foram tirados com o dia ainda vazio; o dono decide se os apaga.
