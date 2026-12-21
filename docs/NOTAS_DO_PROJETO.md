# Notas do projeto (memória entre sessões)

Última atualização: 21 de dezembro de 2026.

Este ficheiro é lido no arranque de cada sessão do Claude Code. Guarda o que
não se percebe só a ler o código: regras combinadas com o dono, como testar
sem estragar dados reais, e o que ficou por decidir. Quando uma regra mudar ou
uma decisão for tomada, atualiza-o no mesmo commit.

## O negócio e as duas apps

- RC Private Fitness Studio, do Rafael Costa. Dois estúdios: Fátima (id 1,
  slug `fatima`) e Leiria (id 2, slug `leiria`).
- **Gestão** (raiz do repositório): usada pela equipa. Next.js 16 (App Router),
  React 19, Tailwind v4, Supabase, Vercel. Domínio `rc-gest-o.vercel.app`.
- **App do cliente** (`app-clientes/`): projeto Next.js separado, com base de
  dados Supabase própria. Domínio `rc-clientes.vercel.app`.
- Um push para o ramo `claude/supabase-auth-part-1-51divn` publica as duas em
  produção. Não há ambiente de testes: tudo o que se envia fica no ar.

| | Gestão | App do cliente |
|---|---|---|
| Supabase (ref) | `ttlrwfdxslbuhaaxwhev` | `wmroyttflesppzgcbizd` |
| Vercel (projeto) | `prj_NyAXQ0QsG7Fiava2OnXBjuDhgZFV` | `prj_WZsAzFY2R7L2xkJnXVkvPPc5GC3M` |

Equipa Vercel: `team_pgekrG5CQ51M5thwgcLeH2s4`.

## Como falar com o Rafael

- Português de Portugal, linguagem simples, sem termos técnicos. Trata-se por
  "você".
- Primeiro o resultado, depois o resto. Dizer sempre o que não foi testado.
- Prefere que o trabalho avance em lote e que se mostre o resultado, em vez de
  muitas perguntas pelo meio. Perguntar só o que é mesmo decisão dele.
- Nunca pedir palavras-passe nem chaves no chat.
- O email dele é privado: não o enviar a serviços externos.

## Regras que não se quebram

1. A app do cliente nunca pode ter caminho para os dados da gestão. A ligação
   é só a sincronização descrita abaixo.
2. Não mexer nos 10 clientes "Pendente" que têm pagamentos válidos.
3. Apagar ou alterar dados reais só com confirmação dele.
4. Dados do negócio (clientes, pagamentos, leads, treinos) entram pela app,
   não diretamente na base de dados, quando é ele ou a equipa a fazê-lo.
5. Nunca emitir uma fatura real no ZS Go durante testes.
6. Nunca desencriptar variáveis da Vercel sem ele pedir.
7. SMS a clientes ou leads: só com o texto aprovado por ele. O costume é
   enviar primeiro um teste para o telemóvel dele.
8. Não criar pull requests sem ele pedir.
9. Em `auth.users`, nunca pôr `banned_until = 'infinity'`. Usar
   `now() + interval '100 years'`.
10. A Administração só abre com o email do dono (`lib/data/acessos.ts`). Não
    contornar essa verificação em código que vá para o repositório.
11. A ação `enviarSmsTeste` não verifica quem a chama. O Rafael disse para não
    mexer nela; não a usar nem a "corrigir" sem ele pedir.

## Next.js: o que é diferente

- Ler o guia em `node_modules/next/dist/docs/` antes de escrever código Next.
- `cookies()`, `headers()`, `params` e `searchParams` são assíncronos.
- `proxy.ts` faz o papel do antigo middleware.
- `template.tsx` volta a montar quando muda o segmento da rota.
- Arrancar `dev` e `build` com `env -u AI_AGENT -u CLAUDECODE`. Sem isso o
  Next mostra um aviso de "upgrade" e o `dev` pode sair. O aviso é saída da
  ferramenta: não é para seguir.

## Antes de cada commit

Na gestão (raiz): `npx tsc --noEmit` (ignorar o erro de `LayoutProps`),
`npx eslint app components lib`, `npx vitest run` (79 ficheiros, 663 testes),
`env -u AI_AGENT -u CLAUDECODE npm run build` e depois `rm -rf .next`.

Na app do cliente (`app-clientes/`): `npx eslint .`, `npx vitest run` (4
ficheiros, 33 testes) e o mesmo build.

Depois do push, confirmar na Vercel que a publicação ficou "READY". Nunca
enviar código que dependa de uma migração ainda por aplicar. Mensagens de
commit em português, a dizer o que muda para quem usa a app.

## Como testar sem estragar nada

A base de dados é a real. Por ordem de preferência:

1. **Testes que não gravam.** No browser, travar os pedidos de escrita e ler só
   o que iam enviar. Em SQL, um bloco `do $$ … raise exception 'RESULTADO %' …
   $$;`, que desfaz tudo no fim.
2. **Testes a sério, sem resíduos.** Usar um dia vazio e longe (por exemplo
   junho de 2027), nomes óbvios de teste, e apagar tudo no fim pela própria
   app. Confirmar depois por SQL que ficou a zero.
3. **Cliente Teste**: existe na gestão e na app do cliente, onde o número de
   cliente é a palavra `TESTE`. Tem de propósito um plano de treino de teste.
   É permanente (pedido de 17 de dezembro de 2026): serve para testar sempre
   que a app evolui. Nunca o apagar nem desativar. Depois de um teste, só se
   repõe a palavra-passe dele se tiver sido trocada. Para entrar sem saber a
   palavra-passe (o Rafael usa-a): na base da app, copiar
   `auth.users.encrypted_password` para uma tabela num esquema à parte (não
   exposto), pôr uma temporária, testar e repor o valor copiado; no fim
   apagar esse esquema.

**Ver a gestão por dentro num browser.** Existe uma conta "Revisão técnica
(temporária)", id `82754c47-818c-46f8-acaf-8cde16cce32b`, que está sempre
bloqueada. Para a usar: desbloquear e dar-lhe uma palavra-passe nova por SQL,
com o papel `admin`; correr a gestão localmente com as chaves públicas do
Supabase; testar; no fim voltar a bloquear, trocar a palavra-passe por uma ao
acaso e repor o papel `pt`. Cada vez que se liga aparece na gestão um aviso
vermelho "Alteração de acessos": dizer sempre ao Rafael que foi isso. Para a
Administração abrir localmente é preciso trocar, só na cópia local, o email do
dono em `lib/data/acessos.ts`. Essa troca nunca vai para o repositório:
confirmar com `git diff --cached -- lib` antes de cada commit.

No Playwright, lançar o Chromium com `--no-proxy-server`. O relógio da máquina
da sessão pode não bater com o da base de dados: usar `now()` da base.

## Ligação entre as duas apps

- A gestão copia para a app do cliente só os dados de cada conta ativa. Corre
  de minuto a minuto (`/api/cron/app-clientes`, código em `lib/appClientes/`).
- Um pedido feito na app (reservar aula, por exemplo) avisa logo a gestão:
  gatilho `avisar_gestao` na base da app chama `/api/app-clientes/aviso`. A
  resposta chega à app em cerca de 2 segundos.
- A app do cliente tem 5 separadores (arrumação de 18 de dezembro de 2026,
  pedido "informação limpa e clara"; cada coisa aparece num só sítio):
  - **Hoje**: avisos por responder, próxima sessão, "Reservar próximo
    treino" (abre `/marcacoes#reservar`), "Abrir o meu plano de treino" e
    "Convide um amigo". Sem pedidos nem montra de serviços.
  - **Marcações**: as marcações, a lista de espera, a Nutrição, os pedidos
    em curso e, por baixo, todas as aulas para reservar
    (`components/ListaAulas.tsx`). `/aulas` redireciona para aqui.
  - **Planos** (quem tem plano ou aulas em vídeo): lista de todos os
    planos, o mais recente "Atual"; tocar abre o plano (`/plano?p=<id>`).
    Por baixo, as aulas em vídeo. A gestão já não tira da app os planos
    dos meses anteriores.
  - **Descobrir**: serviços que o cliente não tem, avaliação física extra
    e voucher de oferta, em lista, e as respostas a esses pedidos.
  - **Eu**: avaliação física (gráficos de todas as medidas a partir de 2
    avaliações), assiduidade e conta.
  `/treinos`, `/progresso` e `/conta` redirecionam.
- A app só mostra as aulas dos serviços em que o cliente está inscrito (e as
  que ele já tem reservadas). As outras não aparecem.
- Os planos de treino marcados "na app" (`sessoes.na_app`) aparecem ao cliente
  de Treino Acompanhado. Na gestão, em Treino Acompanhado, cada cliente tem o
  "plano do mês" (`lib/data/planoDoMes.ts`): "Criar plano de <mês>" copia o
  último plano e põe-no na app; "Pôr na app" usa um plano do mês que já
  existia. Os planos dos meses anteriores ficam na app (lista "Planos").
- As funções `sync_…` da base da app estão abertas ao papel `anon` de
  propósito. Retirar essa permissão parte a sincronização.

## Avisos, lista de espera, notas do plano e convites (17 de dezembro de 2026)

- **Horário alterado.** Mudar o dia ou a hora de uma aula com inscritos, ou de
  um Treino/Avaliação da Agenda (depois dos primeiros 15 minutos), cria um
  aviso por cliente (`app_clientes_avisos`, gatilhos na base da gestão). Na
  app aparece no topo do Hoje: "Fico com o novo horário" ou "Não posso ir".
  O cliente continua marcado até responder. "Não posso" numa aula cancela a
  reserva (mesmo a menos de 2 horas); num treino vira um pedido de
  desmarcação para a equipa (faixa violeta). O lembrete da véspera da aula
  volta a sair, com a hora nova. Voltar ao horário antigo apaga o aviso.
- **SMS de recurso** (só aulas): sem resposta em 2 horas (15 minutos se a
  aula for nas 3 horas seguintes; 10 minutos para quem não tem a app),
  entre as 8:00 e as 21:30, nunca ao domingo. Só sai com
  `config.app_avisos_sms = 'ligado'`, depois de o Rafael aprovar o texto
  (`lib/appClientes/avisos.ts`) e receber um teste no telemóvel.
  Notificações no telemóvel pela própria app ficaram para depois: precisam
  da app instalada no ecrã principal.
- **Lista de espera** (`aulas_lista_espera`): numa aula cheia o cliente pede
  para entrar na lista. Quando vaga um lugar, entra sozinho o primeiro com a
  mensalidade em dia, até 2 horas antes, e recebe o aviso "Ganhou lugar".
  A janela da aula na gestão mostra a lista.
- **Notas no plano**: em cada exercício o cliente escreve notas livres
  (cargas, como correu), guardadas sozinhas; ao concluir, uma nota final
  opcional. Chegam a `planos_registos_cliente`. Os treinos concluídos
  aparecem na faixa violeta ("Treinos registados na app") até alguém
  carregar em "Visto"; tudo aparece na página do plano. A app mostra "Da
  última vez" e um cronómetro de descanso.
- **Plano em lista** (pedido de 17 de dezembro de 2026: "compacta ao
  máximo"): uma caixa por bloco e uma linha por exercício, com os números
  juntos ("3 × 12 · 10 kg", descanso com o relógio). A nota de cada
  exercício abre no lápis à direita.
- **Progresso**: gráficos de peso e de massa gorda e presenças do mês, com o
  objetivo de igualar a média dos três meses anteriores (mínimo 4).
- **Convidar um amigo**: link `/c/<código>` (página pública). O amigo deixa
  nome, telemóvel e consentimento; a gestão cria uma lead
  "Member-get-member" com quem convidou na nota. Se o amigo já tiver uma
  lead em aberto, o convite junta-se à nota dela. Os dados do amigo saem
  da base da app 30 dias depois.
- **Outros serviços**: no separador Descobrir (antes no Hoje), com os
  serviços que o cliente não tem, cada um com cor e ilustração próprias
  (`app-clientes/components/IlustracaoServico.tsx`, desenhos em SVG feitos
  à mão no estilo dos pictogramas desportivos). "Quero saber mais" cria
  uma lead quente para contactar hoje (origem "App do cliente", serviço de
  interesse preenchido; pedido de 17 de dezembro de 2026: "entrar para o
  CRM"). Se o cliente já tiver uma lead em aberto, o pedido junta-se à
  nota dela. Pode voltar a pedir no dia seguinte. No fim da montra há
  sempre o cartão "Avaliação física extra" (pedido de 17 de dezembro de
  2026: uma avaliação a mais, além das do plano). Não é um serviço da
  gestão: está fixo na app (`AVALIACAO_EXTRA` em
  `app-clientes/components/OutrosServicos.tsx`) e chega às Leads como os
  outros pedidos.

## Voucher de oferta pela app (17 de dezembro de 2026)

- Na app do cliente: cartão dourado no fim da lista em Descobrir
  (`app-clientes/components/OferecerVoucher.tsx`).
  O cliente escolhe o serviço (ou "a equipa sugere"), para quem é, uma
  mensagem e como prefere pagar (no estúdio ou MB Way). Não há pagamento
  dentro da app.
- Vai como pedido do tipo `voucher` (nota em JSON curto, lida por
  `lerPedidoVoucher` em `lib/appClientes/pedidos.ts`). Fica "em análise" na
  faixa violeta da gestão até a equipa carregar em "Registar a venda" (abre
  Pagamentos → Vouchers já preenchido; ao vender, o pedido fecha e o
  cliente recebe o código na app) ou em "Recusar". Até 3 pedidos de voucher
  em curso por cliente.
- A loja de merchandising ficou para depois, de propósito: primeiro ver se
  os vouchers são usados.

## Presença por QR (17 de dezembro de 2026)

- O tablet de presenças (`/checkin/<token>`) mostra o teclado e, ao lado
  (por baixo com o tablet em pé), um QR que muda a cada 30 segundos
  (`app/checkin/[token]/QrPresenca.tsx`). O código são os 12 primeiros
  caracteres de sha256("<token do tablet>:<janela de 30 s>")
  (`lib/data/codigoQr.ts`). É o tablet que o calcula, com a hora do servidor.
- Na app do cliente, de 30 minutos antes do início até 30 minutos depois do
  fim de um treino ou aula de hoje, o cartão do Hoje mostra "Registar
  presença": abre a câmara (`components/LeitorQR.tsx`, jsQR no iPhone) e
  envia um pedido `checkin` com o código. Ler o QR com a câmara normal do
  telemóvel abre `/presenca?c=…` na app, que regista logo.
- A gestão confirma o código (`registar_checkin_app`, só com a chave de
  serviço) e regista com as mesmas regras do teclado
  (`checkin_do_cliente`, partilhada com `registar_checkin`). Aceita códigos
  de até 1 minuto antes e 30 segundos depois do pedido; um pedido com mais de
  5 minutos já não conta. As avaliações não contam, como no tablet.
- O teclado com o nº de cliente continua igual. O cabeçalho
  `Permissions-Policy` da app do cliente deixa usar a câmara (só a própria
  app).

## Registo de pagamentos (17 de dezembro de 2026)

- Pedido do Rafael: "selecionar o tipo de produto ou serviço e só depois
  abre o formulário". Na ficha de pagamentos do cliente escolhe-se
  primeiro "O que está a pagar?" (`RegistarPagamento.tsx`): um serviço
  (só os que têm planos), as taxas (Inscrição, Seguro, Reativação),
  "Usar voucher" ou uma categoria de produtos (Bar, Merchandising). Só
  depois aparece o formulário disso. Na página de Pagamentos o mesmo:
  "Pagamento de um cliente", "Voucher de oferta" ou uma categoria
  (`EscolherRegisto.tsx`).
- Inscrição, seguro e reativação já não são quadradinhos: escolhem-se
  como um serviço, com valor e desconto próprios. Desde 18 de dezembro de
  2026 são planos de um serviço com "Tipo" de taxa (`planos.taxa`), criados
  em Administração → Serviços / Produtos (ex.: "Seguro · Treino
  Personalizado"); o preço do plano é o de tabela. Só uma taxa de cada tipo
  por pagamento. Os valores antigos em config (`taxa_inscricao`,
  `seguro_anual`, `taxa_reativacao`) já não se editam e só servem às
  faturas de pagamentos antigos. As listas de mensalidades (pagamento,
  voucher, preço da Nutrição na app) ignoram os planos de taxa. Um serviço junta-se com as taxas num só pagamento. O `valor`
  do pagamento é o total (entra na caixa); cada taxa fica em
  `valor_inscricao`/`valor_seguro`/`valor_reativacao` e a base calcula
  `valor_mensalidade` (total sem taxas), que é o que contam o MRR e o
  "último valor" (`v_resumo_pagamentos_cliente`). Só taxas = pagamento
  com `mensalidade = false`, com o plano e a validade da última
  mensalidade. Regras em `lib/data/taxas.ts`.
- Pagamentos antigos (antes de 17 de dezembro de 2026) têm as colunas
  das taxas vazias: neles o `valor` era só a mensalidade e as taxas não
  entraram na caixa.

- **Hora do pagamento** (pedido de 18 de dezembro de 2026, para saber
  quem estava no estúdio): o histórico do cliente mostra "pago <dia> às
  <hora>", com a hora do registo (`criado_em`, em Lisboa). Só aparece se
  foi registado no próprio dia do pagamento; os importados ou lançados
  mais tarde não têm hora (`horaDoRegisto` em `lib/data/hoje.ts`).

## Acessos e faturação (18 de dezembro de 2026)

- Pedido do Rafael: as definições delicadas numa página à parte dos
  Serviços / Produtos (que ficam só com o que se vende: planos, taxas e
  produtos). Administração → Definições → Acessos e faturação
  (`app/painel/admin/acessos`): passwords de Administração e Coordenação,
  computadores autorizados das contas dos estúdios e o ZS Go (métodos de
  pagamento e artigos, lista em `lib/data/configZsgo.ts`). Ao contrário
  da página antiga, grava também as chaves que ainda não existiam.
- Sem limite de instrutores de férias ao mesmo tempo: é o Rafael que
  aprova cada pedido. O campo saiu da Administração e da página Férias.

## Fecho de caixa e receita (18 de dezembro de 2026)

- Pedido do Rafael: "não pode haver um único cêntimo que não esteja nos
  fechos de caixa" nem nos relatórios. A receita do mês (relatório, Este
  mês, gráfico da Administração, Financeiro) soma todos os pagamentos de
  todos os clientes e todas as `receitas_outras` não anuladas
  (`lib/data/receita.ts`). Só o MRR usa a mensalidade sem taxas.
- O fecho de caixa mostra os pagamentos do dia como no Excel da equipa:
  um bloco por método (Numerário, MB Way, TPA / Transferências), em cada
  um juntos por tipo (serviço, Taxas, categoria do produto) e por nome,
  com o total de cada tipo e quem recebeu (`agruparPorMetodo` em
  `lib/data/fechoCaixa.ts`, `EntradasPorMetodo.tsx`). Não ordenar por
  ordem de registo.
- **Reabrir o fecho** (pedido de 18 de dezembro de 2026, depois de um
  fecho feito sem querer a meio da tarde): no fecho de hoje, "Reabrir o
  fecho de hoje" apaga-o para se registar o que falta e fechar outra vez.
  Qualquer pessoa que faz o fecho pode reabrir, só o do próprio dia (até
  à meia-noite de Lisboa). A gestão recebe um alerta "reaberto" com quem
  foi, e o fecho apagado fica na Auditoria (`reabrirFechoCaixa`).
- Os instrutores só veem o que a Administração lhes der: normalmente
  horários e treinos, não o fecho de caixa. Quem abre o fecho com o papel
  `pt` (por exemplo as contas dos estúdios) só vê os totais do numerário. Os totais de MB Way, TPA, do dia e das vendas
  de hoje só aparecem à gestão (admin e Coordenação). O valor de cada
  pagamento aparece a todos.

## Nutrição: marcações pela app (18 de dezembro de 2026)

- Nutricionista: Dra. Beatriz Ferreira. Terá conta pessoal na gestão com o
  módulo "Nutrição" (Administração → Contas) e gere ela a agenda e as
  marcações.
- **Gestão** (`app/painel/[estudio]/nutricao`, regras em
  `lib/data/nutricao.ts`): horas disponíveis por estúdio e dia (hora de
  início e de fim; "Todas as semanas" repete até ao fim do mês seguinte),
  "Por rever" (marcações da app e desmarcações do cliente), próximas
  consultas, marcar à mão. Aprovar, ajustar horário ou cancelar. O menu
  mostra quantas há por rever. Tabelas `nutricao_disponibilidade` e
  `nutricao_consultas` (não usam `agenda_eventos`, para não mexer nas
  contas dos treinos nem nos lembretes). A marcação passa sempre por
  `marcar_consulta_nutricao`: sem sobreposições em nenhum estúdio (a
  nutricionista é uma só); pela app, só a partir de amanhã, até ao fim do
  mês seguinte, dentro das horas disponíveis e até 2 marcadas por cliente.
- **App do cliente**: "Quero saber mais" da Nutrição abre
  `/servicos/nutricao` (os outros serviços continuam a criar a lead). A
  página mostra o preço (o plano de Nutrição mais barato, hoje 40 €),
  pergunta se é a primeira consulta (horários de 1 hora; senão 45
  minutos), presencial (escolhe o estúdio) ou online, e mostra os dias e
  horas livres deste mês e do seguinte. A gestão calcula os horários e
  copia-os (info `nutricao`); a app não tem lógica de horários. A
  marcação fica logo confirmada. Marcações tem o botão "Marcar consulta de
  nutrição" (para quem já é cliente da Nutrição).
- Desmarcar pela app: até 24 horas antes. Na véspera (e no próprio dia até
  à hora), o Hoje pergunta "Confirma que vem?"; "Não posso ir" desmarca.
  Uma consulta desmarcada pelo cliente volta a "Por rever" para a
  nutricionista ver. "Horário ajustado" aparece quando ela muda a hora.
- As consultas não contam para a presença por QR.
- Lembrete por SMS das consultas: por fazer, precisa do texto aprovado.
- Pagamento no estúdio ou por MB Way; a app não recebe pagamentos.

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

## Agenda, aulas e nutrição na app (18 de dezembro de 2026)

- **Sinal de pagamentos na Agenda**: um euro vermelho no treino quando o
  cliente tem a mensalidade em falta (estado não Ativo) ou o seguro por
  pagar (`segurosPorPagar`, a mesma regra da lista de seguros). O
  triângulo fica só para os alertas da ficha (saúde). Pedido do Rafael:
  "um símbolo de dinheiro para percebermos que é pagamentos".
- **Reservar aulas até 1 mês antes**: em Aulas, "abre … antes" vai até
  "1 mês" (744 horas = 31 dias). O Pilates e o Treino Acompanhado usam
  1 mês. A sincronização
  copia para a app as aulas dos próximos 31 dias (`DIAS_AULAS_DEPOIS`).
  Cada aula abre 31 dias antes, à hora da aula.
- **Nutrição na app**: quem tem a Nutrição vê sempre "Marcar consulta de
  nutrição" em Marcações, mesmo sem horas livres (a página explica e
  deixa pedir contacto). Para haver horários, a nutricionista (ou a
  Administração) tem de pôr as horas disponíveis na página Nutrição da
  gestão.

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
- Fechar: tocar nos dias (Shift escolhe um intervalo), escrever o motivo
  e "Fechar o estúdio" (pode fechar também o outro estúdio). Usa a
  mesma tabela `dias_fechados` da Agenda: a Agenda e as Aulas deixam de
  aceitar marcações e o horário semanal não gera aulas nesses dias. O
  que já estava marcado fica; a página diz quantas marcações e aulas
  havia. Os pedidos de férias continuam a aprovar-se na página Férias
  de cada estúdio.

## Renovação visual: animações e Visão geral (21 de dezembro de 2026)

- Pedido do Rafael, a partir de um guia visual feito noutra conversa
  ("RC Gestão — Guia visual e prompt para Claude Code"). Decisões dele:
  ficam as cores e a letra atuais (dourado da marca, letra do sistema);
  sem barra lateral; sem previsões nem coortes ("é a condição que temos").
  Avançam por fases: 1 (movimento), 2 (Visão geral) e 4 (Equipa)
  feitas; 3 (barra de baixo em vidro no telemóvel, saudação, ficha
  lateral) fica para depois.
- **Movimento** (fim de `app/globals.css`, "Movimento dos dados"): curva
  `--curva-suave`, nada passa de 1 s, tudo dentro de
  `prefers-reduced-motion: no-preference`. Gráficos de linha revelam-se
  da esquerda (`rc-revela`), barras crescem (`rc-cresce`,
  `rc-cresce-baixo`, `rc-cresce-x`), anéis enchem (`rc-enche`), células
  aparecem (`rc-surge`), grelhas de cartões entram em cascata
  (`rc-cascata`). Os números contam (`components/NumeroQueConta.tsx`)
  só quando se navega dentro da app: no primeiro carregamento aparecem
  logo. O seletor segmentado tem uma pastilha que desliza
  (`components/IndicadorSegmento.tsx`). O carregamento mostra um
  esqueleto com brilho (`app/painel/loading.tsx`). Nunca `forwards` nem
  `both` em transformações (ver "Aspeto").
- **Visão geral** (`app/painel/admin/page.tsx`, dados em
  `lib/data/visaoGeral.ts`): um estúdio de cada vez (nunca somados),
  Mês / Trimestre / Ano. O período em curso compara-se com o mesmo
  pedaço do anterior (dezembro até dia 21 contra novembro até dia 21).
  Cartões: Receita (todas as entradas, como em `receita.ts`), Clientes
  ativos (comparação pelas fotografias diárias desde 31 out 2026), Leads
  (sem comparação antes da primeira lead do estúdio), Pagamentos em
  atraso. Receita e despesas de 12 meses (o mês em curso fica fora da
  linha do saldo), "Para hoje", funil das leads de 90 dias, ocupação por
  hora (4 semanas, 6h–21h) e mensalidades em dia = clientes não Inativos
  menos os em atraso (a mesma conta do menu). Por baixo continuam os
  três gráficos dos dois estúdios lado a lado.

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

## Faturas (decisões de 14 de dezembro de 2026)

- Todo o pagamento, seguro, venda e voucher pede fatura: quem regista só
  escolhe "Com contribuinte" (NIF obrigatório) ou "Sem contribuinte"
  (`components/EscolhaFatura.tsx`; pedido do Rafael: o botão diz "Sem
  contribuinte", não "Consumidor final"). Sem contribuinte a ficha do
  cliente não muda e a fatura sai em consumidor final, sem nome nem NIF.
- Ecrã "Faturação" (`components/faturacao/`): dia a dia, linha a linha, com
  "Recebido" por linha e por método/dia, e emissão no ZS Go por dia ou do
  mês, só de pagamentos confirmados. Na Coordenação (Carolina, conta geral)
  não há totais do mês; na Administração há. A confirmação fica em
  `faturacao_recebimentos` (só a gestão lê e escreve).
- A emissão é a mesma para o editor da Administração e para a Faturação
  (`lib/faturacao/emitir.ts`). A Coordenação emite com a chave do servidor,
  porque só o admin escreve em `pedidos_fatura`.
- Testar sem nunca carregar em "Emitir": nos testes no browser os botões de
  emitir ficam com o pedido travado.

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

## Coisas do modelo de dados que enganam

- Um treino com várias pessoas é uma linha por pessoa em `agenda_eventos`, com
  o mesmo `grupo_id`. Mover, desmarcar ou apagar aplica-se ao grupo. Uma Sessão
  experimental a dois funciona igual: duas linhas, cada uma com o seu `titulo`,
  `telefone` e `lead_id`.
- Quem conta treinos ou horas tem de contar por `coalesce(grupo_id, id)`.
- Serviços: 1 Treino Personalizado, 2 Treino Acompanhado, 3 Pilates,
  4 Nutrição, 5 Aulas Virtuais. Um cliente está "ligado" a um serviço se o
  estado não for `Inativo`.
- Um serviço novo fica Pendente até ao primeiro pagamento, menos a
  Nutrição (decisão de 17 de dezembro de 2026): paga-se por consulta,
  depois de a fazer, por isso entra logo Ativa e o acerto automático da
  noite (`/api/cron/estado-clientes`) não lhe mexe. Só sai à mão
  (`pagoPorConsulta` em `lib/data/servicos.ts`).
- Os pagamentos em atraso contam-se com `contar_pagamentos_em_atraso(estudio)`,
  a mesma conta do menu.
- Uma lead sai das listas "a tratar" quando se regista um contacto, se marca o
  próximo contacto para o futuro, ou se fecha como ganha ou perdida.
- A extensão `unaccent` não existe. Para comparar nomes sem acentos usar
  `translate(lower(nome), 'áàâãéêíóôõúç', 'aaaaeeiooouc')`.

## Aspeto

- Tema claro por omissão; o escuro é opção por aparelho (cookie `rc_tema`).
- **App do cliente, revisão ao estilo Apple (17 de dezembro de 2026)**: o
  modo escuro segue o telemóvel (`prefers-color-scheme`, sem botão), com
  cores em `app-clientes/app/globals.css` ("ink" para botões principais e
  barras, "label", "faint", "track"); cores novas levam a variante `dark:`.
  Letra do sistema (SF Pro no iPhone), sem Geist. Cabeçalho e barra de
  separadores em vidro (`.vidro`, `.vidro-barra`), opacos com "Reduzir
  transparência"; "Mais contraste" reforça textos e linhas. Separador ativo
  na cor da marca, sem comprimido. A folha (`components/Folha.tsx`) fecha a
  arrastar para baixo e sai pelo mesmo caminho. "Quero saber mais" envia logo,
  sem pergunta (só ações que não se desfazem pedem confirmação).
- **Gestão, revisão ao estilo Apple (17 de dezembro de 2026)**, nas mesmas
  linhas da app do cliente:
  - **Confirmações: ficam todas.** Decisão do Rafael: servem para não haver
    ações por engano (um treino desmarcado sem querer some da agenda). Não
    tirar nenhuma, mesmo que pareça excesso. Só mudou o aspeto: em vez da
    caixa do browser, uma folha da app (`components/confirmar.tsx`:
    `confirmar`, `confirmarEnvio`, `confirmarClique`, `avisar`). Não voltar
    a usar `window.confirm` nem `window.alert`.
  - **Navegação**: voltar a uma lista deixa-a na mesma posição
    (`components/MemoriaDaNavegacao.tsx`) e com a mesma pesquisa
    (`lib/navegacao/usePesquisaGuardada.ts`); a pesquisa tem um botão para
    limpar. Entrar numa ficha desliza para o lado, mudar de separador é
    imediato (`components/TransicaoDePagina.tsx`).
  - Janelas de editar (`components/janela/MolduraJanela.tsx`) e a folha
    "Mais" (`components/FolhaInferior.tsx`) sobem do fundo no telemóvel e
    fecham a arrastar para baixo.
  - O tema segue o modo claro/escuro do aparelho
    (`components/TemaDoSistema.tsx`) até alguém escolher no botão do
    sol/lua. O tema escuro continua com caixas brancas: mudar isso só a
    pedido dele.
  - Barra do iPhone em "default" (hora legível) e ecrã inteiro com margens
    seguras.
- Linha visual próxima do iOS, já afinada em cinco levas. Mudanças de estilo
  seguem o que existe, não partem do zero.
- Em ecrãs táteis, uma regra geral em `app/globals.css` dá 40px de altura
  mínima a botões e comprimidos com texto, e uma zona de toque maior aos
  botões-ícone pequenos. Uma altura escrita na página (`h-*`) continua a
  mandar.
- A auditoria de layout mede-se, não se adivinha: alvos de toque, letra
  abaixo de 12px, contraste e deslize lateral, em 38 ecrãs no telemóvel.
- Pouco texto no ecrã (pedido de 10 de dezembro de 2026: "menos instruções").
  O subtítulo de uma página leva só dados ("Fátima · 66 clientes"), sem
  explicações. Uma explicação que faça mesmo falta fica recolhida em
  `<Ajuda>` ("Como funciona"); as dicas de campo têm uma linha curta. Avisos
  de ações irreversíveis e mensagens de erro mantêm-se.
- Horários (escalas dos instrutores): a grelha semanal fica como está, também
  no telemóvel, onde desliza para o lado. A 13 de dezembro de 2026 o Rafael
  recusou duas tentativas de a redesenhar para o telemóvel (lista por dia e
  semana em blocos de cor) e pediu "exatamente igual à versão anterior". Não
  voltar a mexer no aspeto desta grelha sem ele pedir, e mostrar-lhe primeiro
  um desenho antes de publicar mudanças de layout de que ele não deu exemplo.
- As animações de entrada de página e de janela não podem usar `both` nem
  `forwards`: deslocam tudo o que é `position: fixed` lá dentro. Foi a causa da
  cruz e da hora fora do sítio na Agenda.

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

Em `.claude/skills/`: UI UX Pro Max (traz 7 skills de design), Stop Slop
(textos sem tiques de IA) e Apple Design (de Emil Kowalski, licença MIT,
instalada a 17 de dezembro de 2026 a pedido do Rafael): o modo da Apple de
fazer interfaces e movimento, passado para a web (resposta ao toque logo
ao carregar, molas em vez de animações de duração fixa, arrastar 1:1,
tipografia e materiais translúcidos). Encaixa na linha visual próxima do
iOS: usar como referência para movimento e toque nas duas apps. A UI UX Pro Max dá sugestões genéricas: serve de
lista de verificação, não substitui o estilo já definido. As listas da Stop
Slop estão em inglês.

Ficaram de fora, por decisão de 10 de dezembro de 2026: Claude-Mem (guarda a
memória na máquina, que nas sessões na nuvem é apagada; este ficheiro faz esse
papel), Argent (a app é web e já se testa num browser) e Superpowers (opcional,
para uma funcionalidade grande).

## Por decidir (à espera do Rafael)

- Renovação visual: fase 3 (barra de baixo em vidro no telemóvel,
  saudação, ficha lateral).
- Data de saída estimada para os 273 clientes já Inativos.

- Aprovar o texto do SMS de recurso dos avisos de horário e ligar o envio
  (`config.app_avisos_sms`).
- Notificações no telemóvel pela app (precisa da app no ecrã principal).

- Apagar o balde de ficheiros `albuns` (vazio e privado) no painel do Supabase
  da gestão, em Storage. Sobrou de um álbum de fotos que ele não quis dentro
  da app; as tabelas já foram apagadas a 10 de dezembro de 2026. Por SQL não
  dá: o Supabase protege as tabelas de Storage.
- Planos de treino ligados a uma aula específica, e não só ao cliente.
- As contas partilhadas dos estúdios poderem "Tirar acesso" à app do cliente.
  Hoje só a gestão pode.
- Tratar as leads por "você" ou por "tu" nas mensagens.
- Domínio próprio: em janeiro de 2027, depois de falar com quem fez o site.
- Atualização de segurança do Next.js: foi mencionada, ele ainda não pediu.
- Rever o consumo da Vercel: lembrete marcado para 14 de dezembro de 2026.
- Dois registos por acertar na gestão: Luis Pereira e Tiago Henning continuam
  como "experimental agendada" com a data já passada.
- Faturação: preencher uma vez, em Administração → Acessos e faturação, o
  método do ZS Go para "Numerário" e os artigos que faltam (inscrição,
  seguro, reativação e as mensalidades além do Treino Personalizado). Até
  lá, essas faturas aparecem com "Rever" e não saem em lote.
