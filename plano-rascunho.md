# Rascunho do plano final: tudo a custo zero (para revisão crítica)

## Conclusões dos 4 agentes (resumo fiel)
- **A (sincronização):** a volta do minuto chama o alojamento 1 440×/dia, quase sempre sem trabalho (6 h medidas: 0 pedidos, 0 contas copiadas; 2 contas ativas na app). Proposta: Edge Function `app-clientes-sync` no projeto rc-gestao, reaproveitando o mesmo código TS; gatilhos nas tabelas relevantes escrevem marcas (`app_clientes_marcas`) e acordam a função por pg_net após commit; campainha de pedidos aponta para a função; volta de segurança de 5 em 5 min no pg_cron. Resultado: 0 chamadas/dia ao alojamento para sincronizar, dados novos na app do cliente em ~1–3 s (hoje treinos/presenças/avaliações demoram até 5 min). Separação de segurança mantida. Interruptor `acordar`, corre em paralelo, reversão em 1 min. Testes: 25 de gatilhos (PGlite), 11 e2e da função, vitest 699/699, tsc/eslint/deno check limpos. ~2 dias + 1 semana de observação. Ficheiros em agente-a/.
- **B (alojamento):** Google Cloud Run europe-west1 (Tier 1). Prova: build standalone das 3 apps ok; arranque a frio 0,43–0,56 s (até 2,9 s com disco frio); memória 90–170 MB; p95 21–63 ms. Dockerfile único, workflow GitHub Actions (push → produção, PR → link de pré-visualização, só publica a app que mudou, `--max-instances 2`), script de configuração GCP. Reserva: Firebase App Hosting; fora da Google: Azure Container Apps. Rejeitados: Netlify (créditos acabam e pausa), Render (acorda em ~1 min), Koyeb (0,1 vCPU), Cloudflare (10 ms CPU), AWS (créditos de 6 meses), Oracle (manutenção). Mudanças de código: `@vercel/blob`, `after()` em `agenda/actions.ts:40` (SMS depois da resposta; no Cloud Run a CPU é travada após resposta), endereços `vercel.app` no código/Vault/segredos GitHub, `maxDuration` → `--timeout 300`. **Aviso de segurança do Next.js** nas versões 16.4.0 (Fatijardins) e 16.4.3 (RC Gestão em produção). ~3,5–4,5 dias.
- **C (Supabase e tarefas):** cabe no Free. **Urgente:** `cron.job_run_details` ocupa 88 MB dos 149 MB da rc-gestao, cresce ~80 MB/mês → passa 500 MB ~maio 2027; limpeza = SQL de 10 min. **GitHub Actions não cumpre horários** (alertas 28/168 em 7 dias, presenças 29/672, diárias com 4–9 h de atraso; KPIs gravados com a data errada). Tudo passa para pg_cron (único relógio): KPI e estado de clientes em SQL puro (testado, 12 casos); lembretes SMS, aniversários, registos de instrutores, alertas, séries da agenda → pg_cron chama as rotas da app (fase 1) e depois Edge Function (fase 2). Presenças já estão em pg_cron (o workflow é duplicado). Cópias de segurança: `supabase db dump` cifrado com age num repositório GitHub privado só para isso (35 dias diárias + mensal permanente). PDFs mensais → bucket `arquivo` no Supabase Storage. Contas: não juntar as BDs RC; Fatijardins em conta própria; site sem BD própria (usa webhook de leads); app pessoal só em conta de familiar se for mesmo dono. Repositório deve passar a privado. Ficheiros em agente-c/.
- **D (consumo e Vercel):** 4 semanas: a sincronização é 57 % do tempo de processamento. Sem segundo plano: 34 % do limite de vCPU-s do Cloud Run (64 % com o dobro dos utilizadores), 23 % dos pedidos. Com a sincronização como está + dobro dos utilizadores: 103 % (não cabe). **Não há domínio próprio**: tudo em `*.vercel.app`; a app do cliente (PWA, push) está presa ao endereço → os clientes reinstalam uma vez; mudar de endereço só uma vez. Vercel Blob `rc-gestao-backups`: 1,56 GB (cópias diárias ~35 MB sem limpeza + PDFs). ~375 deploys de produção/mês (cada push constrói os 2 projetos). Downgrade: exige retirar Blob e domínios; relatos de pausa logo a seguir; fazer por último. Renovação ~26/01. Tráfego de saída da Google na Europa pode custar ~0,2–0,6 $/mês. Checklist em agente-d/.

## Arquitetura final
| Peça | Onde | Custo |
|---|---|---|
| Apps RC Gestão, RC Clientes, site RC, Fatijardins | Google Cloud Run europe-west1, conta Google do dono | 0 € (+ cêntimos de tráfego, a confirmar) |
| Sincronização gestão↔cliente | Edge Function + gatilhos no rc-gestao | 0 € |
| Tarefas agendadas (SMS, alertas, KPIs, estados) | pg_cron no Supabase (único relógio) | 0 € |
| Bases de dados | Supabase Free: rc-gestao + rc-clientes (conta do dono); Fatijardins (conta da Fatijardins) | 0 € |
| Cópias de segurança | pg_dump cifrado → repositório GitHub privado | 0 € |
| PDFs mensais | Supabase Storage (bucket `arquivo`) | 0 € |
| Código | GitHub (repositório passa a privado) | 0 € |
| App pessoal | Vercel Hobby (uso pessoal) + Supabase em conta de familiar dono | 0 € |
| Domínio | um domínio da RC (o do site, ou novo) com subdomínios | ~10–15 €/ano |

## Calendário (objetivo: cancelar antes de ~26/01)
- **Semana 1 (28/12–03/01), sem risco:** limpar histórico do cron; atualização de segurança do Next.js; conta Google Cloud + orçamento 1 € + limite de gastos; decidir domínio; repositório de cópias + 1.ª cópia + ensaio de restauro; descarregar cópias do Blob.
- **Semana 2 (04–10/01):** sincronização nova em paralelo (interruptor), depois desligar a volta do minuto; tarefas para pg_cron; desligar workflows GitHub e crons do vercel.json; PDFs para o Storage; `after()` → `await`.
- **Semana 3 (11–17/01):** Cloud Run em endereço de teste para RC Gestão e RC Clientes; testes; Fatijardins (nova BD na conta da empresa) no Cloud Run.
- **Semana 4 (18–24/01):** domínio final; corte por DNS num domingo; 48 h com os dois alojamentos; site da RC.
- **Até 25/01:** apagar Blob e projetos Vercel; downgrade.

## Decisões do dono
1. Criar conta Google Cloud com cartão (guiado).
2. Domínio: o do site da RC (pedir já ao programador) ou comprar novo.
3. Autorizar alterações na RC (código e BDs) conforme o plano.
4. Fatijardins: alguém cria a conta Supabase da empresa.
5. App pessoal: conta de familiar ou adiar.

## Perdas face à Vercel
CDN global; 1–3 s na 1.ª visita após ~15 min parado (mitigável com toque do pg_cron 7h–22h); painel menos amigável; proteção de versões; firewall.

## Pontos em aberto que eu (coordenador) vejo
- Builds: com repositório privado, o GitHub Free dá ~2 000 min/mês de Actions; ~375 deploys/mês × ~3–4 min pode ficar perto do limite. Alternativa: Cloud Build (parte gratuita a confirmar) ou reduzir deploys.
- Calendário apertado e dependente do domínio do site, que só chega em janeiro.
