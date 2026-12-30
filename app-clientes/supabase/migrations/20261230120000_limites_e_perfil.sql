-- Limites de reservas e perfil do cliente (30 dez 2026).
-- limites: por serviço, vezes por semana do plano, limite e aulas marcadas
--   por mês e aulas marcadas por semana (segunda-feira). A app avisa antes
--   de reservar; quem recusa acima do limite do mês é a gestão.
-- perfil: idade e mensalidades em vigor, para a página Eu.
alter table public.contas add column if not exists limites jsonb not null default '[]'::jsonb;
alter table public.contas add column if not exists perfil jsonb not null default '{}'::jsonb;

create or replace function public.sync_guardar_extra(p_token text, p_dados jsonb)
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
declare v_n int;
begin
  perform privado.exigir_token(p_token);
  update public.contas c
     set limites = case when jsonb_typeof(d->'limites') = 'array' then d->'limites' else '[]'::jsonb end,
         perfil = case when jsonb_typeof(d->'perfil') = 'object' then d->'perfil' else '{}'::jsonb end
    from jsonb_array_elements(case when jsonb_typeof(p_dados) = 'array' then p_dados else '[]'::jsonb end) d
   where c.id = (d->>'conta_id')::uuid;
  get diagnostics v_n = row_count;
  return v_n;
end $function$;

revoke all on function public.sync_guardar_extra(text, jsonb) from public;
grant execute on function public.sync_guardar_extra(text, jsonb) to anon, service_role;
