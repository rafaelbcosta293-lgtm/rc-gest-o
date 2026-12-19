-- Fixa o search_path de duas funções que o aviso de segurança do Supabase
-- assinalou ("Function Search Path Mutable"). Usam só tabelas de public.
alter function public.resumo_presencas(integer, integer) set search_path = public;
alter function public.atualizar_clientes_sem_agendamento() set search_path = public;
