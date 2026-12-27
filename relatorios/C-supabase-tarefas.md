# Agente C: tarefas automáticas, capacidade do Supabase gratuito e organização das contas

## Resumo para o dono

1. **Cabe tudo no Supabase gratuito, mas há uma urgência.** O histórico do relógio interno da base de dados (`cron.job_run_details`) já ocupa 88 MB dos 149 MB da `rc-gestao` e cresce cerca de 80 MB por mês. Sem limpeza, a base passa o limite de 500 MB por volta de maio de 2027. A correção é um SQL de 10 minutos; depois disso a RC fica em ~80 MB e cresce poucos MB por mês.
2. **O GitHub Actions não cumpre horários.** Medi os últimos 7 dias:
   - os alertas "de hora a hora" correram 28 vezes em vez de 168;
   - as "presenças de 15 em 15 min" correram 29 vezes em vez de 672;
   - as tarefas diárias chegaram com 4 a 9 horas de atraso.
   Por causa disso, o histórico de KPIs está a ser gravado com a data errada (prova na secção de inventário). **O único relógio deve passar a ser o pg_cron do Supabase.** Já funciona e é gratuito.
3. **A Vercel não é só o alojamento.** Também são da Vercel 6 tarefas agendadas no `vercel.json` (lembretes por SMS, aniversários, arquivo mensal) e o armazenamento das cópias de segurança e dos PDFs mensais (Vercel Blob). Tudo isto tem de mudar antes de cancelar. O código para o fazer está pronto.
4. **Cópias de segurança:** o plano Free não faz cópias automáticas. Proponho uma cópia diária, cifrada, num repositório GitHub **privado** só para isso. Fica pronta.
5. **Contas:** manter as duas bases da RC separadas (não as juntar). A Fatijardins vai para a conta da própria Fatijardins. O site da RC não precisa de base própria. A app pessoal precisa de uma vaga: só é legítimo pô-la na conta de um familiar se essa pessoa for mesmo dona da app.
6. **O repositório deve passar a privado.** Depois desta mudança deixa de precisar dos minutos grátis do GitHub, e hoje expõe código, esquema da base e regras de segurança de um negócio real.

---

## Missão A: inventário do que corre sozinho

O código foi lido em `origin/rc-atual` (commit 2f8caa4). Os dados de execução vêm do `cron.job_run_details` e do `net._http_response` (só metadados) e da API do GitHub (161 corridas desde 13/12, analisadas em `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-c/gh_runs.tsv`).

| Tarefa | Onde corre hoje | Frequência prevista → real | O que faz | Serviço externo | Duração medida | Destino recomendado |
|---|---|---|---|---|---|---|
| `app-clientes-sync` | pg_cron rc-gestao → app Vercel `/api/cron/app-clientes` | 1/min → 10 080 em 7 dias, 0 falhas | Sincroniza gestão ↔ app do cliente | BD rc-clientes | pg_cron 35 ms; a volta em si dura 1,1 s (`app_clientes_sync`) | **Já está no pg_cron.** Fase 2: Edge Function `tarefas-rc` (tira 1 440 chamadas/dia ao alojamento) |
| `sms-avulsos` | pg_cron → app `/api/cron/sms-avulsos` | 1/min, só chama a app quando há fila | Envia a fila de SMS avulsos | SMS Gate | 13 ms | Já no pg_cron. Fase 2: Edge |
| `presencas-agenda` | **Duas vezes:** pg_cron (SQL `marcar_presencas_agenda`, de 15 em 15 min, 07–23h de Lisboa) **e** workflow GitHub | pg_cron 504/7 dias; GitHub 29/7 dias | Marca presenças dos treinos que terminaram | — | 124 ms | **Já está em SQL.** Apagar o workflow (duplicado) |
| `clientes-sem-agendamento` | pg_cron (SQL), hora a hora | 168/7 dias | Lista de clientes sem treino marcado | — | 167 ms | Fica. A rota `/api/cron/retencao` faz o mesmo de outra forma e ninguém a chama: é código morto |
| alertas + despesas recorrentes | GitHub `alertas.yml` | 1/h → **28 em 7 dias** | Motor de alertas do CRM e despesas recorrentes | — | ~13 s por job (inclui o arranque do runner) | pg_cron → app (ficheiro 04) |
| estado dos clientes | GitHub, 06:20 UTC | atraso médio **7,4 h** | Passa a Pendente / Inativo | — | 13 s | **pg_cron + SQL** (ficheiro 03, testado) |
| KPI snapshot | GitHub, 21:50 UTC | corre entre as 00:02 e as 02:52 do **dia seguinte** | Histórico da Timeline da empresa | — | 14 s | **pg_cron + SQL** (ficheiro 02, testado) |
| séries da agenda e aulas | GitHub, 06:30 UTC | atraso médio 7,7 h | Gera ocorrências a 90 dias | — | 18 s | pg_cron → app (ou Edge mais tarde) |
| cópia de segurança | GitHub → app → **Vercel Blob** | 03:10 UTC → ~10:00 | JSON de 73 tabelas, ~35–40 MB/dia (estimado), nunca apagado | Vercel Blob | 28 s | **pg_dump cifrado num repositório privado** (pasta `copias-seguranca`) |
| lembretes SMS (×4) | `vercel.json`, às 10, 11, 15 e 19 UTC | — | Lembretes de treino | SMS Gate; até 3 tentativas com 55 s de espera | até 300 s (`maxDuration`) | pg_cron → app (Fase 1) ou Edge (Fase 2, espera reduzida para 40 s porque o Free corta aos 150 s) |
| aniversários SMS | `vercel.json`, 09:10 UTC | — | Parabéns | SMS Gate | ≤300 s | Igual aos lembretes |
| registos dos instrutores | `vercel.json`, dias 1, 6 e 12 às 05:20 | — | PDFs mensais (pdf-lib) | **Vercel Blob** | ≤60 s | pg_cron → app; PDFs passam para o Storage do Supabase (ficheiro pronto) |
| campainha cliente → gestão | gatilho `privado.avisar_gestao` na BD rc-clientes → URL guardado no Vault (`gestao_aviso_url`) | a cada pedido | Sincroniza logo após um pedido | — | — | Fica, porque é acionada por evento. Atualizar o Vault quando o domínio mudar, ou apontar para a Edge na Fase 2 |
| notificações push | gatilho → Edge Function `notificar` (rc-clientes) | a cada evento | Web push | Serviços de push | — | Já está no Supabase |
| workflows `lembretes-sms.yml` e `aniversarios-sms.yml` | só arranque manual | — | Reenvio com tentativas | — | — | Opcional |

**Prova do erro nos KPIs:** em todos os dias de 20 a 27/12 o `criado_em` cai na madrugada da própria `data` (por exemplo, data 2026-12-27 criada às 01:01 UTC) e as sessões agendadas aparecem sempre a 0.

**Aviso sobre os workflows:** os agendamentos do GitHub correm a partir do **ramo por omissão**, que é `claude/supabase-auth-part-1-51divn`, e não `rc-atual`. Para os desligar é preciso apagá-los nesse ramo ou desativá-los na página Actions.

**Repositório público:**
- Sim, os executores normais do GitHub são gratuitos e sem limite de minutos em repositórios públicos ([docs](https://docs.github.com/en/billing/concepts/product-billing/github-actions)).
- Mas não é sensato mantê-lo público: é a lógica completa de um negócio real, e os agendamentos de repositórios públicos são desligados ao fim de 60 dias sem atividade ([docs](https://docs.github.com/en/actions/reference/usage-limits-billing-and-administration)).
- Depois da mudança, o repositório da app não precisa de Actions nenhum.
- Procurei segredos no histórico (243 commits; padrões `sb_secret_`, JWT, `SERVICE_ROLE_KEY=`, `CRON_SECRET=`, palavras-passe do SMS): só há marcadores vazios. A palavra-passe de demonstração deve ser trocada na mesma.

---

## Missão B: limites do plano Free e uso medido

Fontes: `search_docs` do Supabase, consultadas a 27/12/2026. O `supabase.com` e o `docs.github.com` estão bloqueados nesta sessão, por isso não consegui abrir a página de preços diretamente.

| Limite do Free | Valor oficial | Uso medido hoje | Projeção a 12–24 meses (estimativa) |
|---|---|---|---|
| Tamanho da BD | 500 MB. A [página de faturação](https://supabase.com/docs/guides/platform/billing-on-supabase) diz "por projeto"; a [página do tamanho da BD](https://supabase.com/docs/guides/platform/database-size) diz que é avaliado **por organização** (soma dos projetos, média diária). **Contradição: conto pelo pior caso.** | gestão 149 MB (88 MB são histórico do cron; tabelas `public` 46 MB, auditoria 28 MB, sobretudo de uma importação em novembro) + clientes 13 MB = 162 MB | **Sem limpeza: 500 MB por volta de maio de 2027.** Com limpeza: ~80 MB + ~2–4 MB/mês ≈ 105–130 MB a 12 meses e 130–180 MB a 24 meses |
| Disco | 2 GB fixos; só de leitura aos 95 % (o WAL também conta) | — | Folgado |
| Egress | 5 GB não-cache + 5 GB cache por organização ([fonte](https://supabase.com/docs/guides/platform/manage-your-usage/egress)) | não medível por SQL | A cópia diária gasta ~1–1,2 GB/mês (estimado; a atual pela Vercel já gasta o mesmo). **Confirmar no painel Usage** |
| Storage | 1 GB ([fonte](https://supabase.com/docs/guides/platform/manage-your-usage/storage-size)) | 0 bytes (buckets `albuns` e `equipa` vazios; rc-clientes sem buckets) | PDFs mensais < 5 MB/ano |
| Edge Functions | 500 000 invocações/mês; 150 s de relógio; 2 s de CPU; 256 MB ([limites](https://supabase.com/docs/guides/functions/limits)) | 1 função (`notificar`) | Fase 2: ~45–50 mil/mês (10 %) |
| Realtime | 200 ligações simultâneas, 2 M mensagens | nenhuma tabela publicada | — |
| Utilizadores ativos/mês | 50 000 | 10 + 5 contas | — |
| pg_cron / pg_net | Incluídos. O histórico **não se limpa sozinho** ([fonte](https://supabase.com/docs/guides/cron/quickstart)) | 4 jobs; 101 212 linhas de histórico | Resolvido pelo ficheiro 01 |
| Pausa | Pausa após 7 dias com pouca atividade; restaurável durante 1 ano ([fonte](https://supabase.com/docs/guides/platform/free-project-pausing)) | A RC tem uso diário | A app pessoal pode ser pausada |
| Cópias de segurança | **Nenhuma no Free.** O Supabase recomenda `db dump` para fora ([fonte](https://supabase.com/docs/guides/platform/backups)) | — | Ver Missão C |
| Projetos | 2 ativos por pessoa, somando todas as organizações onde é Owner ou Admin; pausados não contam ([fonte](https://supabase.com/docs/guides/platform/billing-faq)) | 2 ativos + `fatijardins` pausado | — |
| Logs | 1 GB de ingestão incluído; a cobrança começa no início de 2027 | — | A confirmar |

**Avisos dos advisors (nenhum de nível ERROR):**
- **Segurança, nas duas BDs:**
  - `pg_net` instalado no esquema `public`;
  - proteção contra palavras-passe vazadas desligada;
  - funções SECURITY DEFINER executáveis por `anon` (as `sync_*` são de propósito, protegidas por token; `registar_saida_cliente()`, `plano_segue_o_evento()` e semelhantes parecem funções de gatilho, de baixo risco);
  - tabelas com RLS mas sem políticas (só acessíveis com a chave de serviço; é intencional).
- **Desempenho:**
  - na gestão: 38 chaves estrangeiras sem índice, 46 índices nunca usados e 48 casos de várias políticas permissivas;
  - na rc-clientes: 1 chave estrangeira sem índice.
  - Tudo de nível INFO/WARN e irrelevante a este volume.

---

## Missão C: contas a custo zero

| Opção | Riscos | Esforço | Avaliação |
|---|---|---|---|
| Juntar rc-gestao e rc-clientes num projeto com esquemas separados | Perde o isolamento feito de propósito: o mesmo `auth.users` para staff e clientes, a mesma API e a mesma chave pública, e um erro de RLS passa a expor dados da gestão. Implica reescrever a sincronização num negócio em uso diário | Alto | **Não** |
| Fatijardins numa conta da própria Fatijardins (o dono da RC entra como Developer) | Não conta para a quota do dono, se ele não for Owner/Admin dessa organização. As permissões do papel Developer ficam por confirmar | Baixo | **Sim.** Depois apagar o projeto pausado da organização RC |
| Site da RC | Os formulários de contacto podem escrever na `rc-gestao` pelo webhook de leads que já existe (`LEADS_WEBHOOK_SECRET` no `.env.example`) | Baixo | **Sem base própria** |
| App pessoal na conta de um familiar (dono como Developer) | Legítimo só se o familiar for mesmo dono (app da família, conta e e-mail dele, aceita os termos, controla a faturação). Usar um nome só para ganhar vagas é contornar a regra | Baixo | **Sim, só nessas condições**. Alternativa honesta: Supabase Pro para essa organização (custa dinheiro) |
| App pessoal dentro de um projeto RC | Mistura dados pessoais com dados do negócio | — | Não |

**Cópias de segurança gratuitas (ficheiros prontos):**
- Um repositório **privado** só para cópias, com um workflow diário.
- Usa o `supabase db dump` (método oficial: papéis + esquema + dados), sem o histórico do cron e sem as respostas do pg_net.
- Cada cópia é comprimida e cifrada com **age**. A chave pública fica no GitHub; a chave privada fica só com o dono (gestor de palavras-passe e papel).
- Guarda cópias diárias durante 35 dias (artefactos) e uma cópia mensal permanente (release).
- Usa a ligação "Session pooler", porque o GitHub não tem IPv6.
- O Vault não vai na cópia: o script de restauro lista os nomes dos segredos a recriar.
- O atraso do GitHub não faz mal a uma cópia diária.
- Testei o fluxo comprimir/cifrar/decifrar com um CLI simulado; nunca corri contra as BDs reais.

---

## Ficheiros (todos em `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-c/`)

**SQL da rc-gestao (`sql/rc-gestao/`)**
- `00_verificar.sql`: só leitura; correr antes e depois de cada passo.
- `01_limpar_historico_cron.sql`: **urgente**.
- `02_kpi_snapshot_em_sql.sql` e `03_estado_clientes_em_sql.sql`: tradução fiel das rotas. Testadas em Postgres local (PGlite) com 12 casos: todos passam e uma segunda corrida não muda nada.
- `04_agendar_tarefas_que_ficam_na_app.sql`: Fase 1, o pg_cron chama as rotas da app.
- `05_fase2_edge_function.sql`: Fase 2.
- `06_desfazer.sql`
- `07_bucket_arquivo.sql`

**SQL da rc-clientes:** `sql/rc-clientes/01_campainha_para_edge.sql`

**Edge Function (`edge/`)**
- `tarefas-rc/index.ts`: gerado **a partir do código da app sem o reescrever**, juntado com esbuild por `tarefas-rc/construir.sh`.
- Passa no `deno check`. Testei-o localmente com variáveis falsas: respostas 401, 400 e 200 corretas.
- Não foi testado contra as BDs reais.
- `segredos-edge.txt` (só nomes dos segredos) e `supabase-config/config.toml.excerto`.

**Alteração à app:** `app-alteracoes/arquivoRegistos.ts`, substituto de `lib/data/arquivoRegistos.ts` que troca o Vercel Blob pelo Storage do Supabase, com a mesma interface. Compila com esbuild; os tipos ainda não foram verificados com tsc.

**Cópias:** `copias-seguranca/.github/workflows/copia-diaria.yml`, `copias-seguranca/scripts/copia.sh`, `copias-seguranca/scripts/restaurar.sh`, `copias-seguranca/scripts/testar-restauro-mensal.md.txt`

**Testes:** `testes/testar-sql.mjs`

**Ordem de ativação, para não haver SMS em duplicado:**
1. Publicar a app sem a secção `crons` do `vercel.json`.
2. No mesmo dia, antes das 09:10 UTC, correr o ficheiro 04 depois de criar no Vault `rc_app_base_url` e `rc_cron_secret`.
3. Apagar os workflows no ramo por omissão.

**Antes de sair da Vercel:** descarregar e apagar o conteúdo do Blob `rc-gestao-backups` (tem dados pessoais) e copiar os PDFs antigos para o bucket `arquivo`.

## Esforço estimado (para quem implementar)

| Passo | Tempo |
|---|---|
| Ficheiro 01 | 10 min |
| Ficheiros 02 e 03, com a comparação prévia | 30 min |
| Ficheiro 04 + desligar o `vercel.json` e 6 workflows | 45 min |
| Repositório de cópias + chave age + primeiro ensaio de restauro | 1–1,5 h |
| PDFs para o Storage | 30–45 min |
| Fase 2 (Edge Function) | 2–3 h com testes |
| Repositório privado | 5 min + confirmar a ligação ao alojamento novo |

## Por confirmar

- Egress e ingestão de logs reais: só no painel Supabase → Usage.
- O limite de 500 MB é por projeto ou por organização (a documentação contradiz-se).
- Tamanho do Vercel Blob (não encontrei o identificador do armazenamento).
- Se o `vacuum full cron.job_run_details` é permitido (a tabela pertence a `supabase_admin`).
- Na Fase 2: se a `SUPABASE_SERVICE_ROLE_KEY` é injetada nas Edge Functions deste projeto e se a sincronização fica abaixo de 2 s de CPU (testar primeiro numa cópia).
- Permissões do papel Developer numa organização alheia.
- Minutos do GitHub Free para repositórios privados de conta pessoal (2 000 confirmados só para organizações).
- `SMS_GATEWAY_URL_*` é um endereço público (funciona a partir da Vercel, por isso deve funcionar a partir do Supabase).
- As falhas do pg_net não avisam ninguém: falta um alerta. Por agora há a consulta 3 do `00_verificar.sql`.

Nada foi alterado em produção: só fiz SELECT de metadados e contagens, sem ler dados pessoais.