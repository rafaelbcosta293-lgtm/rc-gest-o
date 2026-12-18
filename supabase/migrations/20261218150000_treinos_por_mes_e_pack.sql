-- Treinos a mais do que o pack pago (pedido de 18 de dezembro de 2026).
--
-- Para cada cliente com treinos marcados no estúdio no mês pedido, devolve
-- quantos treinos tem nesse mês e no mês anterior (em qualquer estúdio) e
-- quantas sessões por semana tem o plano da última mensalidade paga desse
-- serviço até ao fim do mês. A regra do aviso fica no código
-- (lib/data/treinosAMais.ts).
--
-- Corre com as permissões de quem chama (security invoker): cada pessoa só
-- conta o que já pode ver.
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
  ult as (
    select distinct on (p.cliente_id, coalesce(p.servico_id, pl.servico_id))
           p.cliente_id, coalesce(p.servico_id, pl.servico_id) as servico_id, pl.sessoes_por_semana
    from pagamentos p
    join planos pl on pl.id = p.plano_id
    join cli on cli.cliente_id = p.cliente_id
    cross join periodo
    where p.anulado_em is null
      and p.mensalidade
      and p.data_pagamento < periodo.fim
    order by p.cliente_id, coalesce(p.servico_id, pl.servico_id), p.data_pagamento desc, p.criado_em desc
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

revoke all on function public.treinos_por_mes_e_pack(smallint, date) from public, anon;
grant execute on function public.treinos_por_mes_e_pack(smallint, date) to authenticated;
