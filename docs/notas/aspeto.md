# Aspeto e renovação visual

Detalhe das funcionalidades. Ler só quando se trabalha nesta parte.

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

## Renovação visual: animações e Visão geral (21 de dezembro de 2026)

- Pedido do Rafael, a partir de um guia visual feito noutra conversa
  ("RC Gestão — Guia visual e prompt para Claude Code"). Decisões dele:
  ficam as cores e a letra atuais (dourado da marca, letra do sistema);
  sem barra lateral; sem previsões nem coortes ("é a condição que temos").
  Avançam por fases: 1 (movimento), 2 (Visão geral), 3 e 4 (Equipa)
  feitas (fase 3: ver secção no fim).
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

## O design da Administração em toda a gestão e na app do cliente (21 de dezembro de 2026)

- Pedido do Rafael: o mesmo design da Administração na Fátima, em Leiria,
  na Coordenação e na app do cliente.
- Cabeçalho das páginas iniciais (`components/CabecalhoDoDia.tsx`): data
  por extenso e "Bom dia / Boa tarde / Boa noite", com o primeiro nome
  (nas contas partilhadas, só a saudação). Usado na Visão geral, no início
  de cada estúdio (mais baixo, `compacto`) e na Coordenação.
- `components/StatCard.tsx` tem o aspeto dos cartões da Visão geral: título
  pequeno com ícone, número grande e fino, variação com seta; `destaque`
  pinta-o a dourado. Muda de uma vez a Coordenação, os relatórios, a
  Retenção e a Equipa operacional.
- Início do estúdio: os seis números passaram da faixa fina para cartões
  baixos (o primeiro dourado), em 3 colunas no telemóvel e 6 no
  computador; a Agenda continua logo por baixo.
- App do cliente: "Bom dia / Boa tarde / Boa noite" no Hoje (`saudacao` em
  `lib/datas.ts`), o mesmo movimento (`rc-revela`, `rc-cresce-x`,
  `rc-cascata` no fim de `app/globals.css`) e os números da avaliação e das
  presenças a contar (`components/NumeroQueConta.tsx`, cópia do da gestão).

## Avisos da Agenda numa só linha (21 de dezembro de 2026)

Pedido do Rafael: as faixas das leads por contactar empilhavam-se no topo e
empurravam a página. Agora, no Início e na Agenda de cada estúdio, ficam
todos na mesma linha por cima da Agenda: clientes sem treinos marcados
(`app/painel/[estudio]/ClientesSemTreinos.tsx`), leads por contactar (vermelho
a piscar, `AlertaContactosAgendados` com `modo="linha"`), treinos sem
instrutor, treinos sem plano e clientes com mais treinos do que o pack
(`TreinosAMais`). Cada aviso abre a sua lista por cima da página, sem a
empurrar. Nas outras páginas (e na Administração e Coordenação) as leads por
contactar ficam numa única faixa fina, que abre a lista ao tocar.

## Cores da Agenda mais suaves e mais vidro (21 de dezembro de 2026)

- Pedido do Rafael: o grafite cheio dos treinos era escuro demais. Só
  dois tons por tipo, como antes: os agendados com a cor cheia e letra
  branca, os já passados tingidos (24% da cor, barra à esquerda). As
  cores de `COR_BLOCO` (`AgendaInterativa.tsx`) ficaram um pouco mais
  claras: Treino #6E6E75, Avaliação #3F7FC2, Reunião #1F7A52, Outro
  #C4962A.
- "Mais vidro em toda a aplicação": regras no fim de `app/globals.css`.
  Barras fixas do topo e do fundo mais translúcidas (a barra escura com
  `tema-proprio` deixou de ser opaca); cartões (`bg-surface` +
  `shadow-card`) e `.barra` com fundo translúcido e um fio de luz em cima,
  sem desfoque (o desfoque prenderia ao cartão as janelas abertas lá
  dentro); listas que abrem por cima (`.vidro-popover`) com desfoque.
  "Reduzir transparência" no telemóvel volta tudo a opaco.

## Fase 3: barra em vidro e ficha lateral (22 de dezembro de 2026)

- Saudação com o nome: já estava feita (`components/CabecalhoDoDia.tsx`).
- **Barra de baixo do telemóvel**: pílula de vidro que flutua sobre o
  conteúdo (`NavTelemovel` em `app/painel/[estudio]/NavLink.tsx`, classe
  `.barra-flutuante` em `app/globals.css`). O layout do estúdio deixa
  5.75rem + zona segura no fundo para a barra não tapar o fim.
- **Ficha do cliente num painel lateral**: ao abrir um cliente dentro da
  app, a ficha desliza da direita por cima da página onde se estava (no
  telemóvel ocupa o ecrã). Fechar (X, Esc, clicar fora, voltar atrás)
  regressa ao mesmo sítio. Abrir o endereço direto ou recarregar mostra a
  ficha em página inteira; o botão ⤢ do painel faz isso.
  - Rotas intercetadas: `app/painel/[estudio]/@painel/(.)clientes/[clienteId]`
    reutiliza a página da ficha dentro de `components/PainelLateral.tsx`.
    `@painel/default.tsx`, `page.tsx` e `[...resto]` não mostram nada
    (fecham o painel ao navegar para outra página).
  - O Next apanha também `/clientes/retencao` e `/clientes/aniversarios`
    nessa rota: quando o id não é um uuid, `components/IrComoPagina.tsx`
    carrega o endereço como página normal. Uma página nova em
    `/clientes/<nome>` cai no mesmo caso (funciona, com recarga).
  - O painel não tem transform nem backdrop-filter em repouso, para as
    janelas `fixed` da ficha continuarem a ocupar o ecrã. O "← Clientes"
    da ficha tem `oculto-no-painel`.
  - Testado com a ficha real (conta de revisão): abre da lista, "Editar
    ficha" abre por cima a ecrã inteiro, Esc fecha primeiro a janela e
    depois o painel, a lista fica no mesmo sítio, os separadores Treinos e
    Pagamentos da ficha abrem a página respetiva e fecham o painel.
  - A conta de revisão, além do papel `admin` e dos estúdios, precisa de
    `modulos` em `auth.users.raw_app_meta_data` (ex.: `["clientes"]`) para
    ver Clientes; no fim tira-se essa chave.
  - Da Agenda (janela do treino → "Ficha do cliente") também abre no
    painel; ao fechar volta à Agenda com a janela do treino aberta. A
    conta de revisão só abre treinos com `agenda_escrita: true` no
    `raw_app_meta_data` (tirar no fim).

## Administração arrumada (22 de dezembro de 2026)

- **Análise** (`app/painel/admin/analise`, contas em `lib/data/analise.ts`):
  junta Este mês, Agora, Relatório e Relatório comercial, sem números
  repetidos. Filtros em cima: estúdio, Dia/Mês/Ano com setas, e "O que
  ver" (Tudo, Clientes, Leads e vendas, Financeiro, Treinos). Cada número
  mostra Fátima/Leiria e a variação face ao período anterior; com o
  período a decorrer, o anterior corta-se no mesmo dia. As rotas antigas
  redirecionam para aqui.
- **Equipa**: Equipa, Avaliação (`/instrutores`), Horas e Férias e fecho
  continuam rotas separadas, mas com o mesmo cabeçalho e separadores
  (`components/SeparadoresEquipa.tsx`) e uma só entrada no menu (a pasta
  acende nas quatro rotas com `tambem` em `AdminNav.tsx`).
- **Definições** são área técnica: listas compactas, uma linha por
  definição (`components/ListaDefinicoes.tsx`). Serviços / Produtos em
  grelha tipo folha de cálculo; o "Guardar" só aparece na linha alterada
  (`servicos/LinhaForm.tsx`, a `key` da linha inclui os valores gravados).
- Localmente, Horas, Contas e a lista da Equipa precisam da chave de
  serviço do Supabase (não existe na cópia local): Horas e Contas não
  abrem e a Equipa mostra também as contas partilhadas.
- **Desenho da Visão geral também na Análise e na Equipa** (22 dez 2026,
  pedido do Rafael: "só quadradinhos, pouco fácil de interpretar"). Peças
  partilhadas em `components/painel/`: `CartaoNumero` (cartão com número a
  contar, variação, divisão por estúdio e linha de tendência; `destaque` é
  o dourado), `Tendencia`, `MapaOcupacao` e `BarrasPessoas` (barras por
  pessoa com parte mais escura e marca de meta). Na Análise, cada tema é
  uma fila de 4 cartões + gráficos dos 12 meses (`mesesDoGrafico`); o
  primeiro cartão do primeiro tema visível é o dourado. A variação em %
  não aparece quando o período anterior é zero ou negativo.
- **Período por tema na Análise** (22 dez 2026): cada tema tem Dia/Mês/Ano
  e setas junto ao título (parâmetros `fp/fd`, `cp/cd`, `lp/ld`, `tp/td`).
  "Igual ao topo" volta a juntar o tema. Mudar o período em cima apaga as
  datas próprias e uniformiza a página. Os dados carregam uma vez por
  período diferente.
- **Definições densas**: classe `.definicoes-densas` (em `globals.css`) nas
  cinco páginas: campos de 24 px, letra 13 px, títulos de secção mais
  juntos; a explicação de cada linha fica na mesma linha do nome.
- **Finanças no desenho da Visão geral** (22 dez 2026): as páginas
  Financeiro, Pagamentos, Vouchers, Despesas (e subpáginas), Faturação,
  Faturas e Simulador usam o cabeçalho curto `components/painel/CabecalhoPagina.tsx`
  ("← Resumo", título, botões na mesma linha, uma linha só com dados).
  Números em `StatCard` (o primeiro dourado), listas por método/plano em
  `BarrasPessoas`. O menu continua a ser a navegação (sem separadores).
- **Sem informação repetida**: o Financeiro deixou de mostrar o que já está
  na Análise — treinos dados (cartão e gráfico), clientes pagantes,
  novos/perdidos, base de clientes, mensalidades por mês (MRR/ARR), saídas
  (churn) e o gráfico receita/despesas por mês. Fica o detalhe financeiro:
  receita, resultado, valor do cliente (ARPU, LTV, vida média),
  projeções, composição, conta de exploração, evolução anual, sazonalidade.
  O ficheiro CSV continua com todas as colunas.
- **Finanças em quatro páginas** (22 dez 2026): Financeiro (Resumo · E se…),
  Pagamentos (Pagamentos · Vouchers), Despesas e Faturação (Do mês · Por
  validar · Emitidas · Rejeitadas). Os separadores estão em
  `components/painel/SeparadoresFinancas.tsx` e vão no cabeçalho
  (`CabecalhoPagina` prop `separadores`; na Faturação partilhada com a
  Coordenação só a Administração os passa). As rotas antigas
  (`/simulador`, `/vouchers`, `/faturas`) continuam: o menu junta-as com
  `tambem`. O Simulador ficou separador e não secção do Financeiro porque
  carrega leads e horas de todos os meses e tornaria o Financeiro lento.

## Definições no desenho das Finanças (22 dez 2026)

- Cabeçalho igual às outras páginas da Administração ("← Resumo", título
  grande, separadores). Contas passou para dentro de Acessos (separadores
  Contas / Proteção e faturação). Auditoria com cartões dos últimos 7 dias.
  Os separadores de todas as páginas estão em
  `components/painel/SeparadoresAdmin.tsx`.

## Páginas dos estúdios no mesmo desenho (22 dez 2026)

- Pedido do Rafael: melhorar o aspeto "o mais longe possível". Os números
  das páginas dos estúdios usam todos o mesmo cartão baixo
  (`components/painel/NumeroBaixo.tsx`): Início, Pagamentos, Presenças,
  Leads, Treino Acompanhado / Pilates, Registo de Horas. O cartão dourado
  é o número principal; o vermelho só quando há algo a tratar.
- Blocos com cantos de 16 px e a sombra leve (`rounded-2xl … shadow-card`)
  em todas as páginas dos estúdios. Exceções: menus da barra, janela da
  Agenda e tablet de check-in.
- Alertas: uma linha por alerta com "Visto / Resolver / Adiar…" à direita
  (antes um cartão alto por alerta).
- Subtítulos sem repetir os números dos cartões (Pagamentos); textos
  explicativos em `<Ajuda>` (Abertura / Fecho).
- As cores da ficha de presenças (verde, vermelho, amarelo) ficam: são as
  do calendário.

## Barra de correr da página (23 dez 2026)

- A barra do lado direito é a do documento (`html`), fora do tema: no
  tema escuro ("contraste") era quase preta e não se via. Agora
  `html:has(.contraste)::-webkit-scrollbar*` a põe clara, com 12px.
  O Chromium sem ecrã não desenha barras, por isso não dá para a ver
  em imagens de teste.
- "Quem fez?" (`components/BotaoQuemFez.tsx`, 23 dez 2026): a lista de
  nomes abre num portal no corpo da página (fixa, opaca, por cima de
  tudo; sobe se não couber em baixo). Dentro do cartão dos Alertas era
  cortada e só se via o primeiro nome. Os nomes submetem pelo `form=`.
- Filtros das listas (23 dez 2026): peça comum
  `components/filtros/FiltrosEscolha.tsx` (pesquisa + listas com caixas,
  várias escolhas por categoria; vazio = todas; filtra no ecrã). Listas
  em componentes de cliente usam `Multi` + `passaFiltro`; listas feitas no
  servidor usam `FiltrosDaLista` com `data-lista`, `data-linha`,
  `data-pesquisa`, `data-f-<chave>` e `data-bloco` (esconde o bloco vazio).
  Está em: Pagamentos e Vouchers (Administração), Clientes, Lista de leads,
  Faturação (Emitidas e Rejeitadas) e Despesas.
- Reorganização dos estúdios (23 dez 2026, pontos 1 a 6 aprovados):
  separadores em cima das páginas que vivem juntas
  (`components/painel/SeparadoresEstudio.tsx`, posto no layout do
  estúdio): **A tratar** = Alertas + Tarefas + Mensagens (no menu, Alertas
  chama-se "A tratar" e soma os números); **Aulas** = Resumo + Treino
  Acompanhado + Pilates; **Resultados** (o módulo `objetivos` passou a
  chamar-se assim no menu) = Objetivos + Relatório + Retenção + Comercial.
  Cada página guarda o endereço e o acesso; só aparecem os separadores que
  a conta pode abrir (Relatório só para a gestão). Um módulo só sai do
  menu se a conta puder abrir o de cima (`SEPARADOR_DE` no layout).
  Início: só Pendências, Alertas, Leads novas e os aniversários da semana
  (com o treino de cada pessoa ou "sem treino marcado",
  `aniversariosDaSemana` em `lib/data/aniversarios.ts`). Agenda: 🎂 antes
  do nome no dia de anos. O fecho de caixa passou para dentro do cartão
  "Fecho" da Abertura / Fecho. A página dos Aniversários continua, como
  calendário, pelo botão em Clientes e pelo título do cartão do Início.
- Coordenação (23 dez 2026, pontos 7 a 10): o menu passou a ter "A
  tratar" (Tarefas + Pendências), "Comercial do dia" (Leads do dia +
  Sessões experimentais) e "Equipa" (Horários + Horas da equipa), com
  separadores em cima (`components/painel/SeparadoresCoordenacao.tsx`;
  `tambem` em `PillNavLink` e `MenuTelemovel` acende a entrada). Na
  Faturação da Coordenação só se confirmam recebimentos e se pedem
  faturas: os botões de emitir saem (`podeEmitir={false}` em
  `components/faturacao/Faturacao.tsx`); emitir é na Administração.

## Auditoria de 24 de dezembro de 2026 (gestão)

- O anel de foco (teclado) e a transição geral estão em `@layer base`
  em `app/globals.css`: as classes dos componentes ganham (antes o foco
  deixava os botões redondos quadrados). O foco é um `outline`.
- O aviso de sair sem guardar (`hooks/useAvisoSairSemGuardar.ts`) pergunta
  sempre numa folha da app ("Sair sem guardar"), nunca com `confirm()`.
- Há páginas próprias em português para erro (`app/painel/error.tsx`,
  com "Tentar outra vez") e para página inexistente (`app/not-found.tsx`).
- Cores dos estados (decisão do Rafael, 24 dez 2026, proposta B): no
  Calendário da Administração, nas Despesas e nas Horas cada estado tem
  forma e símbolo próprios e só o que está pago leva verde (hexadecimal,
  porque a paleta reduzida troca os verdes por cinzentos). Paga/aprovado:
  verde com visto; por pagar/a vencer/submetido: contorno dourado com
  relógio; em atraso: vermelho cheio com "!"; tarefa: preto; pagamento:
  dourado com €; outro: cinzento claro; recorrente por lançar: tracejado.
  As classes estão em `lib/estiloEstado.ts`.
- Resumo da Administração (24 dez 2026): sem os gráficos que a Análise já
  tem (receita e despesas, funil das leads, ocupação por hora). Fica o
  "Para hoje", os quatro números (receita, clientes ativos e leads abrem o
  tema na Análise; pagamentos em atraso abre os Pagamentos), as
  mensalidades em dia e os dois estúdios lado a lado.
- Agenda (24 dez 2026): um só formulário, a janela da Agenda. "+ Evento"
  abre-a (`BotaoNovoEvento.tsx`; na vista do mês vai para a semana com
  `?novo=1`). `/agenda/novo` e `/agenda/<id>` já não têm página própria:
  reencaminham para a Agenda com a janela aberta (`?evento=<id>`).

## Aspeto "clean" no tema claro (25 dez 2026)

Pedido do Rafael, com imagens de um painel creme e dourado ("gostava que a
app tivesse mais este aspeto clean"). Feito só no tema claro, na base
(`app/globals.css`, bloco "Aspeto clean"), por isso vale para todas as
páginas da gestão; o tema escuro não mudou.

- Fundo creme quente (`#eeeae2`) com brilho dourado suave no canto de
  baixo à direita; cartões quase brancos (`#fbfaf7`), linhas e sombras
  quentes e muito leves; `rounded-2xl` passa a 1,375rem no tema claro.
- Barra de cima clara no tema claro, com o logótipo preto
  (`public/logo-preto.png`); no escuro continua escura com o dourado
  (`classeCabecalho` e `logotipoDoTema` em `lib/tema.ts`). Na barra clara
  o separador ativo da Administração é uma pílula escura.
- Saudação do dia ("Boa noite, Rafael") em letra normal, não negrito.
- Visão geral: "Para hoje" num cartão escuro, números em círculo dourado
  (vermelho se urgente).

## Liquid Glass na gestão (28 dez 2026)

Pedido do Rafael: botões com requinte, vidro como no iOS 26, animações
onde fazem sentido. Tudo no bloco "Liquid Glass" no fim de
`app/globals.css`.

- Materiais `.vidro`, `.vidro-espesso`, `.vidro-fino` com tokens
  `--vidro*` (claro no `:root`/`.claro`, escuro em `.contraste`/`.dark`,
  claro outra vez nas ilhas brancas). Os menus em portal estão fora da
  classe do tema, por isso o `:root` tem os valores claros.
- Vidro só em barras (cima, mini-barra, barra de baixo), menus
  (`.vidro-popover`) e na folha "Mais" (`FolhaInferior vidro`). Nunca em
  cartões, linhas, botões ou caixas com `fixed` lá dentro.
- Molas `--mola` e `--mola-viva` (`linear()`, com recuo para
  `--curva-suave` e `ease-out` em "Reduzir movimento").
- Botões: classes `.botao` + `-principal/-secundario/-discreto/-perigo/
  -perigo-suave` para código novo; uma "ponte" dá o aspeto novo aos
  botões antigos `rounded-full bg-brand`, `bg-red-600` e
  `border-border-strong bg-surface` (fora as pílulas com `aria-current`
  ou `.barra-item`).
- No tema escuro os cartões brancos passaram de 78 % para 96 % opacos
  (a letra secundária estava a 3,9:1).
- `IndicadorSegmento` aceita `seletor`, `alvoToque`, `classe` e
  `vertical`: serve a gota da barra de baixo e a pílula dourada que
  desliza na barra de cima dos estúdios (`data-pilula`).
- `NumeroQueConta`: quando o valor muda na mesma página (outro período),
  conta do anterior para o novo; ao chegar à página conta de 0, como o
  Rafael pediu (o anterior fica no estado do próprio componente, nunca
  entre páginas).
- A ponte dos botões não toca no que está dentro de `data-sem-ponte`: a
  GrelhaHorarios, o tablet de check-in e a janela de evento da Agenda.
  Ao passar o rato, dourado e vermelho escurecem (`brightness(0.92)`).
- A gota da barra de baixo clareia no tema claro (`--gota`, branco a
  70 %), para o rótulo dourado ficar ≥ 4,5:1.
- Ficou de fora: `<ViewTransition>`; calhas dos segmentos com vidro fino
  (a pastilha branca perdia contraste); pílula a deslizar na
  Administração e na Coordenação.

## Temas Areia do Deserto e Gala Nogueira (decisão de 28 dez 2026)

Decisão do Rafael: nos computadores dos estúdios e nos telemóveis, o tema
**claro é a Areia do Deserto** (opção 2: mais leve, cansa menos) e o
**escuro, opcional, é o Gala Nogueira**. **Acabou a "paleta reduzida"**:
cada estado tem a sua cor (antes verde, azul e roxo eram todos cinzentos).

- Classes do tema: `.claro` (Areia) e `.contraste` (Gala), escolhidas em
  `lib/tema.ts` (não mudou). Tokens em `app/globals.css`, no início.
- **Areia**: fundo `#ede3d1`, cartões creme `#fffcf6`, letra `#2a1c12`,
  secundária `#6a5140` (7,2:1). Botão principal em nogueira com letra creme.
- **Gala**: fundo quase preto `#060504` com brilho quente (`--bg-glow`),
  cartões de vidro escuro, letra `#f8f2e6`. Botão principal em ouro
  champanhe com letra escura. No escuro **tudo é escuro** (cartões, campos,
  barras): só `.bg-white` e `.ilha-clara` ficam ilhas claras (ex.: o cartão
  dourado). A classe antiga `.ilha` já não faz ilha clara.
- `.contraste` liga as variantes `dark:` (como `.dark`), menos dentro das
  ilhas claras.
- **Cores dos estados** (letra ≥ 4,5:1 nos dois temas), em classes Tailwind
  `text-…`, `bg-…-fundo`, `border-…-borda`, `bg-…-cheio`:
  `sucesso` (salva), `atencao` (mel), `erro` (rubi), `info` (petróleo),
  mais `nogueira`, `areia`, `realce` (terracota). As famílias do Tailwind
  (`emerald`, `amber`, `red`, `blue`, `zinc`…) passam a escalas da casa: o
  que já existe muda sozinho, mas o novo usa os nomes acima.
- `PALETA` (`lib/data/constantes.ts`) dá pares em variáveis do tema
  (`var(--sucesso)`, …), nunca hexadecimais: não lhes juntar transparência
  à mão (usar `color-mix`). Leiria passou de cinzento a nogueira.
- **Gráficos**: paleta "RC Luxo" em `lib/data/coresGrafico.ts` (`SERIE`,
  `COR`, `RECEITA`/`DESPESA`, `ESTADO`, `SEQ`). A cor segue a entidade:
  Fátima ouro, Leiria nogueira. Nunca duas escalas no mesmo eixo. Não pôr
  lado a lado ouro com terracota nem safira com ametista (daltonismo).

### Classes de componentes (em vez de juntar classes à mão)

```tsx
<button className="botao botao-primario">Guardar</button>      // também botao-secundario, botao-perigo, botao-fantasma
<button className="botao botao-secundario botao-pequeno">…</button>
<button className="botao-icone botao-icone-perigo" aria-label="Apagar">×</button>
<input className="campo" />  <select className="campo" />  <textarea className="campo" />
<label className="rotulo-campo">Nome</label>
<div className="cartao">…</div>                                 // cartao-compacto para p-3
<a className="cartao-numero tom-sucesso" href="…">               // 60 px no claro, 68 px no escuro
  <span className="cartao-numero-icone"><Icone /></span>
  <span className="cartao-numero-texto">
    <span className="cartao-numero-rotulo">Ativos</span>
    <span className="cartao-numero-valor">128</span>
  </span>
</a>
<span className="pilula pilula-sucesso">Pago</span>            // -atencao, -erro, -info, -nogueira, -areia, -neutra, -marca
<p className="aviso aviso-erro" role="alert">…</p>             // -sucesso, -atencao, -info
<div className="segmentado"><button aria-pressed="true">Mês</button>…</div>
<p className="vazio">Sem pagamentos neste mês.</p>
```

- `SubmitButton` não muda de largura a enviar: a rodinha fica por cima do
  rótulo. A ponte que dá aspeto aos botões antigos continua e respeita
  `data-sem-ponte`.
- `TituloSeccao`: letra sempre nogueira; a família só pinta o ponto.
- A folha de confirmação usa o tema (vidro). O "Cancelar" vai na cor do
  texto (era azul do iOS) e a ação em dourado (em rubi se apaga).
- Esqueletos de carregamento com a forma das páginas:
  `components/painel/Esqueleto.tsx`, usados em `app/loading.tsx` e nos
  `loading.tsx` de `painel`, `painel/admin`, `painel/coordenacao` e
  `painel/[estudio]`.

## Arranque e entrada num estúdio (pedido de 30 dez 2026)

- Na primeira carga da página (abrir a app), os `loading.tsx` de `painel`,
  `admin`, `coordenacao` e `[estudio]` mostram o ecrã de arranque
  (`components/EcraDeArranque.tsx`): o símbolo a respirar, uma barra a
  correr e frases que mudam, só com CSS. Um script no `<head>` põe
  `html[data-arranque]`; sai quando a página a sério substitui o ecrã.
  Nas navegações dentro da app continua o esqueleto.
- Na escolha do estúdio, o cartão tocado ganha contorno dourado a respirar,
  os outros recuam e "Entrar" passa a "A abrir…" (`components/AoAbrir.tsx`,
  classes `cartao-entrada` e `grelha-entrada`).

- Barra de cima no iPhone (30 dez 2026): com a gestão aberta a partir do
  ecrã principal, a página começa por baixo da hora/bateria e a barra de
  cima ficava escondida. O invólucro sticky do topo (estúdio, Administração,
  Coordenação) tem a classe `topo-seguro`: desce `env(safe-area-inset-top)`
  e pinta essa faixa com o vidro. Barras sticky com `top-[Npx]` por baixo
  do topo somam o mesmo valor.
