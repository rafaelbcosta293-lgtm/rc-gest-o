-- Equipa (pedido do Rafael, 21 dez 2026): faltas justificadas e
-- injustificadas, documentos e foto de cada pessoa. Dados de recursos
-- humanos: só a Administração (papel admin) lê e escreve.

-- Foto da ficha (caminho no balde privado "equipa").
alter table public.perfis add column if not exists foto_caminho text;

create table public.equipa_documentos (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid not null references public.perfis(id) on delete cascade,
  nome text not null check (length(trim(nome)) between 1 and 120),
  categoria text not null check (categoria in ('Contrato', 'Identificação', 'Certificado', 'Justificação de falta', 'Outro')),
  caminho text not null unique,
  tamanho integer not null check (tamanho > 0),
  tipo_mime text,
  criado_em timestamptz not null default now(),
  criado_por uuid references public.perfis(id) on delete set null
);
create index equipa_documentos_perfil on public.equipa_documentos (perfil_id, criado_em desc);
alter table public.equipa_documentos enable row level security;
create policy equipa_documentos_admin on public.equipa_documentos for all to authenticated
  using ((select public.e_admin())) with check ((select public.e_admin()));

create table public.equipa_faltas (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid not null references public.perfis(id) on delete cascade,
  inicio date not null,
  fim date not null,
  justificada boolean not null,
  motivo text check (motivo is null or motivo in ('Doença', 'Assistência à família', 'Consulta médica', 'Formação', 'Outro')),
  nota text check (nota is null or length(nota) <= 300),
  dias_uteis integer not null check (dias_uteis >= 0),
  documento_id uuid references public.equipa_documentos(id) on delete set null,
  criado_em timestamptz not null default now(),
  criado_por uuid references public.perfis(id) on delete set null,
  check (fim >= inicio and fim - inicio <= 366),
  check (justificada or motivo is null)
);
create index equipa_faltas_perfil on public.equipa_faltas (perfil_id, inicio desc);
create index equipa_faltas_documento on public.equipa_faltas (documento_id);
alter table public.equipa_faltas enable row level security;
create policy equipa_faltas_admin on public.equipa_faltas for all to authenticated
  using ((select public.e_admin())) with check ((select public.e_admin()));

-- Balde privado para fotos e documentos: até 10 MB por ficheiro.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'equipa', 'equipa', false, 10485760,
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf',
    'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do nothing;

create policy equipa_ficheiros_ler on storage.objects for select to authenticated
  using (bucket_id = 'equipa' and (select public.e_admin()));
create policy equipa_ficheiros_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'equipa' and (select public.e_admin()));
create policy equipa_ficheiros_atualizar on storage.objects for update to authenticated
  using (bucket_id = 'equipa' and (select public.e_admin())) with check (bucket_id = 'equipa' and (select public.e_admin()));
create policy equipa_ficheiros_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'equipa' and (select public.e_admin()));
