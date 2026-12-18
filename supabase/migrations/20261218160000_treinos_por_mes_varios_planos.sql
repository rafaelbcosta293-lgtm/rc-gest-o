-- Treinos a mais: clientes com duas mensalidades no mesmo serviço (pedido de
-- 18 de dezembro de 2026). Ex.: Express 8 - Dual (2×) + Express 4 (1×) dão
-- 3 treinos por semana. Somam-se os planos das mensalidades do último ciclo
-- pago até ao fim do mês: as que acabam até 10 dias antes da validade mais
-- recente desse serviço.
create or replace function public.treinos_por_mes_e_pack(p_estudio smallint, p_mes date)
returns table (
  cliente_id uuid,
  nome text,
  servico_id smallint,
  servico text,
  sessoes_por_semana smallint,
  treinos_mes integer,
  treinos_anterior integer
)
language sql
stable
security invoker
set search_path = public
as $$
  with periodo as (
    select date_trunc('month', p_mes)::date as ini,
           (date_trunc('month', p_mes) + interval '1 month')::date as fim,
           (date_trunc('month', p_mes) - interval '1 month')::date as ini_ant
  ),
  cli as (
    select distinct e.cliente_id, e.servico_id
    from agenda_eventos e, periodo
    where e.estudio_id = p_estudio
      and e.tipo = 'Treino'
      and e.estado <> 'Cancelado'
      and e.cliente_id is not null
      and e.servico_id is not null
      and e.data >= periodo.ini and e.data < periodo.fim
  ),
  tr as (
    select e.cliente_id, e.servico_id,
           count(*) filter (where e.data >= periodo.ini)::integer as n,
           count(*) filter (where e.data < periodo.ini)::integer as na
    from agenda_eventos e
    join cli on cli.cliente_id = e.cliente_id and cli.servico_id = e.servico_id
    cross join periodo
    where e.tipo = 'Treino'
      and e.estado <> 'Cancelado'
      and e.data >= periodo.ini_ant and e.data < periodo.fim
    group by 1, 2
  ),
  pag as (
    select p.cliente_id, coalesce(p.servico_id, pl.servico_id) as servico_id,
           coalesce(p.valido_ate, p.data_pagamento) as ate, pl.sessoes_por_semana
    from pagamentos p
    join planos pl on pl.id = p.plano_id
    cross join periodo
    where p.anulado_em is null
      and p.mensalidade
      and p.data_pagamento < periodo.fim
      and p.cliente_id in (select cli.cliente_id from cli)
  ),
  ciclo as (
    select pag.cliente_id, pag.servico_id, max(pag.ate) as ate
    from pag
    group by 1, 2
  ),
  ult as (
    select pag.cliente_id, pag.servico_id, sum(pag.sessoes_por_semana)::smallint as sessoes_por_semana
    from pag
    join ciclo on ciclo.cliente_id = pag.cliente_id and ciclo.servico_id = pag.servico_id
    where pag.ate > ciclo.ate - 10
    group by 1, 2
  )
  select tr.cliente_id,
         coalesce(nullif(c.nome_preferido, ''), c.nome) as nome,
         tr.servico_id,
         s.nome as servico,
         ult.sessoes_por_semana,
         tr.n as treinos_mes,
         tr.na as treinos_anterior
  from tr
  join clientes c on c.id = tr.cliente_id and not c.teste
  join ult on ult.cliente_id = tr.cliente_id and ult.servico_id = tr.servico_id
  left join servicos s on s.id = tr.servico_id
  where ult.sessoes_por_semana is not null and ult.sessoes_por_semana > 0;
$$;
