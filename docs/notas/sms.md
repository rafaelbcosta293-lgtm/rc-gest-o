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
  outras estão só à espera e não contam. O número ao lado de Mensagens no
  menu é a mesma conta. A faixa vermelha de telemóvel offline leva lá.
- O reenvio (`reenviarLembretesDoEstudio`) confirma que quem carrega tem
  acesso ao estúdio antes de usar a chave interna.
- As contas pessoais dos instrutores só veem a página se tiverem o módulo
  "Mensagens" dado em Administração → Acessos → Contas.
- A Administração fica com "Textos SMS": o texto das mensagens, o SMS de
  teste, o SMS com o nº de cliente e um resumo de cada estúdio com ligação.
