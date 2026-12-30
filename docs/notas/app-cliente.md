# App do cliente e ligação entre as apps

Detalhe das funcionalidades. Ler só quando se trabalha nesta parte.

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

- **Dar e tirar acesso à app** (ficha do cliente, cartão "App do
  cliente"): a gestão e a conta partilhada do estúdio, só para clientes do
  seu estúdio (`podeConvidarParaApp`). Tirar acesso passou a ser possível
  às contas dos estúdios a 24 dez 2026.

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
- **Notificações no telemóvel** (decisão de 24 dez 2026). Avisam do
  horário alterado, do lugar ganho na lista de espera, de um pedido
  respondido pela equipa mais de 2 minutos depois de feito, e de um plano
  de treino novo. O cliente liga-as num cartão no Hoje (que se pode
  fechar) ou em Eu → Conta. No iPhone só funcionam com a app no ecrã
  principal: o cartão explica como.
  - Base da app: `notificacoes_subscricoes` (um telemóvel por linha,
    gravado por `guardar_subscricao`); fila `privado.notificacoes`, cheia
    pelos gatilhos `notificar_aviso`, `notificar_plano` e
    `notificar_pedido`. `privado.notificacoes_feitas` impede repetir o
    mesmo aviso, porque a sincronização apaga e volta a inserir avisos e
    planos.
  - Envio: Edge Function `notificar` (código em
    `app-clientes/supabase/functions/notificar`), chamada pelo gatilho da
    fila. Criou ela própria as chaves (`privado.vapid`; a pública em
    `info.vapid_publica`). Telemóvel que deixa de aceitar é apagado.
  - Na app: `public/sw.js` e `components/Notificacoes.tsx`.
  - Por testar num telemóvel a sério (aqui não há acesso ao serviço da
    Google); o envio até à Google foi testado.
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

- Botão "Abrir o check-in" (pedido de 29 dez 2026): na página Presenças →
  Tablet de check-in, a conta partilhada do próprio estúdio, num equipamento
  autorizado (Administração → Acessos → "Autorizar este computador", feito
  nesse tablet), abre o check-in com um toque. O link vem do servidor
  (cliente admin), porque essa conta não lê `checkin_postos`.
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

## Abertura em vidro (22 de dezembro de 2026)

- Pedido do Rafael: a entrada da app (quadrado preto do logótipo sobre
  fundo claro) devia ser premium, em vidro. O ecrã de arranque do Android
  é do próprio telemóvel e só aceita cor de fundo e ícone: o
  `background_color` do `manifest.ts` passou a preto, como o fundo do
  ícone, para o logótipo ficar a flutuar. O Android só apanha a mudança
  quando atualiza a app instalada (pode levar uns dias; reinstalar força).
- A seguir, a app mostra a sua abertura (`app/layout.tsx` + fim de
  `globals.css`): fundo preto com brilhos dourados, logótipo dourado num
  cartão de vidro, um reflexo de luz e desvanece para a app (~1,8 s). Só
  na app aberta do ecrã principal e uma vez por sessão; com "reduzir
  movimento" é mais curta. Um script no `<head>` marca `data-abertura` no
  `<html>` (`sai` e depois `fim`); sem script ou fora do ecrã principal
  não aparece. Para a ver no browser de testes é preciso forçar o modo
  (o Playwright não imita "standalone").

## Reservar aula: Lista, Semana ou Mês (22 de dezembro de 2026)

- Pedido do Rafael: ver as aulas também como calendário, com um botão
  para cada forma. Em Marcações → "Reservar aula" há um seletor
  Lista · Semana · Mês (`components/VistasAulas.tsx`); a escolha fica
  guardada no telemóvel (`localStorage`, `rc-vista-aulas`).
- Semana: 7 colunas (seg–dom) com a hora e a sigla de cada aula, na cor
  do serviço (Treino Acompanhado azul, Pilates rosa, como na Agenda da
  gestão); reservada a verde. Mês: grelha do mês com pontos por dia.
  Tocar num dia mostra por baixo os mesmos cartões da lista
  (`CartaoAula` em `ListaAulas.tsx`), com o botão de reservar.
- O `<html>` tem `suppressHydrationWarning` por causa do `data-abertura`
  da abertura em vidro (aviso inofensivo que aparecia na consola).

## Auditoria de 24 de dezembro de 2026 (app do cliente)

- Leituras: `ler()` em `lib/dados.ts` lança o erro (aparece "Não foi
  possível carregar" com "Tentar de novo", que usa `retry()`), em vez de
  um ecrã vazio que parecia "não tem nada". `contaAtual` usa
  `getClaims()` e só termina a sessão, e só neste aparelho, se a conta
  já não existir ou estiver desativada (um erro de rede nunca a termina).
- Hoje: tudo numa ronda; treinos e inscrições lidos uma vez por pedido
  (`treinosDesde`, `inscricoesComAula`, com `cache`). O atalho chama-se
  "Reservar aula" e só conta se há aulas abertas (`haAulasParaReservar`).
  O menu e o Hoje só leem o id do plano mais recente (`ultimoPlanoId`).
- Marcações: os cartões das aulas vão ao telemóvel uma vez só
  (`components/ListaDias.tsx`, usado pela lista e pela vista Lista).
- Pedidos: o telemóvel espera no servidor (`esperarPedido`, até 9 s por
  pergunta; `lib/esperarResposta.ts`) em vez de perguntar a cada segundo.
- Entrar: quem abre um link sem sessão volta a ele depois de entrar
  (`?depois=`, só caminhos da app). Os formulários de entrar e do
  convite já não apagam o que se escreveu quando dá erro.
- Plano: o erro do "Concluir treino" aparece na folha; a nota escrita
  guarda-se logo se a app for para segundo plano; espaço em baixo para o
  botão do descanso não tapar "Concluir treino".

## Aspeto: Areia do Deserto e Gala Nogueira (28 de dezembro de 2026)

Decisão do Rafael: tema claro "Areia do Deserto", tema escuro "Gala
Nogueira"; a app segue o modo do telemóvel (`prefers-color-scheme`).

- Cores só em `app-clientes/app/globals.css` (tokens). Estados com cor
  própria e texto ≥ 4,5:1: `ok`, `aviso`, `erro`, `info`, `espera` (cada um
  com `-texto` e `-fundo`). Serviços só na paleta: Treino Personalizado
  ouro, Acompanhado nogueira, Pilates terracota, Nutrição salva, Aulas
  Virtuais petróleo (`corDoServico` em `components/ui.tsx`). Nada de
  zinc/emerald/amber/violeta nos componentes.
- "Mais contraste" (`prefers-contrast: more`): cartões sólidos com linha,
  sem fundo ambiente nem halo.
- Classes únicas: `.cartao`, `.segmentado`/`.segmentado-opcao` (o único
  seletor segmentado), `.campo`/`.rotulo-campo`, `.avatar`, `.acao-rapida`,
  `.botao-compacto` (36 px à vista, 44 px de toque). Um estilo de botão por
  função (`.botao-*`).
- Dourado (`botao-marca`) no máximo num botão principal por ecrã. No Hoje
  a prioridade é: registar presença > reservar > abrir plano. Reservar
  numa linha de aula é `botao-principal` (nogueira).
- Letra mínima 11 px; zonas de toque mínimas 44 px.
- Aulas e marcações em linhas compactas agrupadas por dia (o dia não se
  repete em cada linha); Progresso com um só nível de caixas.
- Cada separador tem esqueleto próprio (`components/Esqueletos.tsx`); no
  Eu, o Progresso carrega à parte (`Suspense`).
- Cascata de entrada só na primeira página da visita (`html[data-entrou]`).
  Animação ao reservar e ao confirmar (`components/AoConfirmar.tsx`).
  O "puxar para atualizar" desce a página com o dedo.
- A barra de baixo é uma cápsula flutuante: contraria a decisão antiga
  "sem comprimido". Fica até o Rafael decidir com imagens.

## Limites do plano nas reservas e página Eu (30 de dezembro de 2026)

- Pedido do Rafael: na app, o cliente vê todas as aulas mas só reserva o que
  o plano dá. Numa semana pode passar do número do plano (ex.: 3.ª aula num
  plano 2×, para compensar férias) com confirmação; o mês nunca passa.
- Limite do mês = vezes por semana × dias do mês / 7, para cima (a mesma
  conta dos treinos a mais). Contam as aulas não canceladas do serviço no
  mês. Quem recusa é a gestão: `inscrever_em_aula_app` usa `pack_semanal`,
  `limite_mensal` e `aulas_marcadas`. A equipa, na gestão, marca sem limite.
- A gestão envia por conta `limites` e `perfil` (`lib/appClientes/limites.ts`,
  rpc `sync_guardar_extra` na base da app, colunas `contas.limites` e
  `contas.perfil`). Na app, `avisoDeLimite` (`lib/vistas.ts`): mês cheio →
  "Limite do mês" em vez de Reservar; acima da semana → folha "Marcar a 3.ª
  aula desta semana?".
- Página Eu: nome, estúdio, n.º e idade; "O meu plano" (mensalidades em
  vigor e validade); botões "Avaliação física" (`/eu/avaliacao`) e "Conta"
  (`/conta`: notificações, palavra-passe, usar como app, terminar sessão);
  por baixo a assiduidade.
