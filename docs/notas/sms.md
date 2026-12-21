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
