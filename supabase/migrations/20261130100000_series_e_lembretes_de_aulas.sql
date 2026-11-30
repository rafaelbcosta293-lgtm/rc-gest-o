-- 1) Séries da Agenda: até onde já se geraram ocorrências. O cron
--    deixa de recriar o que alguém apagou no fim de uma série (só gera
--    datas depois desta).
alter table public.agenda_series add column if not exists gerada_ate date;

update public.agenda_series s
set gerada_ate = (select max(e.data) from public.agenda_eventos e where e.serie_id = s.id)
where s.gerada_ate is null;

-- 2) Lembrete SMS também para quem está inscrito numa aula de grupo.
alter table public.aulas_inscricoes
  add column if not exists lembrete_enviado boolean not null default false,
  add column if not exists lembrete_enviado_em timestamptz;

-- 3) Treinos em simultâneo (dupla, trio) que o cron foi repetindo sem os
--    clientes: cada um volta a ter as pessoas da última ocorrência da
--    série que as tinha. Ficam de fora os que foram recriados em bloco
--    depois de alguém apagar a série (esses são para apagar, não para
--    preencher).
with fantasmas as (
  select e.id, e.serie_id, e.estudio_id, e.servico_id, e.tipo, e.data, e.hora_inicio, e.duracao_min, e.nota, e.criado_por
  from public.agenda_eventos e
  join public.agenda_series s on s.id = e.serie_id
  where e.tipo = 'Treino'
    and e.cliente_id is null
    and e.titulo is null
    and e.lead_id is null
    and s.cliente_id is null
    and e.data >= current_date
    and (select count(*) from public.agenda_eventos x where x.serie_id = e.serie_id and x.criado_em = e.criado_em) = 1
),
participantes as (
  select distinct f.id as fantasma_id, x.cliente_id
  from fantasmas f
  join public.agenda_eventos x
    on x.serie_id = f.serie_id
   and x.cliente_id is not null
   and x.data = (
     select max(y.data) from public.agenda_eventos y where y.serie_id = f.serie_id and y.cliente_id is not null
   )
),
numerados as (
  select p.fantasma_id, p.cliente_id,
    row_number() over (partition by p.fantasma_id order by p.cliente_id) as ordem,
    count(*) over (partition by p.fantasma_id) as total
  from participantes p
),
grupos as (
  select f.id as fantasma_id, gen_random_uuid() as grupo_id from fantasmas f
),
primeiro as (
  update public.agenda_eventos e
  set cliente_id = n.cliente_id,
      grupo_id = case when n.total > 1 then g.grupo_id else null end
  from numerados n
  join grupos g on g.fantasma_id = n.fantasma_id
  where e.id = n.fantasma_id and n.ordem = 1
  returning e.id
)
insert into public.agenda_eventos (estudio_id, servico_id, cliente_id, tipo, data, hora_inicio, duracao_min, serie_id, grupo_id, nota, criado_por)
select f.estudio_id, f.servico_id, n.cliente_id, f.tipo, f.data, f.hora_inicio, f.duracao_min, f.serie_id, g.grupo_id, f.nota, f.criado_por
from numerados n
join fantasmas f on f.id = n.fantasma_id
join grupos g on g.fantasma_id = n.fantasma_id
where n.ordem > 1;
