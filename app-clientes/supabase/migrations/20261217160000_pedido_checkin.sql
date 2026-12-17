-- Presença por QR: o cliente lê com a app o QR do tablet do estúdio e a
-- app cria um pedido "checkin" com o código lido. Quem confirma o código e
-- regista a presença é a gestão (mesmas regras do teclado do tablet).
alter table public.pedidos drop constraint if exists pedidos_tipo_check;
alter table public.pedidos add constraint pedidos_tipo_check check (tipo in (
  'inscrever_aula', 'cancelar_aula', 'desmarcar_treino',
  'lista_espera', 'sair_lista_espera', 'responder_aviso', 'interesse_servico', 'voucher', 'checkin'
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
