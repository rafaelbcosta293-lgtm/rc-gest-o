-- Quando um pagamento (ou uma venda) é anulado, o pedido de fatura que
-- ainda está por validar é rejeitado sozinho, para não aparecer na
-- Faturação nem sair uma fatura de um pagamento que não existe
-- (pedido do Rafael, 23 dez 2026). Uma fatura já emitida não se mexe:
-- essa precisa de nota de crédito no ZS Go.
create or replace function public.rejeitar_fatura_de_anulado()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.anulado_em is null or old.anulado_em is not null then
    return new;
  end if;
  update public.pedidos_fatura
     set estado = 'rejeitada',
         motivo_rejeicao = 'Pagamento anulado' || coalesce(': ' || nullif(trim(new.motivo_anulacao), ''), ''),
         resolvido_por = new.anulado_por,
         resolvido_em = now(),
         atualizado_em = now()
   where estado in ('pendente', 'erro')
     and (case when tg_table_name = 'pagamentos' then pagamento_id else receita_id end) = new.id;
  return new;
end;
$$;

revoke all on function public.rejeitar_fatura_de_anulado() from public, anon, authenticated;

drop trigger if exists rejeitar_fatura_de_anulado on public.pagamentos;
create trigger rejeitar_fatura_de_anulado
  after update of anulado_em on public.pagamentos
  for each row execute function public.rejeitar_fatura_de_anulado();

drop trigger if exists rejeitar_fatura_de_anulado on public.receitas_outras;
create trigger rejeitar_fatura_de_anulado
  after update of anulado_em on public.receitas_outras
  for each row execute function public.rejeitar_fatura_de_anulado();
