# Contexto comum: passar tudo a custo zero (RC + Fatijardins + app pessoal)

## Objetivo do dono (decisão tomada, não reabrir)
- **Deixar de pagar o Vercel Pro (20 $/mês)** e ficar a 0 €/mês (só domínios, ~10–15 €/ano cada).
- Cancelar antes da próxima renovação (~26/01/2027).
- Solução **completa, eficaz, gratuita, o mais simples possível, com os caminhos mais curtos**.
- **Requisito inegociável:** a RC é um negócio real em uso diário (agenda, reservas e cancelamentos de alunos, planos de treino, avaliações). Tudo tem de ficar atualizado **no momento**, dentro de cada app e entre apps. O dia a dia não pode parar durante a mudança.
- O dono não é programador. Prefere poucas peças e pouca manutenção.

## Projetos
| Projeto | Código | Vercel (equipa `team_pgekrG5CQ51M5thwgcLeH2s4`, plano Pro) | Supabase |
|---|---|---|---|
| RC Gestão | ref git `origin/rc-atual` (raiz do repo) | `rc-gest-o` (`prj_NyAXQ0QsG7Fiava2OnXBjuDhgZFV`) | `rc-gestao` (`ttlrwfdxslbuhaaxwhev`) |
| RC Clientes | ref git `origin/rc-atual`, pasta `app-clientes/` | `rc-clientes` (`prj_WZsAzFY2R7L2xkJnXVkvPPc5GC3M`) | `rc-clientes` (`wmroyttflesppzgcbizd`) |
| Fatijardins | ramo `ccr-a0400bef-k6av5b`, pasta `fatijardins/` (checkout em /home/user/rc-gest-o/fatijardins) | `fatijardins` (`prj_XDgoNtI3BNxBzdV0ilxnkSShbPGG`) | `fatijardins` (`iodjvvtumuhlvdsemhbb`, PAUSADO; vai ser recriado numa conta Supabase da própria Fatijardins) |
| Site da RC | ainda com outro programador; passa para o dono em janeiro (domínio, alojamento, BD) | — | desconhecido |
| App pessoal/família | ainda não existe (eventos, despesas, obra da casa em 2027) | — | — |

Todas as apps são Next.js 16 (App Router, Server Actions, `cacheComponents`) + Supabase (Auth, RLS, Storage).

## Factos já apurados
- 26/11/2026: a Vercel pausou rc-gest-o e rc-clientes por esgotar o processamento do plano Hobby. A sincronização gestão↔cliente corria de 20 em 20 s (4 320 chamadas/dia). Passou a minuto a minuto e a conta passou a Pro no mesmo dia (migração `supabase/migrations/20261126100000_app_clientes_cron_ao_minuto.sql`).
- O plano Hobby da Vercel **proíbe uso comercial**: não serve para RC nem Fatijardins.
- Consumo num domingo (20/12), rc-gest-o: 0,116 h de Active CPU, 1,47 GB-h de memória, 13 360 invocações, 70 659 eventos de observabilidade; rc-clientes quase nada. No último mês (26/11–26/12): utilização de ~10 $ (Active CPU ~1,14 $, memória ~0,80 $, observabilidade ~3,19 $, build/storage ~4,2 $), coberta pelo crédito incluído; pago só o lugar Pro (20,65 $).
- Arquitetura RC (ver `app-clientes/README.md` em `origin/rc-atual`): duas BDs **separadas de propósito por segurança**. A gestão corre `/api/cron/app-clientes` chamada pelo pg_cron da BD `rc-gestao` (job `app-clientes-sync`, a cada minuto): lê os pedidos da BD do cliente e copia para lá os dados de cada cliente. Pedidos do cliente → "campainha" imediata (`/api/app-clientes/aviso`, gatilho na BD `rc-clientes`). Dados gestão → cliente (agenda, planos, avaliações) **só passam na volta do minuto**.
- Outras tarefas: `vercel.json` (6 crons diários de SMS, aniversários, registos de instrutores); `.github/workflows/*` (alertas de hora a hora, presenças de 15 em 15 min, backup, estado de clientes, KPIs, séries da agenda, lembretes); pg_cron `sms-avulsos` a cada minuto, só chama a app quando há fila.
- Supabase gratuito: 2 projetos ativos por pessoa (dono ou administrador). O dono tem rc-gestao + rc-clientes ativos (vagas cheias).
- Cloudflare Workers gratuito: ~10 ms de CPU por pedido, insuficiente para SSR Next.js. Google Cloud Run (faturação por pedido) conta o tempo de instância durante o pedido, não só a CPU.

## Regras para os agentes (obrigatórias)
1. **Não alterar nada em produção:** nenhum ficheiro em /home/user/rc-gest-o (nem commits, nem push), nenhuma escrita nas BDs (só `SELECT` de metadados: tamanhos, jobs, extensões, contagens; **não ler dados pessoais** de clientes ou alunos), nenhuma alteração ou deploy na Vercel, nenhum projeto criado em lado nenhum.
2. **Ir o mais longe possível em cópia:** protótipos, código, SQL, Dockerfiles e builds de teste podem ser feitos numa cópia do código dentro da tua pasta em `/tmp/claude-0/s/593981444455/scratchpad/gratuito/<o-teu-agente>/` (exemplo: `git -C /home/user/rc-gest-o archive origin/rc-atual | tar -x -C <pasta>`). `npm ci` e builds são permitidos (o registo npm está acessível; não há Docker).
3. Nunca mostrar valores de segredos ou variáveis de ambiente (só nomes).
4. Distinguir sempre o que **verificaste** (com prova: ficheiro:linha, consulta, documentação oficial) do que **estimas**. Limites de planos gratuitos mudam: indica a fonte e a data, ou marca "a confirmar".
5. Relatório final em português de Portugal, direto, para um dono não programador, com uma parte técnica para quem vai implementar.
