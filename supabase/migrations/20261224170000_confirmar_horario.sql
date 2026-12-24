-- Confirmação do horário pelos instrutores (pedido do Rafael, 24 dez 2026):
-- quando a coordenação lança ou muda a escala de uma semana, cada instrutor
-- confirma que viu o seu horário ou diz o que está errado. A coordenação vê
-- quem já confirmou; um erro indicado chega também como aviso à gestão.
alter table public.avisos_horario
  add column if not exists confirmado_em timestamptz,
  add column if not exists problema text check (problema is null or length(problema) <= 500),
  add column if not exists problema_em timestamptz;

insert into public.alert_rules (chave, nome, descricao, severidade_base, ativo, limites) values
  ('horario_com_erro', 'Horário com erro', 'Um instrutor indicou um erro no horário lançado pela coordenação.', 'Atenção', true, '{}')
on conflict (chave) do nothing;
