# Agente E (crítico): revisão do plano para custo zero

## Veredicto
**Aprovar com correções.** As peças estão certas: Cloud Run, pg_cron como único relógio, PDFs no Supabase Storage e cópias de segurança cifradas no GitHub. O que falha é o calendário e a ordem dos passos:
- O caminho crítico leva coisas que não são precisas para cancelar o Pro: a sincronização nova, a Fatijardins, o site e a fase 2 do C.
- O corte por DNS provoca uma paragem.
- Há um conflito direto entre o A e o C sobre a sincronização.

Com o âmbito reduzido ao mínimo, cancelar até ~21/01 é realista.

**Para o dono, em 4 frases.** Mudamos primeiro só "onde a app corre", e tudo o resto fica igual. A app nova fica pronta num endereço novo antes de alguém a usar, e a Vercel continua de reserva durante uma semana, por isso não há paragem. A sincronização nova (mais rápida) e a Fatijardins ficam para fevereiro: não são precisas para deixar de pagar e só acrescentariam risco em janeiro, que é o mês mais cheio de um ginásio. Há três coisas a fazer já: criar a conta Google e **ativar a conta paga**, confirmar a data da renovação da Vercel, e comprar o domínio.

---

## 1. Problemas por gravidade

### BLOQUEANTES

**B1. O caminho crítico está sobrecarregado: o calendário falha.**
- **Prova:**
  - Com a sincronização como está hoje, a RC cabe no gratuito do Cloud Run: 73 % dos vCPU-s (`agente-d/dados/projecao_cloud_run.txt`, cenário C). Só não cabe com o dobro dos utilizadores (103 %).
  - A Fatijardins tem o último deploy em ERROR e a BD pausada (`agente-d/checklist-migracao-vercel.md`, secção Fatijardins; `contexto.md`).
  - O site da RC não está na Vercel.
  - A semana 2 do rascunho tem cerca de 8 alterações em produção, logo a seguir ao Ano Novo.
- **Correção:**
  - Tirar do caminho crítico a sincronização do A, a Fatijardins, o site, a fase 2 do C e o repositório privado.
  - O SQL 02/03 do C (KPI e estado dos clientes) entra só se sobrar tempo.
  - Ver a secção 3.

**B2. "Corte por DNS num domingo" provoca uma paragem.**
- **Prova:**
  - Não existe domínio próprio; hoje só há `*.vercel.app` (`get_project`: domains = rc-gest-o.vercel.app e aliases).
  - O certificado do mapeamento de domínio do Cloud Run só é emitido depois de o DNS apontar para a Google, "pode levar até ~24 h" (`agente-b/entrega/configurar-gcp.sh`). Durante esse tempo o HTTPS falha.
- **Correção:**
  - Não há troca de DNS.
  - Mapear `gestao.<domínio>` e `app.<domínio>` diretamente ao Cloud Run uma semana antes, com o certificado já emitido e testado.
  - No dia do corte, a equipa passa a abrir o endereço novo. O `*.vercel.app` continua a funcionar em paralelo (mesmas BDs), e é esse o plano de recuo.
  - A reinstalação da PWA custa pouco: há **2 contas ativas** na app (verifiquei com `count` em `app_clientes_contas where ativa`).
  - Isto também dispensa a fase 0.3 do D (ligar o domínio à Vercel primeiro).

**B3. A conta Google em "Free Trial" desliga-se sozinha.**
- **Prova:** é o comportamento normal da GCP (a confirmar na consola). Os 300 $ de crédito duram 90 dias e, no fim, os recursos param se a conta não for ativada como paga. A paragem chegaria por volta de abril, sem aviso que se note.
- **Correção:**
  - No dia 1, carregar em "Ativar conta completa". A parte gratuita mantém-se.
  - Pôr orçamentos com alertas a 1, 5 e 10 €.
  - Não há "limite de gastos" para o Cloud Run, ao contrário do que diz o B ("se disponível"). O teto real é o `--max-instances`. Ver I9.

**B4. O A e o C reescrevem a mesma sincronização de formas incompatíveis.**
- **Prova:**
  - `agente-c/sql/rc-gestao/05_fase2_edge_function.sql:13-15` põe `app_clientes_url_sync` a apontar para `tarefas-rc?tarefa=app-clientes`.
  - `agente-c/sql/rc-clientes/01_campainha_para_edge.sql:11-13` põe a campainha a tocar em `tarefas-rc`.
  - O A põe a campainha em `app-clientes-sync?modo=pedidos` (`app-clientes/supabase/migrations/20270105100000_campainha_convites.sql`).
  - O `prototipo/reverter.sql` do A assume que `app_clientes_url_sync` aponta para a app.
  - Aplicar os dois dá duas funções com as credenciais da rc-clientes, a campainha numa e a volta noutra, e um recuo que não funciona.
- **Correção:**
  - Fica a solução do A.
  - **Não correr** o `05_fase2_edge_function.sql` nem a parte (B) do `rc-clientes/01`.
  - Os SMS diários ficam na app (5 chamadas por dia, custo nulo).

### IMPORTANTES

**I1. O workflow de deploy nunca dispara.**
- **Prova:**
  - `agente-b/entrega/deploy-cloud-run.yml`: `push: branches: [rc-atual]`.
  - `git ls-remote origin` não tem nenhum `rc-atual`. O ramo por omissão (e de produção) é `claude/supabase-auth-part-1-51divn`: `gh api repos/...` devolve `default_branch`, e o alias Vercel é `rc-gest-o-git-claude-supabase-auth-part-…`. `origin/rc-atual` é só uma referência local (mesmo commit 2f8caa4).
- **Correção:** usar `branches: [claude/supabase-auth-part-1-51divn]`, ou o ramo que o dono escolher.

**I2. Passar o repositório a privado bloqueia os deploys e as cópias.**
- **Prova:**
  - Hoje o repositório é **público** (`visibility: public`), por isso os minutos do Actions são ilimitados.
  - Em privado, o GitHub Free dá 2 000 min/mês, e cada execução conta pelo menos 1 minuto.
  - Só o `presencas-agenda.yml` (*/15) dá ~2 880 execuções por mês, e o `alertas.yml` mais ~720. Mesmo atrasados (o C mediu 29/672 e 28/168), passariam o limite.
  - Sem cartão no GitHub, o Actions fica bloqueado até ao mês seguinte: não há deploys nem cópias. Não custa dinheiro, mas pára o trabalho.
- **Correção:**
  - Manter público até ao corte.
  - Passar a privado só depois de apagar os workflows agendados e de medir os minutos dos deploys. A minha estimativa é ~200 builds × 4–5 min ≈ 1 000 min, mais ~90 das cópias.

**I3. `after()` → `await` (proposta do B) deixa a Agenda lenta.**
- **Prova:**
  - `app/painel/[estudio]/agenda/actions.ts:33-47`.
  - Com `await`, gravar uma marcação fica à espera do telemóvel-gateway de SMS (`lib/data/lembretesSms.ts:460-497`).
- **Correção:**
  - Pôr o lembrete na fila `sms_avulsos`, que já existe e que o pg_cron despacha a cada minuto. Não há espera e funciona em qualquer alojamento.
  - Em alternativa, aceitar `await` só depois de medir o tempo com o gateway offline.

**I4. Leads e ligações perdem-se em silêncio quando a Vercel for apagada.**
- **Prova:**
  - `/api/webhooks/leads` é chamado pelo site, que está com outro programador.
  - `/api/webhooks/facebook` está configurado na Meta.
  - O Site URL e os Redirect URLs da Supabase Auth apontam para vercel.app (lista do D, 0.4).
- **Correção:**
  - Atualizar os três endereços na semana do corte.
  - Antes de apagar os projetos, confirmar 7 dias com zero pedidos na Vercel para `/api/webhooks/*`.
  - Pedir já ao programador do site que mude o endereço do webhook.

**I5. Sincronização do A: ninguém sabe se ela parar.**
- **Prova:**
  - A função é publicada com `verify_jwt=false` (`supabase/functions/app-clientes-sync/LEIA-ME.md`). Se for republicada pelo painel com o JWT ligado (é o valor por omissão), todas as chamadas dão 401 e a app do cliente deixa de ser atualizada sem aviso.
  - O limite de CPU é **2 s por worker**, e um worker pode servir vários pedidos (docs Supabase "Edge Functions limits", lidas a 27/12/2026).
  - Hoje cada volta gasta ~91 ms de CPU (3 657 s / 40 318 chamadas, `agente-d/dados/resumo_medicoes.json`). Com muitas contas, ou com vários pedidos no mesmo worker, pode dar erro 546 a meio. O trinco fica então preso 30–110 s.
- **Correção:**
  - `supabase/config.toml` com `[functions.app-clientes-sync] verify_jwt = false`.
  - Um alerta no motor de alertas (o job horário) quando `app_clientes_sync.ultimo_fim < now() - interval '15 min'` e há contas ativas.
  - `CONTAS_POR_VOLTA` mais baixo na Edge (ex.: 20).

**I6. Sincronização do A: um pedido pode esperar até 5 min (hoje são ≤1 min).**
- **Prova:**
  - Em modo pedidos, a função espera pelo trinco no máximo 15 s e depois desiste (`supabase/functions/app-clientes-sync/index.ts:74-78`).
  - O pg_net não repete chamadas falhadas.
  - A volta de segurança é de 5 em 5 min (migração, linha 329).
- **Correção:**
  - Pôr a volta de segurança **a cada minuto**. Continua sem tocar no alojamento.
  - São 1 440 invocações/dia ≈ 43 mil/mês, menos de 9 % das 500 mil gratuitas.

**I7. Sincronização do A: o código da Edge desatualiza-se em relação à app.**
- **Prova:**
  - A Edge empacota `lib/appClientes` e `lib/data` (`empacotar.sh`).
  - O workflow do B exclui `supabase/**` e não publica funções.
- **Correção:** um passo no workflow que corre `empacotar.sh` e `supabase functions deploy` quando mudam `lib/appClientes/**` ou `lib/data/**`.

**I8. Chave de servidor dentro da Edge: confirmar antes de ligar.**
- **Prova:**
  - A função usa `SUPABASE_SERVICE_ROLE_KEY`.
  - O Vault da rc-gestao tem um segredo `sb_secret_key`, que nenhuma migração usa. Isto indica que as chaves novas foram geradas.
- **Correção:** confirmar no painel que as chaves antigas (JWT) continuam ativas. Se não estiverem, criar o segredo da função com a chave `sb_secret_`.

**I9. Custos escondidos na Google.**
- O tráfego de saída na Europa não está no gratuito: ~0,2–0,6 $/mês (estimativa do D, 1,8 GB/mês).
- O Artifact Registry pode passar os 0,5 GB entre limpezas: cêntimos.
- **Não usar Secret Manager.** Só 6 versões são gratuitas, e ~25 segredos dariam ~1 $/mês (preço a confirmar). O B já usa variáveis do serviço, e está certo.
- **Não usar `gcloud run deploy --source`.** Cria um bucket na UE, fora do gratuito.
- Sem limite de gastos, um ataque ou um ciclo de pedidos com 2 instâncias ocupadas o mês inteiro custa ~100+ $. Pôr `--max-instances 1` na rc-clientes e 2 na gestão, e alertas por email.
- **A Fatijardins e o site partilham a parte gratuita se ficarem na mesma conta de faturação.** A Fatijardins deve ter conta Google e cartão próprios, que também é o certo para a contabilidade.

**I10. O limite de 500 MB é por ORGANIZAÇÃO, não por projeto. O Storage de 1 GB também.**
- **Prova:** docs Supabase "Database size" ("This quota is evaluated per organization, summing the database size across all of your projects… average daily"), lidas a 27/12/2026.
- **Medido a 27/12:**
  - rc-gestao 149 MB (88 MB são histórico do cron) + rc-clientes 13 MB = 162 MB.
  - Organização "RC", plano free.
- **Consequência:** passar o limite restringe **as duas BDs ao mesmo tempo** (erro 402).
- **Correção:**
  - Correr o 01 do C já. É barato.
  - A Fatijardins e a app pessoal ficam noutras organizações, como já previsto.
  - O "1 GB por projeto" do D está errado.

**I11. Cópias de segurança do C: dois pontos.**
- **Espaço no GitHub:**
  - Os artefactos de 35 dias contam para os 500 MB de armazenamento do Actions de uma conta Free com repositório privado.
  - Por cópia diária, estimo ~5–10 MB para a rc-gestao (sem o histórico do cron) mais ~1 MB para a rc-clientes. Fica perto do limite.
  - Correção: `retention-days: 14`; a cópia mensal fica na release.
- **Ensaio de restauro:**
  - Não é possível num projeto Supabase novo: o dono já tem as 2 vagas grátis ocupadas.
  - Correção: restaurar no próprio runner, num contentor `supabase/postgres:17`, uma vez por mês e de forma automática.
- **No mesmo dia em que a cópia nova começar:** desligar `backup.yml` e `/api/cron/backup`. Essa rota lê ~35 MB/dia da BD, e ter as duas a correr duplica o tráfego de saída do Supabase.
- **A confirmar:** o tráfego de saída atual em Organization → Usage → Egress (limite de 5 GB). Pelos logs não consegui medir, porque o tamanho das respostas não vem registado.

**I12. Latência por confirmar.**
- **Prova:**
  - As duas BDs estão em `eu-central-1` (Frankfurt) (`get_project`), e a Vercel corre em `fra1`.
  - Em europe-west1, cada ida à BD ganha ~6–8 ms (estimativa).
  - O p95 do B (21–63 ms) foi medido em `/login`, **sem BD real** (`agente-b/medicao-rc.log`).
- **Correção:** no endereço de teste, medir a Agenda e a ficha do cliente com a BD real antes do corte.

**I13. Pedidos duplicados no dia do corte.**
- **Prova:**
  - Os crons do `vercel.json` continuam a disparar no deploy antigo, que usa a mesma BD.
  - Os workflows `alertas.yml` e `agenda-series.yml` também.
  - Resultado: SMS duplicados aos alunos e, possivelmente, despesas recorrentes repetidas.
- **Correção:** um só passo, na mesma hora:
  1. Deploy na Vercel sem a secção `crons`.
  2. Correr o `04_*.sql` do C.
  3. Apagar os dois workflows.

### MENORES

- **M1.** O Dockerfile do B usa Node 22 e a Vercel usa Node 24.x (`get_project`). Mudar para `node:24-slim`.
- **M2.** As pré-visualizações por PR usam a BD e os segredos de produção. Para simplificar, retirá-las.
- **M3.** O Cloud Run usa a conta de serviço por omissão, que é Editor do projeto. Usar uma conta própria sem papéis.
- **M4.** O `reverter.sql` do A não desliga os gatilhos. Com código antigo, as marcas acumulam-se para sempre. Acrescentar `drop trigger …` e `truncate app_clientes_marcas`.
- **M5.** Os blocos `exception` em `app_clientes_marcar` criam um savepoint por linha em operações em massa (séries da agenda, estado dos clientes). Com o volume atual (3 425 eventos, 396 clientes) não há impacto.
- **M6.** No A, desativar uma conta não segue logo para a app (`marcar` filtra `ativa`): só chega na volta seguinte.
- **M7.** O `04` do C cria um segundo segredo de endereço (`rc_app_base_url`), e o job `sms-avulsos` tira o seu de `app_clientes_url_sync` (`supabase/migrations/20261203100000_sms_avulsos.sql:34-42`). Passar o `sms-avulsos` para `privado.chamar_app('/api/cron/sms-avulsos')`, para no corte se mudar um só endereço. Para os crons, usar o endereço `*.run.app`, que não depende do DNS.
- **M8.** O `vacuum full` do 01 vai falhar: a tabela é de `supabase_admin` (verificado). O próprio ficheiro já o diz e não faz mal.
- **M9.** A Edge pública pode ser bombardeada até gastar as 500 mil invocações, o que restringe a organização inteira. A probabilidade é baixa e a Supabase avisa antes. Fica registado.
- **M10.** No corte: atualizar o endereço do tablet de check-in (`/checkin/[token]`). Os QR são gerados no ecrã a partir de `APP_CLIENTES_URL` (`app/checkin/[token]/QrPresenca.tsx:34`), por isso não há nada para reimprimir. A equipa volta a iniciar sessão.
- **M11.** Projetos Free da Supabase com pouco uso são pausados. É um risco para a Fatijardins na conta própria. Para a RC não, porque tem uso constante.
- **M12.** Confirmar **hoje** no painel da Vercel a data exata da renovação e se o downgrade é imediato.

---

## 2. Revisão do código pedido

**Protótipo do Agente A**
- **O que verifiquei:**
  - O `alteracoes.diff` aplica-se sem conflitos ao `origin/rc-atual` 2f8caa4 (cópia em `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-e/prod`).
  - Os 25 testes de gatilhos passam: `node testar_gatilhos.mjs ../prototipo/testes/stub_gestao.sql ../src/supabase/migrations/…`.
  - **Todas as colunas** usadas nos `update of …` existem na BD real (consulta a `information_schema`).
- **Segurança:** está bem.
  - A rc-clientes continua a conhecer só um endereço e um segredo, e esse segredo só permite `modo=pedidos` (`index.ts:50-55`).
  - A comparação é em tempo constante.
  - As funções `security definer` têm `revoke` para anon e authenticated.
  - A tabela das marcas tem RLS e `revoke`.
  - O acordar não leva dados.
- **Perda de dados:** não encontrei.
  - As marcas só se apagam até `ate`, e só nas contas copiadas com sucesso (`emDia`).
  - As marcas gerais só se apagam se a cópia das aulas não tiver dado erro.
- **Ciclos:** nenhum infinito.
  - As escritas da própria sincronização ou não tocam colunas com gatilho (`hash_dados`, `sincronizado_em`, `respondido_app`), ou acontecem uma vez por mudança de estado (`estado` do pedido, inscrições).
  - Converge em 2 rondas, com teto de 4.
- **Ordem de ativação correta:**
  1. Publicar a função, com os segredos e o `config.toml`.
  2. Aplicar a migração (`acordar=false`).
  3. Criar o segredo `app_clientes_ef_url` no Vault.
  4. Chamar à mão `?modo=volta`.
  5. Pôr `acordar=true`, em paralelo com a volta do minuto.
  6. Mudar a campainha da rc-clientes.
  7. Só depois de 7 dias sem erros, aplicar `20270105110000`.
- **Problemas:** I5, I6, I7, I8, M4, M5, M6.

**SQL do Agente C**
- **01 é seguro de correr.**
  - Apagar em lotes de 20 000 é o método recomendado pela Supabase.
  - O `vacuum full` falha sem estragar nada (M8).
- **02 reproduz fielmente `app/api/cron/kpi-snapshot/route.ts`.**
  - Mesmo `quadro_do_dia`, mesmos filtros e upsert.
  - Diferença deliberada: usa a data de Lisboa, o que corrige um erro real.
- **03 reproduz fielmente `app/api/cron/estado-clientes/route.ts` e `lib/data/estadoClientes.ts`.**
  - Mesmas regras e exclusões (servico 1 na validade, 4 nas transições), mesmo "melhor estado" e mesmo `saiu_em`.
  - Diferenças, todas melhorias:
    - `max(validade)` em vez do "último do Map";
    - corre numa transação;
    - **não tem o limite de 1 000 linhas** do PostgREST que a rota tem sem dar sinal. Hoje são 396 clientes, por isso o comportamento não muda.
- **04 está correto,** com o padrão já usado e as mesmas horas UTC. Atenção a I13 e M7.
- **05 não correr** (B4).

---

## 3. Decisões sobre as contradições

| Tema | Decisão | Porquê |
|---|---|---|
| Região: europe-west1 (B) ou europe-west4 (D) | **europe-west1** | Ambas são Tier 1 e têm mapeamento de domínio (a confirmar). A latência a Frankfurt é semelhante, e o script do B já está feito para a west1. A europe-west3 (Frankfurt) não tem mapeamento de domínio (a confirmar). |
| PDFs: Supabase Storage (B/C) ou R2 (D) | **Supabase Storage**, bucket privado `arquivo` | São poucos MB, cabem no 1 GB da organização e não pedem conta nem cartão novos. O R2 do D era para o Blob todo (sobretudo cópias). |
| Cópias de segurança: GitHub (C) ou R2 (D) | **GitHub, num repositório privado só para isso**, com as correções de I11 | Não acrescenta fornecedor. No Supabase Storage não cabem (1 GB por organização). |
| 500 MB por projeto ou por organização | **Por organização**, média diária do ciclo | Documentação oficial (I10). |
| Sincronização: A ou C fase 2 | **A**, com I5–I7 e M4, mas **depois do corte** | O C fase 2 duplica e entra em conflito (B4). |
| Repositório privado (C) | **Depois do corte** | I2 |
| `after()`: `await` (B) | **Fila `sms_avulsos`** | I3 |
| Corte por DNS (rascunho/D) | **Endereço novo preparado com antecedência, sem DNS a mudar, Vercel em paralelo 1 semana** | B2 |

---

## 4. Caminho mínimo para cancelar a tempo
Objetivo: cancelar **até 21/01**, com 5 dias de folga.

**28–30/12**
- **Dono:**
  - Criar a conta Google, **ativar a conta paga** e pôr os orçamentos (B3).
  - Confirmar a data da renovação da Vercel (M12).
  - Comprar o domínio. O do site só se o dono tiver o acesso ao registador até 04/01; se não, comprar um novo já.
- **Implementação:**
  - Atualização de segurança do Next.js.
  - Ramo "alojamento", com:
    - `output: standalone` e Dockerfile com Node 24;
    - workflow com o ramo certo e sem PRs (I1, M1, M2);
    - PDFs no Storage (`arquivoRegistos.ts` + `07_bucket_arquivo.sql` do C);
    - lembrete na fila (I3).
  - SQL 01 do C.
  - Repositório das cópias e primeira cópia.

**31/12–03/01 (feriados)**
- Nada em produção.

**04–08/01**
- Cloud Run nos endereços `*.run.app`.
- Mapear os subdomínios finais (com o certificado já pronto).
- Acrescentar os URLs na Supabase Auth.
- Testes com o dono: leitura, algumas escritas e latência (I12).
- Ensaio de restauro no runner.

**Sáb 10 ou dom 11/01: corte**
1. Atualizar os endereços, de uma vez:
   - Vault `app_clientes_url_sync` e `rc_app_base_url`;
   - `gestao_aviso_url` da rc-clientes;
   - `APP_CLIENTES_URL`;
   - `APP_URL` do GitHub.
2. Na mesma hora: Vercel sem `crons`, mais o 04 do C, mais apagar `alertas.yml`/`agenda-series.yml` (I13).
3. A equipa passa ao endereço novo; as 2 contas da app reinstalam.
4. Desligar `backup.yml` e a rota de backup (I11).
- Cortar antes de 12/01 faz com que o PDF de 12/01 (05:20 UTC) já seja gravado no Storage.

**12–18/01**
- Observar.
- Atualizar o webhook da Meta e o do site (I4).
- Confirmar zero tráfego na Vercel.

**19–21/01**
- Copiar os PDFs do Blob para o Storage e descarregar as cópias antigas.
- Apagar o Blob.
- Apagar os projetos `rc-gest-o`, `rc-clientes` e `fatijardins` (o código está no git).
- Cancelar ou baixar o plano.

**Fica para depois (fevereiro em diante)**
- Sincronização do A, com as correções.
- KPI e estado dos clientes em SQL (02/03 do C). Podem entrar na semana 12–18/01 se houver tempo, porque corrigem erros reais e o risco é baixo.
- Apagar os workflows que sobram.
- Repositório privado.
- Fatijardins nas contas da própria empresa.
- Site, que se for estático pode ir para um alojamento estático gratuito.
- App pessoal.

## 5. Alternativa mais simples que os agentes não viram

O plano mais simples é **"mudar só o alojamento"** (secção 4), e não "mudar tudo em 4 semanas". A sincronização ao minuto continua a caber no gratuito (73 %) e tem uma vantagem: mantém a instância do Cloud Run sempre quente, por isso não há arranques a frio durante o dia. O tempo parado entre pedidos não se paga.

Também não é preciso reduzir os deploys enquanto o repositório for público. Não encontrei alternativa de alojamento mais simples e gratuita que permita uso comercial.

## 6. O que verifiquei e o que estimei

**Verificado** (só leitura, sem dados pessoais):
- Regiões das BDs, tamanhos, jobs e nomes do Vault.
- Contagens: 396 clientes, 12 serviços de clientes, 2 contas na app, 3 425 eventos.
- Dono da tabela do histórico do cron.
- Nenhuma Edge Function existente na rc-gestao.
- Plano free da organização "RC".
- Visibilidade e ramo por omissão do repositório.
- Domínios na Vercel.
- Testes do A.
- Colunas reais.
- Comparação linha a linha das rotas com o SQL do C.
- Limites das Edge Functions e da base de dados na documentação da Supabase.

**Estimado ou a confirmar:**
- Tráfego de saída da Google e do Supabase.
- Minutos do Actions.
- Tamanho das cópias.
- Free Trial da GCP, mapeamento de domínio (Preview e regiões) e preço do Secret Manager. Não foi possível abrir `docs.cloud.google.com` nem `supabase.com` diretamente nesta sessão; para a Supabase usei a pesquisa da própria documentação.
- Renovação da Vercel.

Não alterei nada fora de `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-e/`. A cópia em `agente-e/prod` tem o diff do A em `git stash`.
