# Inventário dos consumíveis

Pedido do Rafael a 28 de dezembro de 2026. Página na Coordenação
(`app/painel/coordenacao/inventario`), com um separador por estúdio.

- Tabelas `inventario_produtos` (nome, categoria, unidade, quantidade, mínimo,
  notas, data da última contagem) e `inventario_movimentos` (contagem,
  entrada, saída, com antes e depois). Só a gestão (`e_gestao`) e o estúdio
  da pessoa (`tenho_estudio`).
- Cada produto tem o seu mínimo ("Avisar com"). Quantidade igual ou abaixo do
  mínimo: "A terminar"; zero: "Esgotado" (alerta Crítico).
- Alerta: regra `inventario_a_terminar` em `alerts`, ligado pela coluna
  `alerts.inventario_produto_id`. Um só por produto enquanto não estiver
  Resolvido; fecha-se sozinho quando o produto é reposto acima do mínimo.
  Os alertas sem papel são vistos pela gestão (admin e studio_manager).
- Página em lista (pedido de 28 dez 2026: "modo de lista, compacto e
  intuitivo"): uma linha por produto, agrupada por categoria, com a
  quantidade e o "Avisar com" editáveis na própria linha. Uma barra
  "N linhas mudadas · Desfazer · Guardar" grava tudo de uma vez
  (`guardarLista`); mudar a quantidade conta como contagem. O lápis abre
  nome, categoria, unidade, notas e Apagar. Os campos das linhas ligam-se
  ao formulário `inv-lista` pelo atributo `form=`, para caberem outros
  formulários dentro da lista.
- O menu da Coordenação mostra o número de produtos a terminar.
- Lógica e testes: `lib/data/inventario.ts`, `lib/data/inventario.test.ts`.

## Contagem nos estúdios (pedido de 30 dez 2026)

- A contagem passou para cada estúdio: módulo `inventario` em
  `/painel/[estudio]/inventario` (entra nos módulos de omissão das contas
  pessoais; quem tem lista própria de módulos precisa que a Administração
  o ligue em Contas). Os instrutores escrevem as quantidades; "Contei tudo"
  grava a lista inteira, o Guardar da barra só as linhas mudadas.
- A gravação passa pela função `contar_inventario(p_estudio, p_contagens)`
  (security definer): confirma `tenho_estudio` e só mexe na quantidade,
  `contado_em` e `contado_por` (coluna nova), com o movimento "contagem".
  A política `ver_inventario_produtos_estudio` deixa ver a lista a quem é
  do estúdio; criar, apagar e mudar o mínimo continua só na gestão.
- Na Coordenação a quantidade deixou de se editar: mostra o que foi
  contado, quando e por quem. Um produto novo pode ser criado logo nos
  dois estúdios ("Criar também em…"); a quantidade é opcional e, sem ela,
  fica "Por contar" e não dá aviso até à primeira contagem.

## Unidades, calendário da contagem e observações (30 dez 2026)

- A unidade escolhe-se de uma lista fixa (`UNIDADES` em
  `lib/data/inventarioAgenda.ts`: un., caixa, pack, maço, rolo…). Os nomes
  deixaram de levar "(Pack)", "(caixa)": passou tudo para a unidade.
- Calendário por estúdio na tabela `inventario_agenda` (meses 1/2/3/6/12,
  "ao dia N" até 28 ou "na 1.ª–4.ª/última <dia da semana>", e o mês da
  primeira contagem). Edita-se na Coordenação ("Marcar quando se conta");
  o estúdio vê a próxima data no topo do Inventário.
- No dia marcado abre-se um alerta `inventario_contagem` (papel `pt`, um por
  estúdio), pela corrida horária `/api/cron/alertas`. Fecha quando alguém
  carrega em "Contei tudo" depois desse dia (contagem `completa`).
- Cada gravação fica em `inventario_contagens` (quem, quando, quantos
  produtos, se foi completa, observações até 1000 caracteres). A função
  `contar_inventario` ganhou `p_observacoes` e `p_completa`. A Coordenação
  mostra as 6 últimas em "Últimas contagens".
