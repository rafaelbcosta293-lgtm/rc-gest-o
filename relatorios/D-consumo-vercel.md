Medi o consumo das últimas 4 semanas: sem o trabalho em segundo plano, a RC cabe na parte gratuita do Google Cloud Run com folga, e cabe também com o dobro dos utilizadores. A sincronização ao minuto não pode ficar como está: sozinha leva 57 % de todo o tempo de processamento. O Netlify gratuito não serve. Não alterei nada em produção.

## Resumo para o dono
1. **O que pesa é a sincronização ao minuto, não as pessoas.** `/api/cron/app-clientes` correu 40 318 vezes em 4 semanas, 1,2 s de cada vez. As pessoas a usar a gestão e a app do cliente ocupam 43 % do tempo.
2. **Sem essa sincronização cabe no Google Cloud Run gratuito.** Gasta cerca de 34 % do limite de processamento e 23 % do de pedidos. Com o dobro dos utilizadores, cerca de 64 % e 46 %.
3. **Se a sincronização ficar tal como está, o dobro dos utilizadores já passa o limite (~103 %).** Tem mesmo de mudar.
4. **Não existe nenhum domínio próprio.** Tudo corre em `rc-gest-o.vercel.app` e `rc-clientes.vercel.app`, nomes que ficam na Vercel. O primeiro passo é comprar um domínio (~10–15 €/ano) e passar todos para ele ainda na Vercel. Assim a mudança de alojamento depois é invisível.
5. **As cópias de segurança diárias (1,56 GB) estão no armazenamento da Vercel e crescem ~1 GB por mês.** Têm de sair antes de cancelar.
6. **Cancelar o Pro é o último passo.** Há relatos de projetos pausados logo a seguir à descida para o plano gratuito.
7. **Custo que talvez não seja zero:** o tráfego de saída do Google na Europa deverá custar uns 0,2–0,6 $/mês (preço por confirmar), e o Cloud Run exige um cartão registado.

## 1. Números medidos (com prova)
Fonte: observabilidade da Vercel (só leitura), 29/11 a 26/12/2026, 28 dias.

| | Pedidos | CPU | Tempo dos pedidos (soma) |
|---|---|---|---|
| rc-gest-o, total | 427 967 | 11 468 s | 84 373 s |
| Sincronização ao minuto (`/api/cron/app-clientes`) | 40 318 | 3 657 s | 48 648 s (57,4 %, média 1 207 ms) |
| Outros crons | 440 | 189 s | 1 742 s (`sms-avulsos` demora em média 25 s, `backup` 17 s) |
| Campainha (`/api/app-clientes/aviso`) + webhooks | 39 | 4 s | 46 s |
| Páginas e Server Actions da gestão | 365 659 | 6 975 s | 29 723 s (média 81 ms) |
| Pedidos automáticos enquanto a app está aberta | 21 511 | 643 s | 4 214 s |
| rc-clientes, total | 2 427 | 123 s | 379 s |
| `proxy.ts` (corre antes de cada pedido) | 430 531 + 2 731 | 4 615 + 44 s | 3,11 + 0,07 GB-h |
| Ficheiros estáticos / redirecionamentos | 34 006 / 2 888 | — | — |

- Os pedidos automáticos com a app aberta vêm de três verificações periódicas: chegadas na agenda (a cada 60 s), contactos agendados (120 s) e estado do gateway de SMS (300 s).
- **Dias úteis vs fim de semana (rc-gest-o):**
  - Dia útil (17 dias): em média 22 812 pedidos por dia, dos quais 21 354 de pessoas.
  - Fim de semana: 4 269 por dia (sábado ~6,5 mil, domingo ~2 mil).
  - Feriados (1/12, 8/12 e 25/12): ~2 000 por dia.
  - A parte em segundo plano é quase constante, ~1 455 pedidos e ~1 800 s por dia, com ou sem pessoas.
  - Dia mais carregado: 23/12, com 36 191 pedidos.
- **Faturação de 1 dia** (22/12 08:00 a 23/12 08:00 UTC, rc-gest-o): 0,366 h de CPU ativa, 2,48 GB-h de memória (≈ 4 466 s de instância ativa), 51 534 invocações faturadas, 0,23 GB transferidos, 52 min de builds.
- **Faturação de 28 dias:** Pro 18,67 $. O resto do uso (~9,4 $) foi coberto pelo crédito incluído: observabilidade 2,92 $, builds 3,58 $, CPU 1,04 $, memória 0,73 $.
- **Outros factos medidos:**
  - Todas as funções correm em fra1 (Frankfurt). As duas BDs Supabase estão em eu-central-1 (Frankfurt).
  - A memória por função é 2 GB.
  - Houve 100 deploys de produção em 8 dias (≈ 375 por mês): cada push constrói os dois projetos.
- A Vercel não regista o nome das Server Actions (o campo vem vazio). Elas aparecem como pedidos POST: 11 149 na gestão.

## 2. Projeção vs. planos gratuitos
Pressupostos (são estimativas):
- Uso o tempo total dos pedidos, não só a CPU, porque o Cloud Run cobra o tempo de instância durante o pedido, incluindo as esperas pela BD.
- Somo o tempo do `proxy.ts`.
- Acrescento 25 % de folga e arranques a frio a 1,5 s cada.
- Confirmei a folga contra a faturação de 22/12: tempo de instância cobrado ≈ 1,07–1,14 vezes a soma dos tempos dos pedidos.

Limites do Cloud Run com faturação por pedido, verificados hoje em cloud.google.com/run/pricing: 180 000 vCPU-s, 360 000 GiB-s e 2 M pedidos por mês, aplicados a preços Tier 1.

| Cenário (por mês) | vCPU-s (1 vCPU) | Memória a 512 MiB | Pedidos |
|---|---|---|---|
| A. Sem segundo plano, utilizadores de hoje | ~61 800 → **34 %** (margem 66 %) | 9 % | 464 mil → 23 % |
| B. Sem segundo plano, dobro dos utilizadores | ~115 400 → **64 %** (margem 36 %) | 16 % | 927 mil → 46 % |
| C. Com a sincronização como hoje | ~131 100 → 73 % | 18 % | 25 % |
| D. Sincronização como hoje + dobro dos utilizadores | ~184 700 → **103 % (não cabe)** | — | — |
| E. Mês pesado (todos os dias úteis como 23/12) | 66 % (dobro dos utilizadores: ~131 %) | — | — |

- **Região:** usar europe-west4 (Países Baixos) ou europe-west1 (Bélgica), que são Tier 1. Frankfurt (europe-west3) é Tier 2 e a parte gratuita cobre lá menos segundos.
- **Tráfego de saída:** o gratuito é só 1 GiB/mês na América do Norte. Na Europa paga-se: medi ~1,8 GB/mês de respostas, mais os ficheiros estáticos.
- **Netlify gratuito:** 300 créditos/mês; computação a 10 créditos/GB-h e 2 créditos por 10 mil pedidos (fonte: pesquisa sobre a documentação deles, alterada em abril de 2026).
  - O cenário A já gasta ~212 créditos sem contar largura de banda.
  - Cada deploy de produção custa 15 créditos. Com ~375 deploys/mês não cabe.
  - No plano gratuito, quando os créditos acabam os sites ficam pausados.
  - **Não serve.** Não consegui abrir netlify.com (o domínio não está permitido nesta sessão), por isso ficou por confirmar.
- **Outros:** o Cloudflare Workers não serve (só ~10 ms de CPU por pedido). Render e Fly.io não verifiquei (por confirmar).

## 3. O que tem de sair da Vercel
- **Domínios:** só `*.vercel.app` (verifiquei os três projetos). Nenhum domínio próprio nem DNS na Vercel.
- **Onde o endereço `vercel.app` está gravado:**
  - Variável `APP_CLIENTES_URL`.
  - No código: `lib/appClientes/ligacao.ts:24`, `app-clientes/app/(app)/eu/conviteActions.ts:13`, `app-clientes/supabase/functions/notificar/index.ts:30`.
  - No Vault das BDs: `app_clientes_url_sync` e `gestao_aviso_url`.
  - No GitHub: o segredo `APP_URL`, usado por 8 workflows.
  - Configuração de login do Supabase (Site URL e Redirect URLs), webhook do Meta e webhook de leads.
- **App do cliente:** a instalação no telemóvel e as notificações push estão presas ao endereço. Os clientes vão ter de reinstalar uma vez, por isso convém mudar para o domínio próprio uma só vez.
- **Variáveis de ambiente:** rc-gest-o tem 30 entradas (lista completa só com nomes na checklist); rc-clientes tem `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- **Vercel Blob:** loja `rc-gestao-backups`, privada, fra1, 1,56 GB em 44 objetos. Guarda:
  - `backups/AAAA-MM-DD.json`, uma cópia diária de ~35 MB, sem limpeza das antigas;
  - os PDFs mensais `registos-instrutores/` e `pagamentos-caixa/`.
  - Código afetado: `@vercel/blob` em `app/api/cron/backup/route.ts` e `lib/data/arquivoRegistos.ts`.
  - Destino sugerido: Cloudflare R2 (10 GB gratuitos, com opção UE), com compressão e limpeza das cópias antigas. O Supabase Storage (1 GB) não chega; os 5 GB gratuitos do Google Cloud Storage são só nos EUA, o que levanta uma questão de RGPD.
- **Código:** a única dependência `@vercel/*` é `@vercel/blob`. Não há `process.env.VERCEL*` nem cabeçalhos `x-vercel` (pesquisei com `git grep` em `origin/rc-atual`).
  - Atenção ao `after()` em `app/painel/[estudio]/agenda/actions.ts:40` (lembrete enviado depois da resposta). No Cloud Run com faturação por pedido, a CPU fica limitada depois da resposta, por isso tem de ser testado.
  - Há `maxDuration` até 300 s: o timeout do novo serviço tem de ser ≥ 300 s.
- **Crons do `vercel.json`:** 4 lembretes de SMS (10:00, 11:00, 15:00, 19:00 UTC), aniversários (09:10) e registos de instrutores (dias 1, 6 e 12 às 05:20). Autenticam com `Bearer CRON_SECRET`.
- **Definições:**
  - Região fra1 vem do `vercel.json`; o padrão do projeto rc-gest-o é iad1, mas não se usa.
  - Node 24.x; build `next build`; Fluid ligado.
  - rc-clientes tem Root Directory = `app-clientes` (segundo `app-clientes/README.md:7`; a API não o mostrou).
- **Proteções e integrações:** proteção da Vercel só nos URLs de pré-visualização. Não há integrações, Log Drains, Edge Config, firewall personalizado nem Web Analytics (verificado). Não há nada a recriar.
- **Fatijardins:** último deploy em ERRO, só tem `fatijardins.vercel.app`.

## 4. Cancelamento do Pro
- **Ciclo atual:** o Pro está a ser cobrado ~0,67 $/dia (verificado). A renovação deve ser a ~26/01/2027, pela data de subida a Pro (a confirmar em Settings → Billing).
- **Descer para Hobby:** é em Settings → Billing → Downgrade Plan. Remove todos os membros exceto o dono e exige retirar primeiro as Stores (o Blob) e os Domains. Há relatos de pausa imediata porque o uso do ciclo Pro conta para os limites do Hobby. Fonte: fórum e documentação via pesquisa; não consegui abrir vercel.com.
- **Uso comercial:** o Hobby proíbe-o, por isso não serve nem para a RC nem para a Fatijardins.
- **Ordem segura:**
  1. Domínio próprio, ainda na Vercel.
  2. Retirar a sincronização ao minuto e os crons.
  3. Mudar o Blob.
  4. Novo alojamento num endereço de teste.
  5. Corte por DNS num domingo (ao domingo o uso por pessoas é ~3 % de um dia útil).
  6. 48 h com os dois alojamentos a funcionar.
  7. Pausar e depois apagar os projetos.
  8. Downgrade, por último.

## Ficheiros
- Checklist passo a passo por projeto: `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-d/checklist-migracao-vercel.md`
- Resumo das medições: `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-d/dados/resumo_medicoes.json`
- Por rota (133 rotas): `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-d/dados/rotas_4semanas_20261129_20261226.tsv`
- Por categoria: `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-d/dados/categorias_4semanas.tsv`
- Por dia: `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-d/dados/diario_4semanas.tsv` e `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-d/dados/diario_4semanas.json`
- Projeções: `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-d/dados/projecao_cloud_run.txt`
- Faturação em bruto: `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-d/dados/billing_20261223.raw.txt` (1 dia) e `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-d/dados/billing_1129_1227.raw.txt` (28 dias, de uma execução anterior)
- Deploys: `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-d/dados/deploys_producao_100_mais_recentes.tsv`

## O que ficou por confirmar
- Data exata de renovação e o que acontece ao dinheiro do ciclo em curso: não está na documentação oficial que consegui ler.
- Limites atuais do Hobby.
- Preço do tráfego de saída do Google na Europa.
- Créditos do Netlify para largura de banda e se o plano gratuito permite uso comercial.
- Se o R2 exige cartão.
- Minutos de build gratuitos no destino.
- Root Directory da rc-clientes no painel da Vercel.
- O `git fetch` de `rc-atual` falhou ("couldn't find remote ref"). Usei a cópia local de `origin/rc-atual` (2f8caa4, de 25/12).
- vercel.com, netlify.com e docs.netlify.com não estão permitidos na rede desta sessão. Para confirmar estes pontos diretamente, têm de ser permitidos.

Fontes externas: [Cloud Run pricing](https://cloud.google.com/run/pricing) · [Netlify – how credits work](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/how-credits-work/) · [Netlify – credit-based plans](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/credit-based-pricing-plans/) · [Netlify pricing update](https://www.netlify.com/changelog/netlify-pricing-update-introducing-credit-based-plans/) · [Vercel Pro plan](https://vercel.com/docs/plans/pro-plan) · [Vercel community – downgrade e pausa](https://community.vercel.com/t/vercel-account-paused-after-downgrading-from-pro-to-hobby-plan/35608) · [Vercel community – uso do Pro conta no Hobby](https://community.vercel.com/t/downgrading-from-pro-to-hobby-is-ridiculous-when-previous-paid-usage-still-counts/1000000112)