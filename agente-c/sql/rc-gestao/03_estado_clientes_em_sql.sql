-- rc-gestao — Substitui /api/cron/estado-clientes + .github/workflows/estado-clientes.yml.
-- Tradução fiel de app/api/cron/estado-clientes/route.ts e de calcularTransicaoAutomatica /
-- melhorEstado (lib/data/estadoClientes.ts, ramo rc-atual 2f8caa4):
--   • sem pagamento válido → Pendente logo no 1.º dia; 60 dias ou mais → Inativo;
--   • nunca mexe em Suspenso, Inativo, nem em quem tem estado_automatico = false;
--   • voltar a Ativo não é daqui (é ao registar um pagamento);
--   • outros serviços: as mesmas regras por serviço, com a validade desse serviço
--     (v_validade_por_servico, sem o servico 1); a Nutrição (servico 4) fica de fora;
--   • quem não é cliente de PT: estado geral = melhor estado nos serviços
--     (Ativo > Pendente > Suspenso > Inativo; sem serviços → Pendente).
-- Hoje o GitHub Actions marcado para 06:20 UTC corre em média 7,4 h atrasado
-- (medido 20–27/12/2026): quem expirou continua "Ativo" quase o dia todo.

create or replace function public.transicao_estado_automatico(
  p_estado public.estado_cliente, p_automatico boolean, p_valido_ate date, p_hoje date
) returns public.estado_cliente
language sql immutable
as $$
  select case
    when not p_automatico or p_estado in ('Suspenso', 'Inativo') then null
    when p_valido_ate is null then case when p_estado = 'Pendente' then null else 'Pendente' end
    when p_hoje - p_valido_ate >= 60 then 'Inativo'
    when p_hoje - p_valido_ate >= 1 then case when p_estado = 'Pendente' then null else 'Pendente' end
    else null
  end::public.estado_cliente
$$;

create or replace function public.aplicar_estado_automatico_clientes(
  p_hoje date default (now() at time zone 'Europe/Lisbon')::date
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_pendentes int := 0;
  v_inativos int := 0;
  v_servicos int := 0;
  v_gerais int := 0;
begin
  -- 1) Clientes de PT
  with validade as (
    select cliente_id, max(validade_maxima) as valido_ate
      from v_resumo_pagamentos_cliente group by cliente_id
  ), novos as (
    select c.id, transicao_estado_automatico(c.estado, c.estado_automatico, v.valido_ate, p_hoje) as novo
      from clientes c
      join estudios e on e.id = c.estudio_id and e.ativo
      left join validade v on v.cliente_id = c.id
     where c.estado not in ('Suspenso', 'Inativo') and c.cliente_pt and not c.teste
  ), feitos as (
    update clientes c set estado = n.novo
      from novos n
     where n.id = c.id and n.novo is not null and n.novo is distinct from c.estado
    returning n.novo
  )
  select count(*) filter (where novo = 'Pendente'), count(*) filter (where novo = 'Inativo')
    into v_pendentes, v_inativos from feitos;

  -- 2) Outros serviços (sem Nutrição, que se paga por consulta)
  with validade as (
    select cliente_id, servico_id, max(validade_maxima) as valido_ate
      from v_validade_por_servico where servico_id <> 1 group by 1, 2
  ), novos as (
    select cs.cliente_id, cs.servico_id,
           transicao_estado_automatico(cs.estado, cs.estado_automatico, v.valido_ate, p_hoje) as novo
      from clientes_servicos cs
      left join validade v using (cliente_id, servico_id)
     where cs.servico_id <> 4
  ), feitos as (
    update clientes_servicos cs
       set estado = n.novo,
           saiu_em = case when n.novo = 'Inativo' then p_hoje else cs.saiu_em end
      from novos n
     where n.cliente_id = cs.cliente_id and n.servico_id = cs.servico_id
       and n.novo is not null and n.novo is distinct from cs.estado
    returning 1
  )
  select count(*) into v_servicos from feitos;

  -- 3) Quem não é cliente de PT: acompanha o melhor estado nos serviços
  with melhor as (
    select c.id,
           coalesce((
             select cs.estado from clientes_servicos cs
              where cs.cliente_id = c.id
              order by case cs.estado when 'Ativo' then 1 when 'Pendente' then 2
                                      when 'Suspenso' then 3 else 4 end
              limit 1), 'Pendente') as novo
      from clientes c
      join estudios e on e.id = c.estudio_id and e.ativo
     where not c.cliente_pt and not c.teste
  ), feitos as (
    update clientes c set estado = m.novo
      from melhor m where m.id = c.id and m.novo is distinct from c.estado
    returning 1
  )
  select count(*) into v_gerais from feitos;

  return jsonb_build_object('ok', true, 'pendentes', v_pendentes, 'inativos', v_inativos,
                            'mudancasServicos', v_servicos, 'estadoGeral', v_gerais);
end $$;

revoke execute on function public.aplicar_estado_automatico_clientes(date) from public, anon, authenticated;

-- Mesma hora de hoje (06:20 UTC = 06:20/07:20 em Lisboa), mas a horas.
select cron.schedule('estado-clientes', '20 6 * * *',
  $$ select public.aplicar_estado_automatico_clientes(); $$);

-- ANTES de ativar, comparar sem escrever (deve dar os mesmos números que a rota):
--   select count(*) filter (where n = 'Pendente') pendentes, count(*) filter (where n = 'Inativo') inativos
--     from (select transicao_estado_automatico(c.estado, c.estado_automatico,
--             (select max(validade_maxima) from v_resumo_pagamentos_cliente v where v.cliente_id = c.id),
--             (now() at time zone 'Europe/Lisbon')::date) n
--             from clientes c join estudios e on e.id = c.estudio_id and e.ativo
--            where c.estado not in ('Suspenso','Inativo') and c.cliente_pt and not c.teste) x;
-- Depois de ativar: apagar .github/workflows/estado-clientes.yml.
-- Diferença deliberada: usa o dia de Lisboa (a rota usava o dia UTC; às 06:20 é o mesmo).
