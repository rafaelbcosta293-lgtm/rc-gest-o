-- Pedidos de voucher de oferta vindos da app do cliente: ficam "em análise"
-- na faixa violeta até a equipa registar a venda ou recusar.
alter table public.app_clientes_pedidos drop constraint if exists app_clientes_pedidos_tipo_check;
alter table public.app_clientes_pedidos add constraint app_clientes_pedidos_tipo_check check (tipo in (
  'inscrever_aula', 'cancelar_aula', 'desmarcar_treino',
  'lista_espera', 'sair_lista_espera', 'responder_aviso', 'interesse_servico', 'voucher'
));
