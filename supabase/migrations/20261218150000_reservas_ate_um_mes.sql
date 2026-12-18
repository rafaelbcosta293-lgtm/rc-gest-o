-- Aulas de grupo: as reservas pela app podem abrir até 1 mês antes
-- (744 horas = 31 dias). Antes o máximo era 2 semanas (336 horas).
-- Pedido do Rafael (18 de dezembro de 2026): no Pilates o cliente vê e
-- reserva as aulas de hoje até ao mesmo dia do mês seguinte.
alter table public.servicos drop constraint if exists servicos_reserva_abre_horas_check;
alter table public.servicos add constraint servicos_reserva_abre_horas_check
  check (reserva_abre_horas between 1 and 744);
