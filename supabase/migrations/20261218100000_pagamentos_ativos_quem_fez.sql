-- O fecho de caixa mostra quem recebeu cada pagamento: a vista dos
-- pagamentos ativos passa a ter quem_fez (e servico_id), no fim, para
-- não mudar a ordem das colunas que já existiam.
create or replace view public.pagamentos_ativos
with (security_invoker = true) as
select id, cliente_id, plano_id, valor, metodo, data_pagamento, valido_ate,
       inclui_inscricao, inclui_seguro, inclui_reativacao, nota, registado_por,
       criado_em, anulado_em, anulado_por, motivo_anulacao, desconto, mensalidade,
       voucher, voucher_oferecido_por, valor_inscricao, valor_seguro,
       valor_reativacao, valor_mensalidade, quem_fez, servico_id
from public.pagamentos
where anulado_em is null;
