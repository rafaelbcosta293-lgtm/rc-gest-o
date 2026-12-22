# SMS

Detalhe das funcionalidades. Ler só quando se trabalha nesta parte.

## SMS

- Saem de um telemóvel em cada estúdio. Fila `public.sms_avulsos`, processada
  de minuto a minuto.
- Os lembretes de treinos, avaliações, experimentais e aulas correm pelos
  crons do `vercel.json`: saem na véspera (ao sábado, os de segunda). A
  passagem das 10h também avisa o que ficou por avisar para hoje, com
  "hoje" no texto, se faltar pelo menos uma hora.
- Ao marcar, mudar o dia/hora ou reativar na Agenda uma marcação para hoje ou
  para o próximo dia de lembretes, o lembrete sai logo (entre as 8:00 e as
  21:30, nunca ao domingo). Mudar só a duração não apaga a marca de
  "lembrete enviado"; mudar o dia ou a hora de início apaga.
- Numa Sessão experimental o contacto vem do próprio evento (`titulo` e
  `telefone`), porque a pessoa ainda não é cliente.

## Mensagens em cada estúdio (22 dez 2026)

- O acompanhamento diário dos lembretes saiu da Administração: cada estúdio
  tem Alertas → Mensagens (`app/painel/[estudio]/mensagens`), para ser
  tarefa dos instrutores e não do Rafael. A página lista pessoa a pessoa as
  mensagens que não saíram (`lib/data/estadoMensagens.ts`): "Sem número
  válido" (sempre, com ligação à ficha) e, depois da passagem das 10:00 (ou
  ao domingo), "Não saiu" para as que tinham número. Antes das 10:00 as
  outras estão só à espera e não contam. Os parabéns de aniversário de hoje
  também entram (mesmos critérios de `lib/data/aniversariosSms.ts`; contam
  como "Não saiu" depois das 9:20 UTC, a hora do envio da manhã). O botão
  Reenviar trata dos dois. O número ao lado de Mensagens no menu é a mesma
  conta. A faixa vermelha de telemóvel offline leva lá.
- O reenvio (`reenviarLembretesDoEstudio`) confirma que quem carrega tem
  acesso ao estúdio antes de usar a chave interna.
- As contas pessoais dos instrutores só veem a página se tiverem o módulo
  "Mensagens" dado em Administração → Acessos → Contas.
- A Administração fica com "Textos SMS": o texto das mensagens, o SMS de
  teste, o SMS com o nº de cliente e um resumo de cada estúdio com ligação.

- Mensagens (22 dez 2026): os parabéns de aniversário também aparecem na
  página Mensagens de cada estúdio. "Reenviar" só envia parabéns depois do
  envio da manhã (9:10 UTC); antes disso ficam "à espera". Um lembrete só
  conta como "Não saiu" depois das 10:10 UTC (a hora do envio na
  vercel.json, 11:10 em Lisboa no verão). O número do menu lê só o id e a
  data de nascimento de todos os clientes, e o nome e telefone de quem
  faz anos hoje.
