-- Presença por QR: o tablet mostra, ao lado do teclado, um QR que muda a
-- cada 30 segundos. O cliente lê-o com a app (botão "Registar presença"),
-- a app cria um pedido "checkin" e a gestão regista a presença com as
-- mesmas regras do teclado (janela de 30 min antes até 30 min depois do
-- fim, mensalidade em dia).
--
-- O código do QR são os primeiros 12 caracteres de
-- sha256("<token do tablet>:<janela de 30 s>"). O tablet calcula-o sozinho
-- (já conhece o seu token); só a gestão o consegue confirmar.

-- 1) A parte comum (cliente já identificado) passa para uma função só da
--    gestão. O teclado continua a chamar registar_checkin, igual.
create or replace function public.checkin_do_cliente(p_posto uuid, p_estudio smallint, p_cliente uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_agora timestamp := (now() at time zone 'Europe/Lisbon');
  v_hoje date := (now() at time zone 'Europe/Lisbon')::date;
  v_ev record; v_aula record; v_pres record; v_repetido boolean := false;
begin
  select e.id, e.pt_id, e.hora_inicio, e.servico_id into v_ev from public.agenda_eventos e
   where e.estudio_id = p_estudio and e.cliente_id = p_cliente and e.tipo = 'Treino'
     and e.estado <> 'Cancelado' and e.data = v_hoje
     and v_agora between (e.data + e.hora_inicio) - interval '30 minutes' and (e.data + e.hora_inicio) + make_interval(mins => e.duracao_min + 30)
   order by abs(extract(epoch from (v_agora - (e.data + e.hora_inicio)))) limit 1;
  select i.id as inscricao_id, i.estado, i.checkin_em, a.hora_inicio, a.servico_id into v_aula
    from public.aulas_inscricoes i join public.aulas a on a.id = i.aula_id
   where a.estudio_id = p_estudio and i.cliente_id = p_cliente and a.estado = 'Aberta'
     and i.estado in ('Inscrito', 'Presente') and a.data = v_hoje
     and v_agora between (a.data + a.hora_inicio) - interval '30 minutes' and (a.data + a.hora_inicio) + make_interval(mins => a.duracao_min + 30)
   order by abs(extract(epoch from (v_agora - (a.data + a.hora_inicio)))) limit 1;
  if v_ev.id is not null and (v_aula.inscricao_id is null
      or abs(extract(epoch from (v_agora - (v_hoje + v_ev.hora_inicio)))) <= abs(extract(epoch from (v_agora - (v_hoje + v_aula.hora_inicio))))) then
    if not public.mensalidade_em_dia(p_cliente, v_ev.servico_id, v_hoje) then
      insert into public.checkin_tentativas (posto_id, ok, cliente_id, servico_id, motivo) values (p_posto, true, p_cliente, v_ev.servico_id, 'sem_mensalidade');
      return public.resposta_sem_mensalidade(p_estudio, p_cliente, v_ev.servico_id, 'treino', v_ev.hora_inicio);
    end if;
    select id, origem, checkin_em into v_pres from public.presencas where cliente_id = p_cliente and data = v_hoje;
    if v_pres.id is null then
      insert into public.presencas (cliente_id, data, estado, pt_id, origem, agenda_evento_id, checkin_em)
      values (p_cliente, v_hoje, 'Presente', v_ev.pt_id, 'checkin', v_ev.id, now());
    elsif v_pres.origem = 'manual' then
      v_repetido := v_pres.checkin_em is not null;
      update public.presencas set checkin_em = coalesce(checkin_em, now()) where id = v_pres.id;
    else
      v_repetido := v_pres.checkin_em is not null;
      update public.presencas set estado = 'Presente', origem = 'checkin', checkin_em = coalesce(checkin_em, now()),
             agenda_evento_id = coalesce(agenda_evento_id, v_ev.id), pt_id = coalesce(pt_id, v_ev.pt_id) where id = v_pres.id;
    end if;
    insert into public.checkin_tentativas (posto_id, ok) values (p_posto, true);
    return jsonb_build_object('estado', 'ok', 'tipo', 'treino', 'hora', to_char(v_ev.hora_inicio, 'HH24:MI'), 'repetido', v_repetido);
  elsif v_aula.inscricao_id is not null then
    if not public.mensalidade_em_dia(p_cliente, v_aula.servico_id, v_hoje) then
      insert into public.checkin_tentativas (posto_id, ok, cliente_id, servico_id, motivo) values (p_posto, true, p_cliente, v_aula.servico_id, 'sem_mensalidade');
      return public.resposta_sem_mensalidade(p_estudio, p_cliente, v_aula.servico_id, 'aula', v_aula.hora_inicio);
    end if;
    v_repetido := v_aula.checkin_em is not null;
    update public.aulas_inscricoes set estado = 'Presente', checkin_em = coalesce(checkin_em, now()), atualizado_em = now() where id = v_aula.inscricao_id;
    insert into public.checkin_tentativas (posto_id, ok) values (p_posto, true);
    return jsonb_build_object('estado', 'ok', 'tipo', 'aula', 'hora', to_char(v_aula.hora_inicio, 'HH24:MI'), 'repetido', v_repetido);
  end if;
  -- Sem treino nem aula agora. Quem chama decide o que registar.
  return jsonb_build_object('estado', 'recusado');
end;
$function$;

revoke all on function public.checkin_do_cliente(uuid, smallint, uuid) from public, anon, authenticated;
grant execute on function public.checkin_do_cliente(uuid, smallint, uuid) to service_role;

-- 2) O teclado do tablet: igual ao que era, agora a usar a parte comum.
create or replace function public.registar_checkin(p_token text, p_numero text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_posto public.checkin_postos%rowtype;
  v_digitos text := regexp_replace(coalesce(p_numero, ''), '\D', '', 'g');
  v_cliente uuid; v_n int; v_r jsonb;
begin
  select * into v_posto from public.checkin_postos where token = p_token and revogado_em is null;
  if not found then return jsonb_build_object('estado', 'posto_invalido'); end if;
  select count(*) into v_n from public.checkin_tentativas t
   where t.posto_id = v_posto.id and not t.ok and t.criado_em > now() - interval '1 minute'
     and t.criado_em > coalesce((select max(criado_em) from public.checkin_tentativas s where s.posto_id = v_posto.id and s.ok), '-infinity');
  if v_n >= 5 then return jsonb_build_object('estado', 'bloqueado'); end if;
  delete from public.checkin_tentativas where criado_em < now() - interval '2 days';
  if length(v_digitos) between 1 and 10 then
    select count(*), min(c.id::text)::uuid into v_n, v_cliente from public.clientes c
     where c.estudio_id = v_posto.estudio_id and regexp_replace(coalesce(c.numero_socio, ''), '\D', '', 'g') = v_digitos;
    if v_n <> 1 then v_cliente := null; end if;
  end if;
  if v_cliente is not null then
    v_r := public.checkin_do_cliente(v_posto.id, v_posto.estudio_id, v_cliente);
    if v_r->>'estado' <> 'recusado' then return v_r; end if;
  end if;
  insert into public.checkin_tentativas (posto_id, ok) values (v_posto.id, false);
  return jsonb_build_object('estado', 'recusado');
end;
$function$;

-- 3) Presença pela app: o código lido no QR tem de ser de um tablet do
--    estúdio do cliente e da janela de 30 s em que o pedido foi feito
--    (aceita até 1 min antes e 30 s depois, por causa do relógio do
--    tablet). Um pedido com mais de 5 minutos já não conta.
--    Só a gestão (chave de serviço) a pode chamar.
create or replace function public.registar_checkin_app(p_cliente uuid, p_codigo text, p_quando timestamptz)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_estudio smallint;
  v_posto uuid;
  v_janela bigint := floor(extract(epoch from p_quando) / 30)::bigint;
begin
  if p_codigo is null or p_codigo !~ '^[0-9a-f]{12}$' then return jsonb_build_object('estado', 'codigo_invalido'); end if;
  if p_quando < now() - interval '5 minutes' or p_quando > now() + interval '1 minute' then
    return jsonb_build_object('estado', 'atrasado');
  end if;
  select c.estudio_id into v_estudio from public.clientes c where c.id = p_cliente;
  if v_estudio is null then return jsonb_build_object('estado', 'recusado'); end if;
  select p.id into v_posto from public.checkin_postos p, generate_series(-2, 1) k
   where p.estudio_id = v_estudio and p.revogado_em is null
     and left(encode(sha256(convert_to(p.token || ':' || (v_janela + k)::text, 'UTF8')), 'hex'), 12) = p_codigo
   limit 1;
  if v_posto is null then return jsonb_build_object('estado', 'codigo_invalido'); end if;
  return public.checkin_do_cliente(v_posto, v_estudio, p_cliente);
end;
$function$;

revoke all on function public.registar_checkin_app(uuid, text, timestamptz) from public, anon, authenticated;
grant execute on function public.registar_checkin_app(uuid, text, timestamptz) to service_role;

-- 4) O pedido fica registado na gestão como os outros.
alter table public.app_clientes_pedidos drop constraint if exists app_clientes_pedidos_tipo_check;
alter table public.app_clientes_pedidos add constraint app_clientes_pedidos_tipo_check check (tipo in (
  'inscrever_aula', 'cancelar_aula', 'desmarcar_treino',
  'lista_espera', 'sair_lista_espera', 'responder_aviso', 'interesse_servico', 'voucher', 'checkin'
));
