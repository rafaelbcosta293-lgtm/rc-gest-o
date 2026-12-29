# Treinos, presenças e clientes

Detalhe das funcionalidades. Ler só quando se trabalha nesta parte.

## Treinos a mais do que o pack (18 de dezembro de 2026)

- Pedido do Rafael: avisar os instrutores quando um cliente tem mais treinos
  marcados no mês do que a mensalidade permite. Conta-se por mês, não por
  semana (o cliente pode repor numa semana um treino de outra).
- Máximo do mês = sessões por semana pagas nesse serviço × dias do mês / 7,
  arredondado para cima (2× num mês de 31 dias = 9). Quem tem duas
  mensalidades no mesmo serviço soma os planos (ex.: Express 8 - Dual +
  Express 4 = 3× por semana): contam as mensalidades do último ciclo pago,
  as que acabam até 10 dias antes da validade mais recente. Há aviso quando passa do máximo, salvo se estiver a repor o mês
  anterior: os dois meses juntos cabem na média dos dois e a reposição não
  passa de 2 treinos (`MAX_REPOSICAO`). Regras em `lib/data/treinosAMais.ts`;
  números da função `treinos_por_mes_e_pack` (corre com as permissões de
  quem a chama). Clientes de teste e clientes sem plano pago não contam.
- Na Agenda (dia, semana e mês) aparece uma faixa âmbar fechada, "N clientes
  com mais treinos marcados do que o pack em <mês>"; aberta, mostra cada
  cliente com o plano, os marcados e o mês anterior. Uma semana que passa de
  mês mostra os dois meses.

## Ficha de presenças e avaliação física (18 de dezembro de 2026)

- Pedido do Rafael: as faltas têm de aparecer na ficha de presenças, com a
  contagem por mês de treinos feitos e faltas, e quantos treinos tem por
  repor no dia de hoje. Regras em `lib/data/resumoTreinos.ts`.
- Faltas = treinos desmarcados na Agenda (menos "Série interrompida") mais
  os registos antigos "Faltou" da ficha. "Não avisou…" aparece como Faltou;
  os outros motivos como Faltou (avisou); "foi remarcado" como Remarcado.
  Um desmarcado que "conta como realizado" fica na lista, mas desconta.
- Previstos no mês = sessões por semana pagas (mesma regra do aviso de
  treinos a mais, somando as mensalidades do mesmo ciclo) × dias do mês / 7,
  arredondado. Sem plano na mensalidade usa a frequência da ficha. Um mês
  sem mensalidade nem treinos fica com "—" (o mês logo a seguir ao fim de
  um ciclo ainda conta, à espera do pagamento). Os registos na gestão só
  começaram em outubro de 2026 (presenças a 9 de outubro, treinos da
  Agenda em novembro): a tabela não mostra meses antes de outubro e só há
  previstos e saldo a partir de novembro (`PRIMEIRO_MES_COM_REGISTOS`,
  `PRIMEIRO_MES_COM_SALDO`).
- Por repor hoje = o que falta deste mês (previstos − feitos − desmarcados
  que contam − ainda marcados) mais o que ficou do mês anterior. Não se usa
  o "foi remarcado" da Agenda: quase nunca é atualizado.
- Cores (pedido do Rafael, exceção à paleta reduzida): presente a verde,
  qualquer falta (avisada ou não) a vermelho, no calendário, nos quadrados
  de cima e na tabela (`PRESENCAS` em `lib/data/constantes.ts`).
- Avaliação física: idade do cliente no cabeçalho e no formulário (na data
  da avaliação) e "Evolução" com um gráfico por medida
  (`components/GraficoAvaliacao.tsx`), a partir de 2 avaliações.
- Altura em metros (23 de dezembro de 2026): o campo aceita "1,63" ou
  "1.63" e guarda em centímetros (`alturaEmCm` em `lib/data/avaliacoes.ts`);
  quem escrever "163" também fica certo. Os outros números aceitam vírgula.
- "Nova avaliação" (página `/nova`, usada na 1.ª avaliação e na Agenda)
  guarda como a janela (`FormNovaAvaliacao.tsx`): erro ou demora de 20 s
  mostram mensagem em vez de ficar em "A guardar…". O aviso de "alterações
  por guardar" limpa-se ao enviar o formulário.

## Data de saída dos clientes (21 de dezembro de 2026)

- Pedido do Rafael: a data em que o cliente sai fica registada. Ao passar
  a Inativo, a base grava `clientes.saiu_em` (hoje em Lisboa, se estava
  vazio) e uma linha em `clientes_saidas` (data de saída); ao voltar,
  `saiu_em` limpa-se e a linha ganha a data de regresso (gatilho
  `trg_saida_cliente`). Num serviço (`clientes_servicos`), o mesmo para
  `saiu_em`. Os clientes de teste não entram em `clientes_saidas`.
- Os 273 clientes que já estavam Inativos antes disto não têm data de
  saída. Pôr-lhes uma data estimada (por exemplo, o fim do último
  pagamento) só com o OK dele.

## Plano da Sessão experimental (pedido de 29 dez 2026)

- Na janela de uma Sessão experimental há o botão "Plano de treino" (um
  por pessoa, numa experimental a dois). Abre
  `/painel/[estudio]/agenda/experimental/[eventoId]`.
- Guarda-se na tabela `planos_experimentais` (uma linha por evento, com os
  exercícios em `exercicios` jsonb). Não é uma `sessoes`: não conta como
  treino, não vai para a app do cliente, não aparece nas fichas nem nos
  controlos de planos. Apagar o evento apaga o plano.

## Treinos marcados à vista (pedido de 29 dez 2026)

- Alertas: cada alerta de um cliente mostra por baixo os próximos 3 treinos
  marcados na Agenda (estado Agendado, de hoje em diante), ou "Sem treinos
  marcados na Agenda".
- Presenças do cliente: os dias com treino marcado aparecem no calendário
  com contorno tracejado (ao passar o rato, a hora e o instrutor) e há a
  lista "Próximos treinos marcados", que abre a Agenda nesse dia.
