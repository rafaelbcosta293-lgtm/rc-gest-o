# Leads e aulas de grupo

Detalhe das funcionalidades. Ler só quando se trabalha nesta parte.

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

## Como se fala com as leads

- Sempre na 3.ª pessoa, por "você" implícito (decisão do Rafael, 24 dez
  2026): "Diga-nos", "consigo", "lhe ligamos". Nunca "tu"/"teu". As
  mensagens prontas (`lib/data/leadsDoDia.ts`, `ContactoRapido.tsx`) e os
  lembretes por SMS já seguem isto.

## Resumo na Administração (pedido de 30 dez 2026)

- O resumo da manhã e o acompanhamento das leads passaram das tarefas
  agendadas do Claude Code para o topo da Visão geral da Administração
  (`app/painel/admin/ResumoDaManha.tsx`, contas em `lib/data/resumoDoDia.ts`):
  o que precisa do Rafael hoje, os estúdios hoje, o que acompanhar, e as
  leads tratadas ontem/hoje, por tratar, as 3 mais importantes e as
  esquecidas há mais de 30 dias. A coordenadora continua a trabalhar na
  Coordenação (Leads do dia usa as mesmas regras).
