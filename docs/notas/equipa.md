# Equipa, férias e fecho

Detalhe das funcionalidades. Ler só quando se trabalha nesta parte.

## Férias e fecho (21 de dezembro de 2026)

- Pedido do Rafael: na Administração, um calendário anual "como no
  Excel": um mês por linha, os dias em colunas, os feriados assinalados
  e poder marcar os dias em que o estúdio fecha. Página
  `app/painel/admin/ferias` (menu Atividade → "Férias e fecho"), regras
  em `lib/data/calendarioAnual.ts`.
- Um estúdio de cada vez (Fátima / Leiria), porque o feriado municipal
  e os dias fechados são por estúdio. Fim de semana a cinzento, feriado
  a dourado, dia fechado a preto, e em cada dia quantas pessoas da
  equipa estão de férias (tracejado = por aprovar). Por baixo, as férias
  de cada pessoa no ano, em dias úteis.
- Disposição (pedido de 21 dez 2026, a partir do Excel dele): os dias da
  semana em cima (a semana começa à segunda, 37 colunas), os meses à
  esquerda e o número do dia em cada quadrado. Férias em cinzento-azulado
  sóbrio com as iniciais da pessoa (uma pessoa) ou o número de pessoas
  (várias); por aprovar com contorno tracejado. Os botões "Férias de"
  mostram toda a equipa ou uma pessoa, com as iniciais ao lado do nome.
- Fechar: tocar nos dias (Shift escolhe um intervalo), escrever o motivo
  e "Fechar o estúdio" (pode fechar também o outro estúdio). Usa a
  mesma tabela `dias_fechados` da Agenda: a Agenda e as Aulas deixam de
  aceitar marcações e o horário semanal não gera aulas nesses dias. O
  que já estava marcado fica; a página diz quantas marcações e aulas
  havia. Os pedidos de férias continuam a aprovar-se na página Férias
  de cada estúdio.
- Eventos do estúdio (pedido de 21 dez 2026: jantar de Natal,
  aniversário do estúdio, …): tabela `eventos_estudio` (estúdio, dia,
  nome; só a gestão grava, RLS como `dias_fechados`). Escolhem-se os dias,
  escreve-se o nome e "Marcar evento" (pode ir também para o outro
  estúdio). Só ficam no mapa do ano, todos na mesma cor lilás (#8e7cc3,
  ponto no canto do dia) e numa lista por baixo; não fecham o estúdio
  nem mexem na Agenda. "Apagar evento" apaga os eventos dos dias
  escolhidos, com confirmação.

## Equipa (fase 4, 21 de dezembro de 2026)

- Pedido do Rafael: 22 dias úteis de férias por ano, por pessoa; faltas
  justificadas e injustificadas em separado; fotos e documentos de cada
  pessoa. Administração → Atividade → "Equipa"
  (`app/painel/admin/equipa`, regras em `lib/data/equipaRH.ts`, dados em
  `lib/data/equipaDados.ts`). Só abre com o email do dono.
- Lista: um cartão por pessoa (sem o admin nem as contas partilhadas dos
  estúdios) com as férias do ano "X de 22" e as faltas. Ficha: foto,
  férias (aprovadas, por aprovar, por marcar), faltas e documentos.
- Faltas em `equipa_faltas` (justificada com motivo, ou injustificada;
  dias úteis contados com os feriados do estúdio principal da pessoa). A
  justificação anexada fica também nos documentos. Entram no PDF mensal
  dos registos dos instrutores.
- Documentos e fotos no balde privado `equipa` (10 MB, imagens, PDF e
  Word), só para o admin; abrem com links que duram 1 hora. Tabela
  `equipa_documentos`; foto em `perfis.foto_caminho` (quadrado de 512 px).
- A página Férias de cada estúdio mostra "X de 22 dias úteis aprovados" e,
  num pedido por aprovar, com quantos dias a pessoa fica.

## Instrutores nos estúdios (23 de dezembro de 2026)

Pedido do Rafael: os instrutores não devem ver as horas nem os pedidos de
férias uns dos outros.

- A conta partilhada de cada estúdio (Fátima, Leiria) já não vê o Registo de
  Horas: sai da pasta "Instrutores" e a página dá "não encontrado"
  (`lib/data/acessoHoras.ts`). Cada instrutor regista as suas horas com a
  conta pessoal, onde só vê as suas. A gestão vê todas, como antes.
- Escalas: só para ver. Na conta pessoal, cada instrutor vê só a sua
  escala; a conta do estúdio e a gestão veem a equipa toda.
- Confirmação do horário (pedido de 24/12/2026, "para garantirmos que
  toda a gente viu o horário"): quando a coordenação guarda uma semana com
  mudanças, cada pessoa da equipa desse estúdio (menos quem guardou e as
  contas partilhadas) fica com a faixa dourada "Ver e confirmar" em todas
  as páginas. A faixa só sai quando a pessoa carrega em "Confirmo que vi"
  ou em "Há um erro" (escreve o que está errado) nos Horários. O erro vai
  para os Alertas da gestão (`horario_com_erro`, Atenção). Guardar a semana
  outra vez com mudanças volta a pedir a confirmação a todos. Na
  Coordenação, por cima da grelha, "Confirmações · X de Y" com um nome por
  pessoa: verde = confirmou, dourado = falta, vermelho = erro (com o texto).
  Tudo na tabela `avisos_horario` (`confirmado_em`, `problema`,
  `problema_em`). Semanas que já acabaram deixam de pedir confirmação.
- Férias: só a conta do estúdio vê o mapa anual com as férias aprovadas de
  todos (dias por mês e os intervalos), sem os pedidos em curso. Na conta
  pessoal, cada instrutor vê só as suas férias e os seus pedidos, nada dos
  colegas (nem no calendário de pedir). A gestão vê tudo, como antes.
- Regra do Rafael: na conta pessoal, nenhum dado dos colegas na pasta
  Instrutores (Escalas, Registo de Horas, Férias).
