-- Tipos de aviso do fecho de caixa que faltavam: sem eles o aviso
-- "reaberto" (desde 18/12) nunca chegava à gestão, e o novo aviso de
-- fecho feito com atraso (24/12) também não chegaria.
insert into public.alert_rules (chave, nome, descricao, severidade_base, ativo, limites) values
  ('fecho_caixa_reaberto', 'Fecho de caixa reaberto', 'Alguém reabriu o fecho de caixa do dia para o corrigir.', 'Info', true, '{}'),
  ('fecho_caixa_atrasado', 'Fecho de caixa feito com atraso', 'Um dia ficou sem fecho e o fecho foi feito depois.', 'Info', true, '{}')
on conflict (chave) do nothing;
