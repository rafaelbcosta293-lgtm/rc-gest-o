# Pagamentos, caixa e faturação

Detalhe das funcionalidades. Ler só quando se trabalha nesta parte.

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
- 22 dez 2026: os códigos dos artigos (mensalidades e taxas) passaram para
  Serviços / Produtos, no bloco "Códigos nas faturas (ZS Go)", junto do que
  se vende. Em Acessos ficam só os métodos de pagamento. O mesmo campo
  (`components/faturacao/CampoZsgo.tsx`) e a mesma ação nas duas páginas.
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
- **Fecho esquecido** (pedido de 24 de dezembro de 2026: em Leiria um
  pagamento de 45 € em numerário ficou num dia sem fecho e não aparecia no
  fecho seguinte). O fecho faz-se sempre dia a dia. Se um dia com
  movimentos (pagamento, venda, saída ou outro) ficou sem fecho depois do
  último fecho, a página mostra um aviso e o botão "Fazer o fecho de
  dd/mm" (`?dia=`); o fecho de hoje só fica disponível depois desse. O
  fecho em atraso usa os registos desse dia e o saldo do fecho anterior;
  pode-se registar sangrias e outros nesse dia. Se o fecho de hoje já
  existir, é preciso reabri-lo primeiro. A gestão recebe o aviso "feito
  com atraso" (`lib/data/diaPorFechar.ts`, `diaDoRegisto` em
  `fecho-caixa/actions.ts`). Os tipos de aviso `fecho_caixa_reaberto` e
  `fecho_caixa_atrasado` só existem desde 24/12 (antes o aviso de
  reaberto não chegava à gestão).
- Os instrutores só veem o que a Administração lhes der: normalmente
  horários e treinos, não o fecho de caixa. Quem abre o fecho com o papel
  `pt` (por exemplo as contas dos estúdios) só vê os totais do numerário. Os totais de MB Way, TPA, do dia e das vendas
  de hoje só aparecem à gestão (admin e Coordenação). O valor de cada
  pagamento aparece a todos.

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

## Data das faturas (23 dez 2026)

- Pedido do Rafael: uma fatura nunca sai com data anterior a hoje
  (`dataDaFatura` em `lib/data/faturas.ts`, aplicada em
  `lib/faturacao/emitir.ts`, por isso vale para a emissão uma a uma e em
  lote). Motivo: o contabilista fecha o mês e o ZS Go exige datas por
  ordem na série.
- Só para informação, ficam como estavam: a data real do pagamento ("pago
  …" na lista e "Pago a … · a fatura sai com a data de hoje" no editor) e
  o mês a que se refere, na descrição da linha da mensalidade.

## Métodos de pagamento no ZS Go (23 dez 2026)

- O MB Way saía como Transferência: em Acessos as duas linhas tinham o
  mesmo código, porque emitir uma fatura gravava o método escolhido no
  editor por cima do de Acessos. Agora:
  - o método define-se só em Administração → Acessos, escolhido pelo nome
    que o ZS Go lhe dá (lista do próprio ZS Go; sem resposta, fica o campo
    do código);
  - emitir já não grava o método;
  - `completarComConfig` usa sempre o método de Acessos, também nos
    pedidos pendentes que já tinham outro guardado.
- 2 faturas MB Way já emitidas saíram como Transferência (corrigir no ZS
  Go, se o contabilista quiser).

## Artigo do ZS Go por mensalidade (23 dez 2026)

- Cada plano de mensalidade pode ter o seu artigo: Serviços / Produtos →
  "Artigo de cada mensalidade" (config `zsgo_produto_plano_<id do plano>`,
  `chavePlano`). Vazio = usa o artigo do serviço.
- As linhas de mensalidade guardam `plano_id` (também nos vouchers). Os
  117 pedidos pendentes de 23 dez receberam o `plano_id` por SQL (só essa
  chave; os artigos não mudaram).
- `completarComConfig`: o artigo do plano manda sempre, também nos
  pendentes. Emitir pelo editor lembra o artigo no plano.
- O editor passou a enviar `linha_servico` e `linha_plano` (antes perdia
  o serviço e, ao emitir, gravava o artigo no do Treino Personalizado).
- Artigos e métodos escolhem-se pelo nome, em listas do próprio ZS Go.

## Emitir selecionadas (23 dez 2026)

- Em Administração → Faturação → Por validar, cada pedido tem uma caixa
  (`CaixaSelecao`, ligada pelo atributo `form` ao formulário
  `emitir-selecionadas`). "Emitir selecionadas" (`emitirSelecionadas`)
  emite pela ordem da lista, até 40 de cada vez (`maxDuration` 300).
- Sai o rascunho guardado de cada pedido, completado com o método e o
  artigo de config. O que se mudou no editor sem "Guardar rascunho" não
  vai. Uma falha não trava as seguintes.

## Correção de valores de pagamentos

- Um gatilho (`restringir_edicao_pagamentos`) só deixa a gestão
  (`e_gestao()`, papel admin/studio_manager da sessão) mudar o valor de um
  pagamento. Por SQL sem sessão é recusado; a app não tem ecrã para isso.
- Filtros em "Por validar" (23 dez 2026): forma de pagamento, pack (plano
  do pagamento, ou categoria da venda), estúdio, mês do pagamento e
  contribuinte (com / sem). Em cada um escolhem-se várias opções (lista
  com caixas); vazio = todas. No endereço vão repetidos (`metodo`, `pack`,
  `est` = id do estúdio, `mes`, `nif`) (`FiltrosFaturas.tsx`,
  `lib/data/filtrosFaturas.ts`). Filtram no servidor sobre até 500
  pedidos. "Selecionar todas" marca só as que se veem. Depois de emitir
  selecionadas, a lista volta com os mesmos filtros.
- `emitirPedido` recusa pedidos cujo pagamento ou venda foi anulado
  depois do pedido (antes só havia o aviso e o lote deixava sair).
- Pesquisa em "Por validar" (23 dez 2026): caixa "Procurar nome, NIF,
  pack…" nos filtros. Procura no ecrã, sem recarregar (cada cartão tem
  `data-pesquisa`, texto sem acentos), para não perder a seleção; todas
  as palavras têm de bater. "Selecionar todas" só marca as que se veem.
- "Rejeitar selecionadas" (23 dez 2026): na mesma barra, com um motivo
  opcional para todas (`rejeitarSelecionadas`). Só mexe em pedidos ainda
  pendentes ou com erro; mantém os filtros ao voltar.
- Pagamento anulado → pedido de fatura rejeitado sozinho (23 dez 2026):
  gatilho `rejeitar_fatura_de_anulado` em `pagamentos` e `receitas_outras`
  (migração `20261223150000_…`). Só pedidos pendentes ou com erro; motivo
  "Pagamento anulado: <motivo>". Fatura já emitida não se mexe: a página
  avisa para fazer nota de crédito no ZS Go.
- Pagamento sem forma de pagamento (23 dez 2026): o cartão da fatura em
  "Por validar" mostra "Escolher… / Gravar" (`definirMetodoPagamento`).
  Grava no pagamento (só se estiver vazio; fica na auditoria) e na fatura,
  com o método do ZS Go das Definições. Vinham do antigo botão de seguro
  (nota "Pagamento do seguro"), que não pedia método; o registo atual pede.

- Calendário da Administração (pedido de 29 dez 2026): cada lembrete tem
  "Editar", que abre o formulário do lado com os dados dele
  (`?editar=<id>`). Num lembrete que se repete, a mudança vale para todas
  as ocorrências; as já dadas como feitas continuam feitas.
