-- rc-gestao — bucket PRIVADO para o arquivo mensal em PDF (substitui o Vercel Blob).
-- Sem políticas RLS: só a chave secreta do servidor (service role) lê/escreve.
-- PDFs com nomes, horas e pagamentos: nunca público. Limite 10 MB por ficheiro.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('arquivo', 'arquivo', false, 10485760, array['application/pdf'])
on conflict (id) do nothing;
