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
