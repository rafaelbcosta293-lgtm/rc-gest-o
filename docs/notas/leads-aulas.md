# Leads e aulas de grupo

Detalhe das funcionalidades. Ler só quando se trabalha nesta parte.

## Recomendações (24 de dezembro de 2026)

- Os últimos clientes do Rafael vieram por recomendação. Ecrã na
  Coordenação (`app/painel/coordenacao/recomendacoes`, regras em
  `lib/data/recomendacoes.ts`): clientes ativos há 60 dias ou mais, com 4
  ou mais treinos em 30 dias, e sem pedido nos últimos 90.
- "Já pedi" e "Não pedir a esta pessoa" ficam em `activities` (tipo
  WhatsApp, `metadados.recomendacao` = 'pedida' ou 'nao_pedir').
- "Deu um contacto" cria uma lead quente "Member-get-member" para contactar
  hoje, com quem recomendou na nota. Exige confirmar que a pessoa sabe.
- Nada é enviado sozinho: a mensagem abre no WhatsApp de quem carrega.

## Leads e Aulas de grupo mais compactas (19 de dezembro de 2026)

- Pedido do Rafael: a página das Leads "mais compacta e mais visual". Os
  números do dia e o custo por lead ficam numa faixa fina
  (`FaixaNumeros` em `app/painel/[estudio]/leads/ResumoLeads.tsx`); o
  funil dos últimos 90 dias é um funil de barras ao centro, e ao lado
  "Agora" mostra quantas leads há em cada estado. No quadro (colunas) os
  cartões são pequenos: ponto da temperatura, origem e as datas do
  próximo contacto e da experimental com ícone. Ganhas e Perdidas mostram
  só as 8 mais recentes, o resto está na Lista.
- **Lista de leads** (`/leads/lista`, botão "Lista"): todas as leads numa
  tabela tipo Excel, com pesquisa, filtros, ordenar por coluna, número de
  contactos, último contacto e resultado, e exportar CSV.
- Pedido do Rafael: as Aulas de grupo "mais resumidas, com os botões
  certos". A página de cada serviço e a pasta Aulas de grupo têm
  separadores: Semana (o mapa), Clientes (só na página de um serviço, com
  os em atraso e sem aulas) e Horário (horário semanal e reservas pela
  app). Os números ficam numa faixa fina; os que pedem atenção levam aos
  Clientes. "+ Aula" (avulsa, no telemóvel) e "+ Ao horário" abrem uma
  janela (`?nova=aula` / `?nova=horario`, `JanelaRota.tsx`).

## Leads do dia (16 de dezembro de 2026)

- Ecrã na Coordenação (`app/painel/coordenacao/leads-do-dia`, regras em
  `lib/data/leadsDoDia.ts`): as mesmas regras do agente das 8:14, viradas
  para a coordenadora agir. Cada lead tem mensagem pronta, "Passar a…" (cria
  uma tarefa para hoje do instrutor, `origem = 'leads-do-dia'`,
  `origem_id = '<lead>:<dia>'`) e "Feito" (regista o contacto na lead e
  limpa o próximo contacto que era para hoje). Uma lead contactada hoje sai
  de "Por fazer" e vai para "Feitas hoje".
- Se as regras do agente das 8:14 mudarem, mudar também `acaoDaLead`, para
  o relatório do Rafael e o ecrã da Carolina dizerem o mesmo.
