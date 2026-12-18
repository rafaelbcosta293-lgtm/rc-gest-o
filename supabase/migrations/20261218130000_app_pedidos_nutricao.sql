-- Pedidos de nutrição vindos da app do cliente (marcar, desmarcar e
-- confirmar na véspera) ficam registados como os outros.
alter table public.app_clientes_pedidos drop constraint if exists app_clientes_pedidos_tipo_check;
alter table public.app_clientes_pedidos add constraint app_clientes_pedidos_tipo_check check (tipo in (
  'inscrever_aula', 'cancelar_aula', 'desmarcar_treino', 'lista_espera', 'sair_lista_espera',
  'responder_aviso', 'interesse_servico', 'voucher', 'checkin',
  'marcar_nutricao', 'desmarcar_nutricao', 'confirmar_nutricao'
));
