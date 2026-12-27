# Relatório do Agente B: onde alojar as 4 apps sem pagar

## Resumo para o dono
1. **Recomendo o Google Cloud Run**, na região da Bélgica (europe-west1). Cada app fica como um "serviço" que só funciona quando alguém a abre. Com o vosso uso real, a RC Gestão ocupa cerca de 36 % da parte gratuita mensal, e as quatro apps juntas cabem nela.
2. Custo esperado: **0 € de alojamento**. Fica só o tráfego de saída da Europa, que a Google não oferece: cerca de 1,25 GB por mês, uns 0,15 € por mês (preço a confirmar).
3. **É preciso associar um cartão.** Para não haver surpresas, cada serviço fica limitado a 2 instâncias e põe-se um orçamento de 1 € com alertas, mais um limite de gastos que pausa o Cloud Run se for ultrapassado.
4. **O dia a dia fica quase igual ao da Vercel.** Um "push" para o GitHub publica sozinho, cada pull request tem um link de pré-visualização, há domínio próprio com HTTPS e pode-se voltar à versão anterior na consola.
5. **O que se perde:**
   - A CDN mundial: as páginas passam a sair da Bélgica e não de Frankfurt (cerca de +6 ms por consulta à base de dados, estimado).
   - Depois de ~15 min sem uso, o primeiro pedido demora 1–3 s.
   - O painel da Vercel. O mesmo tipo de informação fica no painel do Cloud Run.
6. **Reserva: Firebase App Hosting** (mesma conta Google, sem Dockerfile, tudo por cliques). Se for preciso sair da Google, o mesmo Dockerfile serve no Azure Container Apps, que tem uma parte gratuita equivalente.
7. **Esforço estimado: 3 a 4 dias** de quem implementa. A Vercel fica ligada até o DNS mudar, por isso o negócio não para.

## Tabela comparativa (pesquisa feita a 27/12/2026)
A rede desta sessão bloqueou a maioria dos sites oficiais. Só li diretamente a página de preços do Cloud Run; o resto vem da pesquisa web, que cita páginas oficiais. "a conf." quer dizer "a confirmar".

| Alojamento | Uso comercial | Limites grátis | Adormece? | Cartão | Risco de cobrança | GitHub / pré-visualização | Domínio + HTTPS | UE | Veredicto |
|---|---|---|---|---|---|---|---|---|---|
| **Google Cloud Run** | Sim (a parte grátis é um desconto na fatura) | Por mês: 180 000 vCPU-s, 360 000 GiB-s e 2 milhões de pedidos [verificado na página de preços]. Saída de dados grátis só 1 GiB na América do Norte | Sim, arranque a frio (instância parada não paga) | Sim | Baixo com `--max-instances` e limite de gastos (geral desde nov/2026, a conf.) | GitHub Actions; pré-visualização por revisão com etiqueta (`--tag pr-N`) | Mapeamento de domínio em europe-west1 (em "Preview", a conf.) ou Firebase Hosting à frente | europe-west1 e europe-west9 com preço normal (Tier 1); Frankfurt (europe-west3) é mais caro (Tier 2) | **Principal** |
| Firebase App Hosting | Sim | Usa a parte grátis do Cloud Run + 10 GiB/mês de saída grátis; Artifact Registry 0,5 GB | Sim | Sim (plano Blaze) | Baixo (o limite de gastos do Cloud Run também o cobre) | Publica sozinho no ramo escolhido; pré-visualização por PR não encontrada (a conf.) | Na consola | Só europe-west4 (Países Baixos) na lista encontrada | **Reserva** |
| Azure Container Apps | Sim | 180 000 vCPU-s, 360 000 GiB-s e 2 milhões de pedidos por subscrição | Sim | Sim | Baixo/médio | GitHub Actions | Certificado gerido (a conf.) | West Europe, Germany West Central | Plano C fora da Google |
| Netlify Free | Não há proibição explícita (a conf.) | 300 créditos/mês; pedidos, computação, tráfego e cada deploy gastam créditos | Não | Não | **Quando os créditos acabam, o site pára** até ao mês seguinte | Sim / sim | Sim | Não escolhida | ✗ Com cerca de 500 mil pedidos/mês acaba os créditos e pára |
| Render Free | Sem regra encontrada | 750 h/mês por conta | **Sim: após 15 min, ~1 min a acordar** | Não | Nulo | Sim / sim | Sim | Frankfurt | ✗ Para agenda ao vivo |
| Koyeb Free | Pensado para "hobby" | 1 serviço, 0,1 vCPU, 512 MB, Frankfurt | Sim (passa a zero após ~1 h) | Não | Nulo | Sim | Sim | Frankfurt | ✗ 0,1 vCPU torna a renderização ~10× mais lenta; só cabe 1 app |
| Fly.io | — | Já não tem parte grátis estável (teste curto; um "Free plan" de 5 $ com cartão está por confirmar) | — | Sim | Médio | Sim | Sim | Sim | ✗ |
| Railway | — | Plano grátis de 5 $/mês desde 04/12/2026 (a conf.) | Sim, adormece | Não | Pára quando o crédito acaba | Sim / sim | Sim | Sim | ✗ Apertado para 3–4 apps |
| Deno Deploy | Sem regra encontrada | Números contraditórios (~1 milhão de pedidos/mês) | — | — | — | Sim | Sim | — | ✗ Suporte a Next.js 16 não confirmado |
| AWS (Amplify / App Runner) | Sim | Desde jul/2025: créditos de 100–200 $ válidos **6 meses**, depois paga | — | Sim | Médio | Amplify sim | Sim | Sim | ✗ Não é grátis para sempre |
| Oracle Always Free + Coolify | Sim | ARM reduzido para 2 OCPU / 12 GB em jun/2026 (relatos); máquinas "paradas" são recuperadas | Não | Sim | Baixo, mas risco de ficar sem servidor | Coolify sim | Sim | Frankfurt (sem capacidade, segundo relatos) | ✗ Muita manutenção para o dono |
| Cloudflare Workers Free | Sim | **10 ms de CPU por pedido**, pacote até 3 MB comprimido (OpenNext) | Não | Não | Nulo | Sim | Sim | Global | ✗ As nossas páginas medem 10–50 ms de CPU |

## Números reais da Vercel (só leitura, 27/11 a 26/12/2026)
- **RC Gestão:** 1,20 GB de saída por mês. Dos pedidos, 449 mil são páginas dinâmicas e 32 mil ficheiros estáticos.
- **RC Clientes:** 52 MB por mês.
- **Dia útil de exemplo (22/12):** 23 166 invocações, com 4 175 s de duração somada. Dessas, **2 031 s são só da sincronização ao minuto** (1 440 chamadas de ~1,3 s cada).
- **Pico de memória:** 568 MB no máximo, 297 MB em 95 % dos pedidos.
- **No Cloud Run, sem a sincronização** (que passa para o Supabase/GitHub): cerca de 64 000 vCPU-s por mês, ou seja ~36 % da parte grátis; com 1 GiB de memória, ~18 % dos GiB-s grátis.
- **Mesmo que a sincronização ficasse na app:** cerca de 125 000 vCPU-s por mês (~70 %). Ainda cabe, mas fica apertado.
- Estes valores são um limite máximo: pedidos que acontecem ao mesmo tempo partilham a instância e contam menos.
- **Supabase:** `rc-gestao` e `rc-clientes` estão ambos em eu-central-1 (Frankfurt), confirmado com `get_project`.

## Prova técnica (feita em cópias, sem segredos reais)
O `npm ci` e o build passaram nas três apps depois de pôr `output: "standalone"` nas cópias. Medições feitas aqui (4 núcleos, Node 22):

| | Fatijardins | RC Gestão | RC Clientes |
|---|---|---|---|
| Versão do Next | 16.4.0 | 16.4.3 | 16.4.6 |
| Tamanho da pasta "standalone" | 100 MB | 90 MB | 72 MB |
| Processo pronto a receber pedidos | 157 ms | 145 ms (951 ms com o disco frio) | 172 ms (809 ms com o disco frio) |
| Arranque a frio até à 1.ª página | 0,43 s | 0,56 s (2,9 s com o disco frio) | 0,45 s (1,6 s com o disco frio) |
| Memória em repouso | 98 MB | 121 MB | 89 MB |
| Memória após 200 pedidos (10 em simultâneo) | 124 MB (pico 127) | 165 MB (pico 169) | 136 MB (pico 139) |
| Página já "quente" | 5 ms | 11 ms | 12 ms |
| 200 pedidos, 10 em simultâneo (p50 / p95) | 15 / 21 ms | 52 / 63 ms | 40 / 52 ms |

- **Otimização de imagens:** funciona sem a Vercel. `/_next/image` devolveu WebP (4,7 KB → 1,1 KB).
- **Rotas API:** respondem (`/api/cron/app-clientes` sem segredo dá 401, como deve).
- **Montagem da imagem Docker:** repeti sem Docker o passo do Dockerfile (`ferramentas/simular-imagem.sh`). Página, ficheiros estáticos (com cache `immutable`) e manifest deram 200 nas três apps, incluindo o caso da RC Clientes, em que o Next põe o `server.js` numa subpasta `app-clientes/`.
- **Não testado:** construir uma imagem Docker real e publicá-la (aqui não há Docker e nada podia ser criado).

**Segurança:** o build da Fatijardins (16.4.0) e o da RC Gestão (16.4.3) pararam com um aviso do próprio Next.js: "Your version of Next.js is affected by a known security vulnerability". A RC Clientes (16.4.6) não teve aviso. O Next recomenda correr `next upgrade --agent=security` na pasta de cada app, de preferência numa worktree Git separada; nas duas apps afetadas, a primeira tentativa de build parou com esse aviso. Fica para decidir com o dono se o fazemos; não corri nada.

## O que a app usa da Vercel e teria de mudar
1. **`@vercel/blob`** em `app/api/cron/backup/route.ts:1` e `lib/data/arquivoRegistos.ts:1`. Passa para o Supabase Storage (ou Google Cloud Storage). É obrigatório, porque o Blob desaparece com o Pro.
2. **`after()`** em `app/painel/[estudio]/agenda/actions.ts:40` (envia o SMS de lembrete depois de responder). No Cloud Run, o processador é travado depois da resposta, e o SMS pode ficar à espera do pedido seguinte. Solução: esperar pelo envio antes de responder (`await`, ~1 linha) ou passá-lo para um gatilho no Supabase.
3. **`crons` do `vercel.json`** (6 tarefas diárias) e as rotas `/api/cron/*` com `maxDuration = 300`: saem para o GitHub/pg_cron (o outro agente trata disso). O `maxDuration` é ignorado fora da Vercel; o Cloud Run usa `--timeout 300`.
4. **`maxDuration` em páginas** (`admin/faturas` 300 s, `lembretes-sms/numero-cliente` 300 s, `faturacao` 60 s): funcionam com `--timeout 300`. Atenção: se se usar o Firebase Hosting à frente, o limite passa a 60 s.
5. **Endereços que apontam para a Vercel:**
   - `lib/appClientes/ligacao.ts:24` usa `rc-clientes.vercel.app` se faltar a variável `APP_CLIENTES_URL`.
   - `app-clientes/supabase/functions/notificar/index.ts:30` tem o mesmo endereço no "subject" das notificações push.
   - Os segredos `app_clientes_url_sync` (e semelhantes) no cofre da base de dados `rc-gestao`.
   - `secrets.APP_URL` nos 8 workflows do GitHub.
6. **`regions: ["fra1"]`** passa a ser a região do Cloud Run (europe-west1).
7. **Headers do `next.config`:** continuam a funcionar (são do Next, não da Vercel).
8. **Não encontrei** `@vercel/analytics`, `speed-insights` nem `edge-config`.
9. **Também se perde:**
   - A proteção de versões ("skew protection").
   - A firewall e a CDN da Vercel. A Google filtra ataques básicos; o Cloud Armor é pago.
   - Os registos da Vercel. O Cloud Logging dá 50 GiB/mês grátis (a confirmar).

## Ficheiros criados
- `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-b/entrega/Dockerfile`: uma imagem para todas as apps (`--build-arg APP_DIR=.`, `app-clientes` ou `fatijardins`).
- `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-b/entrega/.dockerignore`
- `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-b/entrega/deploy-cloud-run.yml`: workflow (o YAML foi validado). Faz push → produção, PR → link de pré-visualização comentado no PR, e só publica a app que mudou. Usa `--max-instances 2 --min-instances 0 --cpu-throttling`. Autentica sem chaves (Workload Identity Federation).
- `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-b/entrega/configurar-gcp.sh`: configuração única no Cloud Shell (projeto, registo de imagens que só guarda as 2 últimas, conta de serviço, ligação ao GitHub, passos de domínio e orçamento). **Não foi executado.**
- `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-b/entrega/apphosting.yaml`: configuração da reserva (Firebase App Hosting).
- `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-b/entrega/next-config-standalone.patch`: a única alteração de código para o build, uma linha por app.
- Ferramentas e medições:
  - `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-b/ferramentas/medir.sh`
  - `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-b/ferramentas/arranque.sh`
  - `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-b/ferramentas/simular-imagem.sh`
  - `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-b/medicao-fati.log`
  - `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-b/arranque-fati.log`
  - `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-b/medicao-rc.log`
  - `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-b/medicao-cli.log`
- Cópias usadas nos builds: `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-b/fati`, `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-b/rc` e `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-b/rc/app-clientes`, com `.env.production.local` de valores fictícios.

## Esforço (estimado)
- **Conta Google, projeto, workflow, segredos e primeiro deploy das duas apps RC:** 1 dia.
- **Mudanças de código** (Blob → Supabase Storage, `after()`, endereços `vercel.app`, `APP_URL`, segredos do cofre): 1 dia.
- **Testes em paralelo e mudança de DNS** (baixar o TTL antes; a Vercel fica ligada até ao fim): 0,5–1 dia.
- **Fatijardins** (de preferência noutra conta Google, a da própria empresa, com a sua parte grátis): 0,5 dia.
- **Site da RC em janeiro:** 0,5–1 dia, dependendo do que for.
- **Total: cerca de 3,5–4,5 dias.**

## O que ficou por confirmar
- **Rede bloqueada:** netlify, render, koyeb, fly, railway, deno, azure, aws, oracle, cloudflare, firebase.google.com e docs.cloud.google.com não abriram diretamente; os dados delas vêm só da pesquisa web.
- Preço exato da saída de dados do Cloud Run na Europa (~0,12 $/GiB) e se o tráfego entre Cloud Run e Firebase Hosting é grátis.
- O mapeamento de domínio do Cloud Run está em "Preview" e o tempo de emissão do certificado não foi confirmado. Não confirmei se o Cloudflare à frente funciona sem problemas.
- Os "spend caps" (limite de gastos) estarem disponíveis para todos e com que atraso atuam.
- Se o Cloud Run mantém a instância livre durante ~15 min. Para evitar arranques a frio, pode-se fazer um "ping" de 10 em 10 min das 7h às 22h a partir do pg_cron, por ~270 s/mês (estimado).
- **Firebase App Hosting:** suporte a Next.js 16 com `proxy.ts` e `cacheComponents` (o blog da Firebase fala de "obstáculos"), pré-visualização por PR, lista de regiões na UE e custo do Secret Manager (~16 segredos contra 6 grátis, poucos cêntimos).
- Uso comercial nos planos grátis da Netlify, do Render e do Koyeb: não encontrei texto explícito.
- Estado atual da Oracle Always Free (2 OCPU / 12 GB) e do "Free plan" da Fly.io.
- Latências Portugal → Bélgica (~35–45 ms) e Bélgica → Frankfurt (~6–8 ms) são estimativas, não medições.

## Fontes
- [Cloud Run – preços (lido diretamente)](https://cloud.google.com/run/pricing)
- [Cloud Run – domínios personalizados](https://docs.cloud.google.com/run/docs/mapping-custom-domains)
- [Cloud Run – CPU depois da resposta](https://docs.cloud.google.com/run/docs/configuring/cpu-allocation)
- [Limites de gastos da Google Cloud](https://docs.cloud.google.com/billing/docs/how-to/budgets-spend-caps) · [InfoQ nov/2026](https://infoq.com/news/2026/11/google-cloud-spend-caps) · [Firebase: limites de gastos](https://firebase.google.com/docs/projects/billing/spend-caps)
- [Cloud Build – preços](https://cloud.google.com/build/pricing)
- [Rede da Google – preços](https://cloud.google.com/network-tiers/pricing)
- [Firebase App Hosting – custos](https://firebase.google.com/docs/app-hosting/costs) · [Como funciona](https://firebase.google.com/docs/app-hosting/about-app-hosting) · [Cloud Run atrás do Firebase Hosting](https://firebase.google.com/docs/hosting/cloud-run)
- [Azure Container Apps – faturação](https://learn.microsoft.com/en-us/azure/container-apps/billing)
- [Netlify – créditos](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/) · [Projetos pausados](https://docs.netlify.com/manage/accounts-and-billing/billing/resume-paused-projects/) · [Next.js 16 na Netlify](https://www.netlify.com/changelog/next-js-16-deploy-on-netlify/)
- [Render – plano grátis](https://render.com/docs/free)
- [Koyeb – passar a zero](https://www.koyeb.com/docs/run-and-scale/scale-to-zero)
- [Fly.io – faturação](https://fly.io/docs/about/billing/)
- [Railway – plano de 5 $](https://railway.com/changelog/2026-12-04-free-plan-5-dollars.md)
- [Deno Deploy – preços](https://deno.com/pricing)
- [AWS Free Tier jul/2025](https://aws.amazon.com/about-aws/whats-new/2025/07/aws-free-tier-credits-month-free-plan)
- [Oracle Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm) · [InfoQ jul/2026](https://infoq.com/news/2026/07/oracle-cloud-free-tier-limits/)
- [Cloudflare Workers – limites](https://developers.cloudflare.com/workers/platform/limits) · [OpenNext Cloudflare](https://opennext.js.org/cloudflare)
- Métricas da Vercel: leitura via MCP, equipa `team_pgekrG5CQ51M5thwgcLeH2s4`, 27/12/2026.

Regras do contexto cumpridas: nada mudou em produção, nenhuma escrita em bases de dados (só `get_project`), nenhum projeto criado, nenhum valor de segredo mostrado.