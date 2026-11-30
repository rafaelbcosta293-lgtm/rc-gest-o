-- Os alertas "pagamento anulado" e "fecho de caixa com diferença" nunca
-- chegaram a ser criados: a chave da regra não existia em alert_rules e
-- a base de dados recusava a linha (a app não mostrava o erro). Ficam
-- aqui as regras, para esses avisos à gestão passarem a existir — o de
-- pagamento anulado serve também para os vouchers anulados.
insert into public.alert_rules (chave, nome, descricao, severidade_base, ativo) values
  ('pagamento_anulado', 'Pagamento ou voucher anulado',
   'Alguém anulou um pagamento de um cliente ou um voucher já vendido. Só a gestão vê.', 'Crítico', true),
  ('fecho_caixa_diferenca', 'Fecho de caixa com diferença',
   'O valor contado na caixa não coincide com o esperado. Só a gestão vê.', 'Crítico', true)
on conflict (chave) do nothing;
