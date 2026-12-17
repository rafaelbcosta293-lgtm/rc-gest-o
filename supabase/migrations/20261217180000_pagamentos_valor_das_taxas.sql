-- Inscrição, seguro e reativação passam a ser escolhidos como qualquer
-- outro serviço no registo do pagamento, cada um com o seu valor (e o seu
-- desconto). O valor de cada taxa fica guardado no próprio pagamento e o
-- "valor" passa a ser o total recebido — assim, num pagamento em
-- numerário, a inscrição e o seguro entram na caixa.
--
-- Pagamentos antigos ficam com estas colunas vazias: neles o "valor" era
-- só a mensalidade e as taxas ficavam só marcadas (inclui_*).

alter table public.pagamentos
  add column if not exists valor_inscricao numeric(8,2) check (valor_inscricao >= 0),
  add column if not exists valor_seguro numeric(8,2) check (valor_seguro >= 0),
  add column if not exists valor_reativacao numeric(8,2) check (valor_reativacao >= 0);

-- O que é mensalidade dentro do total (MRR, último valor pago): o total
-- sem as taxas.
alter table public.pagamentos
  add column if not exists valor_mensalidade numeric(8,2)
  generated always as (
    valor - coalesce(valor_inscricao, 0) - coalesce(valor_seguro, 0) - coalesce(valor_reativacao, 0)
  ) stored;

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
    voucher_oferecido_por,
    valor_inscricao,
    valor_seguro,
    valor_reativacao,
    valor_mensalidade
   from public.pagamentos
  where anulado_em is null;

-- O "último valor" de um cliente é o da mensalidade, sem as taxas.
create or replace view public.v_resumo_pagamentos_cliente with (security_invoker = true) as
 select distinct on (p.cliente_id) p.cliente_id,
    c.estudio_id,
    p.data_pagamento as ultimo_pagamento,
    p.valido_ate as ultimo_valido_ate,
    p.valor_mensalidade as ultimo_valor,
    max(p.valido_ate) over (partition by p.cliente_id) as validade_maxima
   from public.pagamentos p
     join public.clientes c on c.id = p.cliente_id
  where p.anulado_em is null and p.mensalidade and p.servico_id = 1
  order by p.cliente_id, p.data_pagamento desc, p.criado_em desc;
