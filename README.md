# Plano custo zero — RC e Fatijardins

Trabalho de análise e protótipos para deixar de pagar o Vercel Pro (objetivo:
cancelar até 21/01/2027) sem parar o dia a dia da RC.

O plano final, para ler, está no documento "Plano para deixar de pagar a
Vercel — RC e Fatijardins" (Claude Docs). Este ramo guarda o material de
suporte: relatórios, código preparado e medições.

**Nada neste ramo está em produção**, exceto o que está em `aplicado/`.

## Conteúdo

| Pasta | O quê |
|---|---|
| `relatorios/` | Relatório final de cada agente: A (sincronização), B (alojamento), C (Supabase e tarefas), D (consumo e saída da Vercel), E (crítica do plano) |
| `plano-rascunho.md` | Síntese dos quatro relatórios que foi dada ao agente crítico (o plano final incorpora as correções do E) |
| `contexto.md` | Contexto e regras dadas aos agentes |
| `agente-a/` | Sincronização imediata gestão → app do cliente: `alteracoes.diff` (aplica-se sobre o commit 2f8caa4 do ramo de produção), `reverter.sql`, testes |
| `agente-b/entrega/` | Dockerfile, workflow de deploy para o Google Cloud Run, script de configuração do Google Cloud, alternativa Firebase App Hosting, patch `output: "standalone"` |
| `agente-b/medicoes/` | Arranque a frio, memória e tempos de resposta medidos em cópias |
| `agente-c/sql/` | SQL para o Supabase da RC: limpeza do histórico, KPIs e estado dos clientes em SQL, agendamento das tarefas, bucket de PDFs, reversão. **Não correr o `05_fase2_edge_function.sql` nem a parte (B) de `rc-clientes/01`** (ver relatório E, B4) |
| `agente-c/app-alteracoes/` | `arquivoRegistos.ts` com Supabase Storage em vez de Vercel Blob |
| `agente-c/copias-seguranca/` | Cópia de segurança diária cifrada (workflow + scripts de cópia e restauro) |
| `agente-d/` | Checklist de saída da Vercel por projeto e medições agregadas de 4 semanas (sem dados de faturação em bruto) |
| `aplicado/arquivo-historico/` | **Em produção desde 27/12/2026** (ver abaixo) |

## Já aplicado em produção

### 27/12/2026 — Arquivo do histórico do pg_cron (rc-gestao)

O histórico de execuções do pg_cron (`cron.job_run_details`) ocupava 88 MB dos
149 MB da base de dados e crescia ~80 MB/mês. A pedido do dono, o histórico é
gravado em ficheiro **antes** de ser apagado.

- Edge Function `arquivar-historico-cron` (código em `aplicado/arquivo-historico/`),
  publicada sem verificação de JWT; autentica com o cabeçalho
  `x-arquivo-segredo`, comparado com o segredo `arquivo_historico_segredo` do
  Vault (gerado dentro da base de dados; o valor nunca saiu de lá).
- Bucket privado `arquivo-historico` (Storage da rc-gestao).
- Cada chamada trata o mês civil mais antigo com linhas de mais de 7 dias:
  exporta para `cron/AAAA-MM/<de>_a_<ate>_execucoes.csv.gz` (as execuções, com o
  comando por número) e `..._comandos.csv` (os comandos e os jobs atuais),
  relê os ficheiros e compara SHA-256, e só então apaga essas linhas numa
  transação que confirma o número de linhas apagadas. `?ensaio=1` não apaga.
- Job pg_cron `arquivar-historico-cron`, `*/10 3 1 * *` (dia 1 de cada mês,
  6 chamadas entre as 03:00 e as 03:50 UTC).
- Primeira execução: outubro (683 linhas), novembro (25 278) e 1–20 de
  dezembro (54 590) arquivados e apagados. Ficam 7 dias na base de dados.
- O tamanho mostrado no painel não desce (o `vacuum full` exige
  `supabase_admin`); o espaço é reaproveitado e a tabela deixa de crescer.

SQL aplicado (via SQL Editor/MCP, não registado como migração):

```sql
insert into storage.buckets (id, name, public) values ('arquivo-historico', 'arquivo-historico', false)
  on conflict (id) do nothing;
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'arquivo_historico_segredo',
  'Chave para chamar a Edge Function arquivar-historico-cron')
  where not exists (select 1 from vault.secrets where name = 'arquivo_historico_segredo');
select cron.schedule('arquivar-historico-cron', '*/10 3 1 * *', $$
  select net.http_post(
    url := 'https://ttlrwfdxslbuhaaxwhev.supabase.co/functions/v1/arquivar-historico-cron',
    headers := jsonb_build_object('Content-Type','application/json',
       'x-arquivo-segredo', (select decrypted_secret from vault.decrypted_secrets where name='arquivo_historico_segredo')),
    body := '{}'::jsonb, timeout_milliseconds := 140000)
$$);
```

Para desfazer: `select cron.unschedule('arquivar-historico-cron');` e apagar a
Edge Function no painel. Os ficheiros já arquivados ficam no bucket.

## Atualizações de segurança do Next.js (27/12/2026)

- Fatijardins 16.4.0 → 16.4.6 (duas falhas críticas): ramo `ccr-a0400bef-k6av5b`.
- RC Gestão 16.4.3 → 16.4.6 (sete falhas moderadas): ramo
  `claude/rc-seguranca-next-16-4-6`, criado a partir do commit de produção
  2f8caa4; ainda não está no ramo de produção.
