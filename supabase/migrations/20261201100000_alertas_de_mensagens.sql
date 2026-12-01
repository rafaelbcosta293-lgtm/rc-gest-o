-- Alertas "Nova mensagem no Messenger / Instagram": o webhook da Meta já
-- os tentava criar, mas a chave da regra não existia em alert_rules e a
-- base de dados recusava a linha. Com as regras criadas passam a
-- aparecer (um em aberto de cada vez por rede e por estúdio).
insert into public.alert_rules (chave, nome, descricao, severidade_base, ativo) values
  ('mensagem_messenger', 'Nova mensagem no Messenger',
   'Chegou uma mensagem nova à página do Facebook. Fica aberto até alguém o resolver.', 'Atenção', true),
  ('mensagem_instagram', 'Nova mensagem no Instagram',
   'Chegou uma mensagem nova ao Instagram. Fica aberto até alguém o resolver.', 'Atenção', true)
on conflict (chave) do nothing;
