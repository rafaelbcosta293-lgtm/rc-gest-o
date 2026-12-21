# Agentes diários e skills

Detalhe das funcionalidades. Ler só quando se trabalha nesta parte.

## Agentes diários

Três tarefas agendadas que só leem dados e falam com o Rafael em tom de
assistente pessoal. As duas primeiras correm de segunda a sábado:

- 7:57, ponto da situação dos dois estúdios.
- 8:14, leads a tratar, com mensagens prontas para a equipa.
- Segundas às 8:41, retenção: clientes em risco de sair e a quem ligar nessa
  semana. Nunca fala de dinheiro nas mensagens; os pagamentos tratam-se
  pessoalmente.

Estão presas à conversa onde foram criadas, porque uma tarefa criada por uma
sessão não leva a ligação ao Supabase para conversas novas. Para terem
notificação no telemóvel, tem de ser o Rafael a criá-las na app do Claude com
a ligação ao Supabase escolhida. Os agentes preparam; quem envia mensagens é a
equipa.

## Skills instaladas no projeto

Em `.claude/skills/`: UI UX Pro Max, Stop Slop
(textos sem tiques de IA) e Apple Design (de Emil Kowalski, licença MIT,
instalada a 17 de dezembro de 2026 a pedido do Rafael): o modo da Apple de
fazer interfaces e movimento, passado para a web (resposta ao toque logo
ao carregar, molas em vez de animações de duração fixa, arrastar 1:1,
tipografia e materiais translúcidos). Encaixa na linha visual próxima do
iOS: usar como referência para movimento e toque nas duas apps. A UI UX Pro Max dá sugestões genéricas: serve de
lista de verificação, não substitui o estilo já definido. As listas da Stop
Slop estão em inglês.

A 21 de dezembro de 2026, para gastar menos em cada sessão, o Rafael
mandou retirar as que vinham com a UI UX Pro Max e não se usavam:
banner-design, brand, design, design-system, slides e ui-styling.

Ficaram de fora, por decisão de 10 de dezembro de 2026: Claude-Mem (guarda a
memória na máquina, que nas sessões na nuvem é apagada; este ficheiro faz esse
papel), Argent (a app é web e já se testa num browser) e Superpowers (opcional,
para uma funcionalidade grande).
