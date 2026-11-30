-- Sessão experimental numa aula de grupo: uma pessoa que ainda não é
-- cliente ocupa um lugar na aula (conta para a lotação como qualquer
-- inscrito). Fica com o nome e o telemóvel na própria inscrição e, se
-- vier do CRM, ligada à lead.
alter table public.aulas_inscricoes
  add column if not exists convidado_nome text,
  add column if not exists convidado_telefone text,
  add column if not exists lead_id uuid references public.leads (id) on delete set null;

alter table public.aulas_inscricoes alter column cliente_id drop not null;

-- Uma inscrição é sempre de alguém: um cliente ou uma pessoa com nome.
alter table public.aulas_inscricoes
  add constraint aulas_inscricoes_quem_check
  check (cliente_id is not null or nullif(btrim(convidado_nome), '') is not null);

-- Inscreve a pessoa (com a mesma garantia de vaga de inscrever_em_aula).
create or replace function public.inscrever_experimental_em_aula(
  p_aula uuid,
  p_nome text,
  p_telefone text,
  p_lead uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_aula public.aulas%rowtype;
  v_ocupadas int;
  v_id uuid;
begin
  if nullif(btrim(p_nome), '') is null then raise exception 'Falta o nome da pessoa.'; end if;
  select * into v_aula from public.aulas where id = p_aula for update;
  if not found then raise exception 'Aula não encontrada.'; end if;
  if not public.tenho_estudio(v_aula.estudio_id) then raise exception 'Sem acesso a esta aula.'; end if;
  if v_aula.estado <> 'Aberta' then raise exception 'Esta aula foi cancelada.'; end if;

  if p_lead is not null then
    if not exists (select 1 from public.leads l where l.id = p_lead and l.estudio_id = v_aula.estudio_id) then
      raise exception 'Lead não encontrada neste estúdio.';
    end if;
    -- A mesma pessoa já está nesta aula: não ocupa dois lugares.
    select id into v_id from public.aulas_inscricoes
     where aula_id = p_aula and lead_id = p_lead and estado <> 'Cancelada';
    if v_id is not null then return v_id; end if;
  end if;

  select count(*) into v_ocupadas from public.aulas_inscricoes where aula_id = p_aula and estado <> 'Cancelada';
  if v_ocupadas >= v_aula.lotacao then raise exception 'A aula está cheia (% de %).', v_ocupadas, v_aula.lotacao; end if;

  insert into public.aulas_inscricoes (aula_id, cliente_id, convidado_nome, convidado_telefone, lead_id, estado, origem, criado_por)
  values (p_aula, null, btrim(p_nome), nullif(btrim(coalesce(p_telefone, '')), ''), p_lead, 'Inscrito', 'equipa', auth.uid())
  returning id into v_id;
  return v_id;
end
$$;
