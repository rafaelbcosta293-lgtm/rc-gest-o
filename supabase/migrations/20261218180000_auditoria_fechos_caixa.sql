-- Reabrir o fecho de caixa do dia apaga-o (só o de hoje, até à
-- meia-noite). Fica no registo de auditoria quem apagou e os valores
-- que tinha, como nos pagamentos.
drop trigger if exists trg_auditoria_fechos_caixa on public.fechos_caixa;
create trigger trg_auditoria_fechos_caixa
  after delete on public.fechos_caixa
  for each row execute function public.registar_auditoria();
