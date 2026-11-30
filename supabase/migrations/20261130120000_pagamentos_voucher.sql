-- Vouchers (ofertas): o pagamento continua a ser do plano normal
-- (mensalidade ou pack) — assim as contas por plano e a validade do
-- cliente funcionam como sempre — e leva uma marca "voucher", com quem
-- o ofereceu. É por essa marca que se contam os vouchers à parte.
alter table public.pagamentos
  add column if not exists voucher boolean not null default false,
  add column if not exists voucher_oferecido_por text;

create or replace view public.pagamentos_ativos with (security_invoker = true) as
 select id,
    cliente_id,
    plano_id,
    valor,
    metodo,
    data_pagamento,
    valido_ate,
    inclui_inscricao,
    inclui_seguro,
    inclui_reativacao,
    nota,
    registado_por,
    criado_em,
    anulado_em,
    anulado_por,
    motivo_anulacao,
    desconto,
    mensalidade,
    voucher,
    voucher_oferecido_por
   from pagamentos
  where anulado_em is null;
