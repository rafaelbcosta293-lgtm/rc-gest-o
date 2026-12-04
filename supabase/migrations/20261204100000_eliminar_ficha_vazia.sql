-- Eliminar uma ficha de cliente SEM HISTÓRICO, pelas contas dos estúdios.
--
-- Eliminar clientes continua a ser só da gestão (política apagar_clientes):
-- apaga pagamentos, treinos, avaliações… Mas uma ficha criada por engano
-- ou em duplicado (ex.: a mesma pessoa com dois números de sócio) não tem
-- nada disso, e as contas de Fátima e de Leiria têm de a conseguir tirar.
-- Estas duas funções deixam eliminar APENAS fichas sem histórico.

-- O que a ficha tem registado, em texto ("1 pagamento, 2 eventos na
-- agenda"), ou null se não tem nada. Olha para todas as tabelas ligadas a
-- "clientes", menos as que o sistema preenche sozinho (alertas, registos
-- automáticos, envios de SMS…): uma tabela nova fica a contar por omissão.
create or replace function public.historico_da_ficha(p_cliente uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  r record;
  n bigint;
  partes text[] := '{}';
begin
  if not exists (select 1 from clientes c where c.id = p_cliente and tenho_estudio(c.estudio_id::smallint)) then
    raise exception 'Ficha de cliente não encontrada.';
  end if;

  for r in
    select cl.relname as tabela, a.attname as coluna
    from pg_constraint co
    join pg_class cl on cl.oid = co.conrelid
    join pg_namespace ns on ns.oid = cl.relnamespace
    join pg_attribute a on a.attrelid = co.conrelid and a.attnum = co.conkey[1]
    where co.contype = 'f'
      and co.confrelid = 'public.clientes'::regclass
      and ns.nspname = 'public'
      and cl.relname not in (
        'alerts', 'activities', 'clientes_sem_agendamento', 'clientes_servicos',
        'envios_aniversario', 'envios_numero_cliente', 'checkin_tentativas'
      )
    order by cl.relname
  loop
    execute format('select count(*) from public.%I where %I = $1', r.tabela, r.coluna) into n using p_cliente;
    if n > 0 then
      partes := partes || (n || ' ' || case r.tabela
        when 'pagamentos' then 'pagamento(s)'
        when 'pedidos_fatura' then 'pedido(s) de fatura'
        when 'sessoes' then 'plano(s) de treino'
        when 'avaliacoes' then 'avaliação(ões)'
        when 'presencas' then 'presença(s)'
        when 'agenda_eventos' then 'evento(s) na agenda'
        when 'agenda_series' then 'série(s) na agenda'
        when 'aulas_inscricoes' then 'inscrição(ões) em aulas'
        when 'receitas_outras' then 'venda(s)'
        when 'vouchers' then 'voucher(s) usado(s)'
        when 'leads' then 'lead(s) associada(s)'
        when 'app_clientes_contas' then 'conta na app do cliente'
        when 'app_clientes_pedidos' then 'pedido(s) da app do cliente'
        else 'registo(s) em ' || replace(r.tabela, '_', ' ')
      end);
    end if;
  end loop;

  return nullif(array_to_string(partes, ', '), '');
end $$;

create or replace function public.eliminar_ficha_vazia(p_cliente uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_historico text;
begin
  -- historico_da_ficha já confirma que quem chama tem acesso ao estúdio.
  v_historico := historico_da_ficha(p_cliente);
  if v_historico is not null then
    raise exception 'Esta ficha tem histórico (%) — só a gestão a pode eliminar.', v_historico;
  end if;
  delete from clientes where id = p_cliente;
end $$;

revoke all on function public.historico_da_ficha(uuid) from public, anon;
revoke all on function public.eliminar_ficha_vazia(uuid) from public, anon;
grant execute on function public.historico_da_ficha(uuid) to authenticated;
grant execute on function public.eliminar_ficha_vazia(uuid) to authenticated;
