-- Eventos do estúdio no calendário anual da Administração (jantar de
-- Natal, aniversário do estúdio, …). Só aparecem no mapa do ano: não
-- fecham o estúdio nem mexem na Agenda.
create table if not exists public.eventos_estudio (
  id uuid primary key default gen_random_uuid(),
  estudio_id smallint not null references public.estudios(id) on delete cascade,
  data date not null,
  titulo text not null check (char_length(titulo) between 1 and 120),
  criado_em timestamptz not null default now(),
  unique (estudio_id, data, titulo)
);
create index if not exists eventos_estudio_estudio_data on public.eventos_estudio (estudio_id, data);

alter table public.eventos_estudio enable row level security;

create policy ver_eventos_estudio on public.eventos_estudio for select to authenticated
  using ((select tenho_estudio(estudio_id)));
create policy criar_eventos_estudio on public.eventos_estudio for insert to authenticated
  with check ((select e_gestao()) and (select tenho_estudio(estudio_id)));
create policy apagar_eventos_estudio on public.eventos_estudio for delete to authenticated
  using ((select e_gestao()) and (select tenho_estudio(estudio_id)));
