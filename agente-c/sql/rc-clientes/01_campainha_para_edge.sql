-- rc-clientes (wmroyttflesppzgcbizd) — a "campainha" (gatilho privado.avisar_gestao, em
-- public.pedidos e public.registos_plano) lê o endereço do segredo do Vault 'gestao_aviso_url'
-- e o segredo 'gestao_aviso_segredo'. Nada mais muda nesta BD.
--
-- (A) A app de gestão mudou de endereço (Fase 1):
--   select vault.update_secret((select id from vault.secrets where name = 'gestao_aviso_url'),
--                              '<novo-endereço-da-gestão>/api/app-clientes/aviso');
--
-- (B) Fase 2 — a campainha toca diretamente na Edge Function da gestão (o segredo
--     'gestao_aviso_segredo' continua o mesmo; a função aceita APP_CLIENTES_AVISO_SECRET):
select vault.update_secret(
  (select id from vault.secrets where name = 'gestao_aviso_url'),
  'https://ttlrwfdxslbuhaaxwhev.supabase.co/functions/v1/tarefas-rc?tarefa=app-clientes-aviso');
-- O isolamento mantém-se: esta BD continua a conhecer só um endereço e um segredo que
-- apenas pedem "sincroniza agora" — nenhuma chave da gestão passa para aqui.
--
-- A Edge Function "notificar" (push) já é do Supabase e não depende da Vercel, EXCETO no
-- "subject" VAPID 'https://rc-clientes.vercel.app' (supabase/functions/notificar/index.ts):
-- é só um identificador de contacto, as notificações continuam a funcionar; trocar
-- pelo domínio novo quando existir.
