# Notas do projeto (memória entre sessões)

Última atualização: 21 de dezembro de 2026.

Este ficheiro é lido no arranque de cada sessão do Claude Code: tem só o que
vale para todo o trabalho. O detalhe de cada funcionalidade está em
`docs/notas/` (índice abaixo) e lê-se só quando se mexe nessa parte. Quando
uma regra mudar ou uma decisão for tomada, atualizar o ficheiro certo no
mesmo commit. Manter este curto: uma funcionalidade nova vai para o ficheiro
do tema, aqui só entra uma linha no índice.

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
- Não lhe enviar imagens (pedido de 28 dez 2026). As imagens de verificação
  são só para mim; descrever-lhe o que mudou por palavras.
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
    Ao entrar, o dono vai para a grelha de painéis (`/painel`), nunca
    direto para a Administração (pedido de 31 dez 2026).
11. A ação `enviarSmsTeste` não verifica quem a chama. O Rafael disse para não
    mexer nela; não a usar nem a "corrigir" sem ele pedir.

## Gastar poucos tokens (pedido de 21 de dezembro de 2026)

O Rafael pediu para não ler a aplicação toda em cada sessão.

- Não explorar o repositório "para conhecer". Partir do índice abaixo, ir
  ao ficheiro do tema e só depois ao código que ele aponta.
- Procurar com Grep (nome da função, texto do ecrã) e ler só as linhas
  precisas (`offset`/`limit`), não ficheiros inteiros. Não reler o que já
  se leu nem o que se acabou de editar.
- Não lançar agentes para explorar.
- Saídas curtas: `tail`/`grep` nos testes e no build (só o resumo e os
  erros), `select` só das colunas precisas, `limit` nas consultas.
- Imagens: as de verificação para mim com `deviceScaleFactor: 1` e só a
  parte do ecrã que interessa; só as que vão para o Rafael a 2.
- Correr a suite inteira (testes, build) uma vez antes do commit, não a
  cada pequena mudança; durante o trabalho, só os testes do ficheiro
  mexido.

## Índice: onde está cada coisa

| Tema | Notas | Código principal |
|---|---|---|
| App do cliente, sincronização, avisos, lista de espera, voucher, QR | `docs/notas/app-cliente.md` | `app-clientes/`, `lib/appClientes/` |
| Pagamentos, taxas, fecho de caixa, receita, faturas, ZS Go | `docs/notas/pagamentos.md` | `lib/data/taxas.ts`, `lib/data/fechoCaixa.ts`, `lib/data/receita.ts`, `lib/faturacao/` |
| Nutrição | `docs/notas/nutricao.md` | `app/painel/[estudio]/nutricao`, `lib/data/nutricao.ts` |
| Treinos a mais, presenças, avaliação física, data de saída | `docs/notas/treinos.md` | `lib/data/treinosAMais.ts`, `lib/data/resumoTreinos.ts` |
| Leads, Leads do dia, Aulas de grupo | `docs/notas/leads-aulas.md` | `app/painel/[estudio]/leads`, `lib/data/leadsDoDia.ts` |
| Equipa, férias, dias fechados | `docs/notas/equipa.md` | `app/painel/admin/equipa`, `app/painel/admin/ferias` |
| Aspeto, animações, Visão geral | `docs/notas/aspeto.md` | `app/globals.css`, `app/painel/admin/page.tsx` |
| SMS e lembretes | `docs/notas/sms.md` | `vercel.json`, `app/api/cron/` |
| Inventário dos consumíveis | `docs/notas/inventario.md` | `app/painel/coordenacao/inventario`, `lib/data/inventario.ts` |
| Agentes diários, skills | `docs/notas/agentes-skills.md` | `.claude/skills/` |

## Aspeto: o essencial (detalhe em `docs/notas/aspeto.md`)

- Linha visual próxima do iOS; mudanças seguem o que existe. Cores e letra
  atuais ficam (dourado da marca, letra do sistema).
- Confirmações ficam todas, em folha da app (`components/confirmar.tsx`).
  Nunca `window.confirm` nem `window.alert`.
- Pouco texto no ecrã: subtítulos só com dados; explicações em `<Ajuda>`.
- A grelha dos Horários não se mexe sem ele pedir. Mostrar-lhe imagens
  antes de publicar mudanças de layout de que ele não deu exemplo.
- Animações de página e janela nunca com `both` nem `forwards`.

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
`npx eslint app components lib`, `npx vitest run` (88 ficheiros, 716 testes),
`env -u AI_AGENT -u CLAUDECODE npm run build` e depois `rm -rf .next`.

Na app do cliente (`app-clientes/`): `npx eslint .`, `npx vitest run` (6
ficheiros, 40 testes) e o mesmo build.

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

## Ligação entre as apps: o mínimo

- A gestão copia para a app do cliente os dados das contas ativas, de
  minuto a minuto (`/api/cron/app-clientes`, `lib/appClientes/`). Um
  pedido na app avisa logo a gestão (gatilho `avisar_gestao`).
- A app só mostra aulas dos serviços em que o cliente está inscrito (não
  Inativo na gestão). Se "não aparecem aulas", ver primeiro os serviços
  do cliente.
- As funções `sync_…` da base da app estão abertas ao papel `anon` de
  propósito. Retirar essa permissão parte a sincronização.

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

## Por decidir (à espera do Rafael)

- Data de saída estimada para os 273 clientes já Inativos.

- Aprovar o texto do SMS de recurso dos avisos de horário e ligar o envio
  (`config.app_avisos_sms`).

- Apagar o balde de ficheiros `albuns` (vazio e privado) no painel do Supabase
  da gestão, em Storage. Sobrou de um álbum de fotos que ele não quis dentro
  da app; as tabelas já foram apagadas a 10 de dezembro de 2026. Por SQL não
  dá: o Supabase protege as tabelas de Storage.
- Planos de treino ligados a uma aula específica, e não só ao cliente.
- Domínio próprio: em janeiro de 2027, depois de falar com quem fez o site.
- Atualização de segurança do Next.js: foi mencionada, ele ainda não pediu.
- Rever o consumo da Vercel: lembrete marcado para 14 de dezembro de 2026.
- Dois registos por acertar na gestão: Luis Pereira e Tiago Henning continuam
  como "experimental agendada" com a data já passada.
- Faturação: preencher uma vez o método do ZS Go para "Numerário"
  (Administração → Acessos) e os artigos que faltam (Serviços / Produtos:
  inscrição, seguro, reativação e as mensalidades além do Treino
  Personalizado). Até
  lá, essas faturas aparecem com "Rever" e não saem em lote.
