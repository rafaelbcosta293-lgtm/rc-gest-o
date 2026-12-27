# Checklist de saída da Vercel — rc-gest-o, rc-clientes (e fatijardins)

Preparada pelo Agente D a 27/12/2026. Só leitura: nada disto foi executado.
Destino de referência: Google Cloud Run, região **europe-west4 (Países Baixos)** ou **europe-west1 (Bélgica)**.
São regiões Tier 1, perto das BDs Supabase em eu-central-1 (Frankfurt). Não usar europe-west3 (Frankfurt), que é Tier 2: a parte gratuita (aplicada a preços Tier 1) cobre aí menos segundos.

## Fase 0 — Antes de mexer no alojamento (ainda na Vercel Pro)
- [ ] 0.1 Comprar um domínio próprio (~10–15 €/ano), p. ex. `gestao.<dominio>` e `app.<dominio>`. Hoje **não há nenhum domínio próprio**: só `rc-gest-o.vercel.app` e `rc-clientes.vercel.app`. Esses nomes ficam na Vercel e perdem-se na saída.
- [ ] 0.2 Pôr o DNS num sítio gratuito e independente (Cloudflare DNS ou o registador).
- [ ] 0.3 **Ainda na Vercel**, ligar os domínios próprios aos dois projetos e mudar tudo para eles (ver 0.4). Assim a troca de alojamento passa a ser só uma mudança de DNS, invisível para quem usa a app. Isto é uma alteração em produção: fá-la quem implementa, com o dono.
- [ ] 0.4 Mudar para o domínio novo cada sítio onde o endereço aparece:
  - Variável `APP_CLIENTES_URL` (projeto rc-gest-o). Gera o QR de presença e as ligações para a app do cliente.
  - Valor por omissão no código: `lib/appClientes/ligacao.ts:24`, `app-clientes/app/(app)/eu/conviteActions.ts:13` e `app-clientes/supabase/functions/notificar/index.ts:30` (sujeito VAPID).
  - Vault da BD rc-gestao: `app_clientes_url_sync` (usado pelo pg_cron `app-clientes-sync` e por `sms-avulsos`).
  - Vault da BD rc-clientes: `gestao_aviso_url` (a campainha `/api/app-clientes/aviso`).
  - Segredo `APP_URL` do GitHub, usado nos 8 workflows de `.github/workflows/`.
  - Supabase Auth dos dois projetos: Site URL e Redirect URLs.
  - Meta (Facebook): URL do webhook `/api/webhooks/facebook`. Webhook de leads `/api/webhooks/leads`: quem o chama (site/formulário) tem de receber o URL novo.
  - Links já enviados por SMS e QR impressos: confirmar se algum aponta para `*.vercel.app`.
- [ ] 0.5 Avisar os clientes da app (PWA). A instalação no ecrã, a sessão e as **subscrições de notificações push estão presas à origem**. Mudar de `rc-clientes.vercel.app` para o domínio próprio obriga a reinstalar e a voltar a aceitar as notificações. Fazer esta mudança **uma só vez**, nesta fase.

## Fase 1 — Retirar o trabalho em segundo plano (pré-requisito para caber no gratuito)
- [ ] 1.1 Substituir `/api/cron/app-clientes` (pg_cron a cada minuto). É 57 % do tempo de funções medido, com média de 1,2 s por chamada. Fica a cargo da solução escolhida pelos outros agentes.
- [ ] 1.2 Mudar os 6 crons do `vercel.json` para pg_cron + pg_net (padrão já usado, com segredo no Vault) ou para GitHub Actions. São: `lembretes-sms` (10:00 UTC), `lembretes-sms-meio-dia` (11:00), `lembretes-sms-tarde` (15:00), `lembretes-sms-noite` (19:00), `aniversarios-sms` (09:10) e `registos-instrutores` (05:20 nos dias 1, 6 e 12). Hoje a Vercel envia `Authorization: Bearer $CRON_SECRET`; quem passar a chamar tem de enviar o mesmo cabeçalho.
- [ ] 1.3 Para os workflows do GitHub basta mudar o segredo `APP_URL`.

## Fase 2 — Armazenamento (Vercel Blob → outro sítio)
- [ ] 2.1 Loja `rc-gestao-backups` (`store_0A3mBM8Ui5TDXYcO`): privada, fra1, **1,56 GB em 44 objetos**. Tem:
  - `backups/AAAA-MM-DD.json`: cópia diária completa das tabelas (`app/api/cron/backup/route.ts:122`). Cerca de 35 MB por dia, **sem limpeza dos antigos**: cresce perto de 1 GB por mês.
  - `registos-instrutores/AAAA-MM.pdf` e `pagamentos-caixa/AAAA-MM.pdf`: arquivo mensal em PDF (`lib/data/arquivoRegistos.ts`), consultado na Administração.
- [ ] 2.2 Escolher o destino. O Supabase Storage gratuito (1 GB por projeto) não chega sem retenção. Opções:
  - Cloudflare R2 (10 GB gratuitos, compatível com S3, opção de jurisdição UE; a confirmar se pede cartão).
  - Google Cloud Storage: os 5 GB "Always Free" são **só em regiões dos EUA**, o que levanta uma questão de RGPD com dados pessoais.
- [ ] 2.3 No código, trocar `@vercel/blob` (`put`, `get`, `list`) por um cliente S3 ou Supabase Storage nos 2 ficheiros acima. Comprimir o JSON (gzip) e apagar cópias com mais de N dias.
- [ ] 2.4 Copiar os 44 objetos atuais para o destino novo e verificar contagem e tamanhos.
- [ ] 2.5 **A loja tem de sair antes de baixar a conta para Hobby.** A Vercel exige transferir ou remover Stores e Domains antes do downgrade (fonte: fórum e documentação, a confirmar no painel).

## Fase 3 — Novo alojamento (por projeto)
### rc-gest-o (raiz do repositório)
- [ ] 3.1 Build `next build`; arranque `next start` (ou `output: 'standalone'` num contentor). Node 24 (a Vercel usa 24.x).
- [ ] 3.2 Copiar as variáveis de ambiente (só os nomes estão aqui; os valores ficam no painel da Vercel):
  - Produção:
    - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
    - `APP_CLIENTES_URL`, `APP_CLIENTES_SUPABASE_URL`, `APP_CLIENTES_SUPABASE_KEY`, `APP_CLIENTES_SYNC_TOKEN`, `APP_CLIENTES_CRON_SECRET`, `APP_CLIENTES_AVISO_SECRET`
    - `CRON_SECRET`, `LEADS_WEBHOOK_SECRET`
    - `META_APP_SECRET`, `META_PAGE_ACCESS_TOKEN`, `META_VERIFY_TOKEN`, `META_LEADS_ESTUDIO_PADRAO`
    - `SMS_GATEWAY_URL_FATIMA`, `SMS_GATEWAY_USERNAME_FATIMA`, `SMS_GATEWAY_PASSWORD_FATIMA`, `SMS_GATEWAY_URL_LEIRIA`, `SMS_GATEWAY_USERNAME_LEIRIA`, `SMS_GATEWAY_PASSWORD_LEIRIA`
    - `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`, `GOOGLE_CALENDAR_ID_FATIMA`, `GOOGLE_CALENDAR_ID_LEIRIA`
    - `ZSGO_API_KEY`, `ZSGO_PRICE_LINE_ID`
    - `BLOB_READ_WRITE_TOKEN` (sai quando sair o Blob)
  - Só Preview: `ZSGO_API_KEY` (sandbox), `ZSGO_API_URL`, `ZSGO_PRICE_LINE_ID`. Se não houver pré-visualizações no destino, estas não fazem falta.
- [ ] 3.3 `maxDuration` de até 300 s em crons e páginas pesadas (`painel/admin/faturas`, `lembretes-sms/numero-cliente`). No Cloud Run, pôr o timeout do serviço a ≥ 300 s.
- [ ] 3.4 `after()` em `app/painel/[estudio]/agenda/actions.ts:40`: envia o lembrete depois da resposta. Com a faturação por pedido do Cloud Run, a CPU fica limitada logo que a resposta sai. Ou se faz `await` antes de responder, ou se aceita que o envio fique lento ou se perca. **Testar.**
- [ ] 3.5 `proxy.ts` (middleware) corre em todos os pedidos, incluindo os de `/api/*`. Num servidor Node corre dentro do mesmo processo: nada a mudar.
- [ ] 3.6 `next/image` em 8 ficheiros. Em `next start` a otimização de imagens corre no servidor (sharp) e gasta CPU; o uso medido é mínimo.
- [ ] 3.7 Cloud Run: 1 vCPU, 512 MiB–1 GiB, concorrência 20–80, mín. 0 instâncias, máx. 2–3, região europe-west4 ou europe-west1. Pôr um orçamento com alertas a 1 € e 5 € na conta de faturação (o Cloud Run exige cartão).

### rc-clientes (Root Directory `app-clientes`, segundo `app-clientes/README.md:7`)
- [ ] 3.8 Variáveis: `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (públicas).
- [ ] 3.9 Cabeçalhos de segurança: já estão em `app-clientes/next.config.ts` e funcionam em qualquer alojamento.
- [ ] 3.10 Consumo muito baixo (2 427 invocações em 4 semanas). Pode partilhar a conta e a parte gratuita com a gestão.

### Ambos
- [ ] 3.11 Builds: hoje há cerca de 375 deploys de produção por mês (100 em 8 dias) e cada push constrói os **dois** projetos. No destino, construir só o projeto que mudou (filtros de caminho no GitHub Actions ou Cloud Build) e confirmar os minutos gratuitos de build.
- [ ] 3.12 Proteções a recriar? Na Vercel está ligada a "Vercel Authentication" (`ssoProtection`, `all_except_custom_domains`): protege só os URLs de pré-visualização e de deployment, não o domínio principal. Sem Firewall nem WAF personalizados, sem integrações do Marketplace, sem Log Drains, sem Edge Config e sem Web Analytics (verificado). Não há nada a migrar aqui.

## Fase 4 — Corte (por projeto, num domingo; ao domingo o uso por pessoas é cerca de 3 % do de um dia útil)
- [ ] 4.1 Pôr o serviço novo a funcionar num URL temporário e testar: login, agenda (marcar, desmarcar, check-in), pagamentos, a app do cliente a fazer um pedido e a gestão a vê-lo, crons chamados à mão.
- [ ] 4.2 Baixar o TTL do DNS para 60–300 s com 24 h de antecedência.
- [ ] 4.3 Apontar o DNS do domínio próprio para o novo alojamento (mapeamento de domínio no Cloud Run, ou um proxy Cloudflare em frente).
- [ ] 4.4 Durante 24–48 h, manter os dois alojamentos com as mesmas variáveis e a mesma BD (as BDs não mudam). Rever os erros nos registos do destino.
- [ ] 4.5 Na Vercel: confirmar 48 h sem tráfego em produção (Observability). Pausar o projeto (`pause_project`, reversível).

## Fase 5 — Sair do Pro (só depois das fases 1–4)
- [ ] 5.1 Confirmar o ciclo em Settings → Billing. Pelo histórico, a renovação deve ser a ~26/01/2027 (a confirmar). O Pro custa ~0,67 $ por dia.
- [ ] 5.2 Apagar a loja Blob (depois da 2.4) e qualquer domínio comprado na Vercel (não há nenhum).
- [ ] 5.3 Apagar os projetos `rc-gest-o`, `rc-clientes` e `fatijardins`, ou deixá-los pausados. O Hobby **proíbe uso comercial**: não podem continuar a servir a RC nem a Fatijardins.
- [ ] 5.4 Settings → Billing → Downgrade Plan (ou apagar a equipa). Ao baixar, a Vercel remove todos os membros exceto o dono. Há relatos de projetos pausados logo a seguir, por o uso do ciclo Pro contar para os limites do Hobby. Por isso **o downgrade é o último passo**.
- [ ] 5.5 Guardar as últimas faturas (PDF) e confirmar que não há cobrança em fevereiro.

## Fatijardins (mesma equipa Vercel)
- Projeto `fatijardins`: último deploy de produção em **ERROR**, só com `fatijardins.vercel.app`, região de funções por omissão cdg1, sem domínio próprio. Sai pela mesma ordem, quando a nova conta Supabase da Fatijardins existir.
