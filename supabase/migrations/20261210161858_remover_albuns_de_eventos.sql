-- O álbum de fotos de eventos não ficou na app (o dono preferiu um
-- serviço à parte). As duas tabelas estavam vazias e sem uso no código.
-- Tinham sido criadas pela migração "albuns_de_eventos" (7 dez 2026),
-- aplicada só na base de dados, sem ficheiro neste repositório.
drop table if exists public.albuns_fotos;
drop table if exists public.albuns;
