## Agente A — sincronização da RC Gestão com a RC Clientes sem volta de minuto a minuto

### Resumo para o dono

- **Hoje o servidor de alojamento é chamado 1 440 vezes por dia, e quase sempre sem nada para fazer.** Verifiquei as últimas 6 horas: 360 voltas, 0 pedidos tratados, 0 contas copiadas. Só há 2 contas ativas na app. E há uma lacuna: um treino, uma presença ou uma avaliação nova só chega à app do cliente até 5 minutos depois.
- **Recomendo pôr a sincronização numa Edge Function da Supabase, dentro do projeto da gestão.** É grátis (500 000 chamadas por mês). Corre exatamente o mesmo código que já existe.
- **A própria base da gestão avisa a função quando algo muda.** Os pedidos dos clientes continuam a entrar pela "campainha" que já existe. Fica uma volta de segurança de 5 em 5 minutos.
- **Resultado:** 0 chamadas por dia ao alojamento para sincronizar (hoje são 1 440), e um plano ou treino novo aparece na app em cerca de 1 a 3 segundos.
- **A segurança fica igual.** A base da app do cliente não recebe nenhuma chave nova e continua sem conseguir ler nada da gestão.
- **A mudança faz-se sem parar nada.** Tudo vem com interruptor: o sistema novo corre ao lado do atual e a volta do minuto só se desliga no fim. Voltar atrás leva 1 minuto (`/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-a/prototipo/reverter.sql`).
- **Esforço:** cerca de 2 dias de trabalho, mais uma semana de observação. Não mexi em nada em produção (o repositório continua limpo e nas bases só fiz consultas de leitura).

---

### Parte técnica

**1. O que medi (com prova)**

- **Job `app-clientes-sync` (pg_cron, base `rc-gestao`):** corre a cada minuto, `* * * * *`. Teve 1 440 execuções em 24 h, todas bem-sucedidas.
- **Respostas da rota** (`net._http_response`, 6 h): 360 respostas 200. Somadas dão 0 pedidos, 0 registos, 0 contas copiadas, 0 erros, e no máximo 2 contas vistas por volta.
- **Duração de uma volta:** 0,86 s (`app_clientes_sync`, de `ultimo_inicio` a `ultimo_fim`). Entre o pg_cron disparar e a volta começar passam cerca de 160 ms.
- **Contas:** 3 no total, 2 ativas, 0 por remover. Há 396 clientes na base.
- **Campainha de pedidos** (base `rc-clientes`, 21 pedidos): a resposta chega em 1,3 s (mediana) e em 3,1 s em 90 % dos casos.
- **Extensões:** a gestão tem pg_cron, pg_net 0.20.4 e vault, em Postgres 17.6. A base `rc-clientes` tem pg_net e vault, mas não tem pg_cron. A `rc-clientes` já tem uma Edge Function (`notificar`) acordada por pg_net, o que serve de precedente. A gestão ainda não tem nenhuma.
- **O que cada volta copia** (`lib/appClientes/sincronizar.ts`):
  - aulas de −7 a +31 dias, com as vagas;
  - aulas virtuais;
  - informação dos serviços e da nutrição;
  - por conta: treinos e avaliações (−60/+90 dias), presenças e inscrições (365 dias), avaliações, planos marcados como "na app", serviços do cliente, avisos, lista de espera e consultas.
  - Cada conta só é copiada se o "hash" (impressão digital dos dados) mudou, ou de 5 em 5 minutos (linha 57 do original).
- **Porque há a lacuna de 5 minutos:** só os planos, os serviços e os avisos tinham gatilhos para "copiar já". Treinos, presenças e avaliações dependiam da cópia de 5 em 5 minutos.
- **Onde vivem as regras dos pedidos:** quase todas já são funções da própria base da gestão (`inscrever_em_aula_app`, `cancelar_inscricao_app`, `entrar_lista_espera_app`, `responder_aviso_app`, `registar_checkin_app`, `marcar_consulta_nutricao`). Em TypeScript ficam só os prazos de desmarcação, a leitura das notas de voucher e nutrição, e a criação de leads.

**2. Alternativas comparadas**

| Opção | Veredicto |
|---|---|
| **a) Tudo em SQL** (gatilhos e pg_net diretamente para as funções `sync_*`) | Rejeitada. Obriga a reescrever cerca de 700 linhas de TypeScript em plpgsql. E o pg_net é assíncrono: não dá para a gestão "ir buscar" os pedidos. Seria preciso a base do cliente empurrar pedidos para uma função da gestão aberta ao público, o que enfraquece a separação. Cerca de 6–10 dias. |
| **b) Edge Function na gestão + gatilhos + pg_cron** | **Recomendada.** Reaproveita o código todo, acrescenta uma só peça e mantém o modelo de segurança. |
| **c) Realtime** | Rejeitada: precisa de um processo sempre ligado a ouvir. |
| **c) Filas pgmq** | Rejeitada: continua a precisar de quem consuma a fila, portanto mais peças para o mesmo resultado. |
| **c) Database Webhooks** | Rejeitada: fazem uma chamada por linha e enviam a linha inteira (dados pessoais). Os meus gatilhos são o mesmo mecanismo, mas escrito em código, com uma chamada por transação e sem dados. |
| **d) Rota no alojamento chamada só pelos gatilhos** | Plano B. A parte SQL é a mesma; basta outro endereço no Vault e acrescentar `POST` à rota. Daria cerca de 300 chamadas por dia ao alojamento. |

Sobre as regras de validação dos pedidos: o melhor é **mantê-las em TypeScript dentro da Edge Function**. O código é o mesmo que o Next.js usa, portanto não há duas cópias das regras.

**3. Como funciona o desenho**

- **Gatilhos na base da gestão.** Cobrem as tabelas `agenda_eventos`, `presencas`, `avaliacoes`, `aulas`, `aulas_inscricoes`, `aulas_lista_espera`, `app_clientes_avisos`, `nutricao_*`, `clientes`, `clientes_servicos`, `servicos`, `perfis`, `aulas_virtuais`, `planos`, `estudios`, `app_clientes_pedidos`, `app_clientes_contas` e `app_clientes_contas_a_remover`. Só disparam nas colunas que vão para a app.
- **Cada gatilho deixa uma marca.** Escreve uma linha na tabela nova `app_clientes_marcas`, só com o id do cliente (ou "geral"). A tabela só recebe linhas novas, por isso os gatilhos não ficam à espera uns dos outros.
- **Depois acorda a função com `pg_net`.** É uma chamada por transação e só sai depois do commit, confirmado na documentação da Supabase: "HTTP requests are not started until the transaction is committed".
- **A função copia as contas marcadas e apaga as marcas tratadas.** Apaga só as marcas com `id <= ate`. As que entraram entretanto ficam para a ronda seguinte.
- **Uma volta de cada vez.** O trinco que já existe impede duas voltas em simultâneo.
- **Nada se perde.** No fim de cada volta a função liberta o trinco e só depois procura marcas novas (até 4 rondas). Uma mudança que entre a meio é apanhada nessa nova ronda, ou pela chamada que ela própria acordou.
- **Os pedidos não mudam.** A campainha de `rc-clientes` só passa a tocar noutro endereço (o valor `gestao_aviso_url` no Vault). Com o segredo da campainha, a função só aceita o modo `pedidos`.
- **Volta de segurança** (`app-clientes-volta`, de 5 em 5 minutos): trata dos SMS de avisos sem resposta, dos pedidos que fecham com o tempo, do estado das contas, e de qualquer chamada que se tenha perdido.

**4. Consumo e tempos (estimativas)**

- **Alojamento:** 0 chamadas por dia em segundo plano para a sincronização.
- **Edge Function:** cerca de 288 voltas de segurança por dia, mais as chamadas dos gatilhos e dos pedidos (cerca de 50–300 por dia). Isto vem das escritas desde 25/08: cerca de 210 linhas por dia nas tabelas relevantes. No total são uns 10–18 mil por mês, cerca de 2–4 % da quota grátis.
- **Limites do plano grátis da Edge Function** (documentação consultada a 27/12/2026): 150 s de duração, 2 s de CPU, 256 MB de memória.
- **Até um plano ou treino novo aparecer na app:** cerca de 1–3 s, com base no mesmo caminho pg_net→função medido na campainha. Não medi o arranque a frio da Edge Function.
- **Do lado do cliente:** a app mostra a mudança quando o cliente abre ou atualiza o ecrã, tal como hoje.

**5. Riscos e como os tratei**

- **Ordem das mensagens:** não importa. Cada cópia leva o estado completo da conta, lido no momento, e há uma volta de cada vez.
- **Falhas:** o pg_net não repete pedidos e a fila dele perde-se se a base cair. Mas a marca fica sempre, e a volta de segurança apanha-a até 5 minutos depois. A cópia que falha não apaga a marca.
- **Duplicados:** o trinco e a saída imediata quando não há trabalho tornam-nos baratos. Os pedidos continuam protegidos pelo registo `app_clientes_pedidos`.
- **Ciclos:** a própria cópia não volta a acordar a função (testado).
- **Gravações da equipa:** um erro a marcar nunca impede a gravação; fica só um aviso no registo da base (testado).
- **Tokens:** não há segredos novos na base do cliente. A função é publicada sem verificação de JWT, mas sem o segredo responde 401 (testado).
- **Carga na base:** uma inserção pequena por linha alterada e um pedido HTTP por transação. Mudar o nome de um serviço ou de um instrutor marca todas as contas, o que é raro.
- **Tempo de execução:** o trinco da volta é de 110 s e o limite de espera do pg_net é de 140 s, ambos dentro dos 150 s da Edge Function.

**6. Plano de mudança, sem parar nada**

1. Juntar o código e aplicar a migração com o interruptor `acordar` desligado. As marcas já se acumulam e, se o código novo estiver no Vercel, a volta do minuto já as trata.
2. Empacotar e publicar a Edge Function (`empacotar.sh`), com os 5 segredos que o Vercel já tem. Acrescentar ao Vault da gestão `app_clientes_ef_url`. Fazer uma chamada de teste.
3. Ligar o interruptor (`update app_clientes_sync set acordar = true`). Durante 2 a 3 dias correm as duas coisas ao mesmo tempo; o trinco impede que se atropelem.
4. Mudar `gestao_aviso_url` no Vault da `rc-clientes` para `…/functions/v1/app-clientes-sync?modo=pedidos` e aplicar a migração dos convites.
5. Por último, aplicar a migração que desliga a volta do minuto.
6. Para voltar atrás: `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-a/prototipo/reverter.sql`.

**7. Validação feita (sem produção)**

- **Gatilhos:** 25 testes em PGlite (Postgres 17 em WASM) passam, incluindo voltar a aplicar a migração duas vezes.
- **Edge Function já empacotada:** 11 testes de ponta a ponta passam, contra bases falsas em memória. Desliguei de propósito as rondas extra e o teste do "nada se perde" falhou, o que mostra que o teste apanha o erro.
- **Gestão:** `deno check`, `tsc`, `eslint` sem erros, e `vitest` com 699/699 testes a passar.
- **O diff aplica-se sem conflitos sobre `origin/rc-atual` (2f8caa4).**
- **Duas alterações pequenas que o diff já inclui:**
  - Três funções simples de datas passaram para o ficheiro novo `lib/data/lisboa.ts`. O `lembretesSms.ts` arrastava React e não podia correr fora do Next.js. Continua a exportá-las, por isso nada mais muda.
  - O `tsconfig.json` passa a ignorar a pasta `supabase/functions`.

**8. Ficheiros criados**

- Diff completo: `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-a/prototipo/alteracoes.diff`
- Migração principal da gestão: `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-a/src/supabase/migrations/20270105100000_app_clientes_sync_imediata.sql`
- Migração que desliga a volta do minuto: `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-a/src/supabase/migrations/20270105110000_app_clientes_desligar_volta_do_minuto.sql`
- Migração dos convites (`rc-clientes`): `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-a/src/app-clientes/supabase/migrations/20270105100000_campainha_convites.sql`
- Edge Function: `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-a/src/supabase/functions/app-clientes-sync/index.ts`
- Configuração da função: `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-a/src/supabase/functions/app-clientes-sync/deno.json`
- Empacotamento: `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-a/src/supabase/functions/app-clientes-sync/empacotar.sh`
- Instruções de publicação: `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-a/src/supabase/functions/app-clientes-sync/LEIA-ME.md`
- Código alterado:
  - `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-a/src/lib/appClientes/sincronizar.ts`
  - `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-a/src/lib/appClientes/correr.ts`
  - `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-a/src/lib/data/lisboa.ts`
  - `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-a/src/app-clientes/README.md`
- Função empacotada (0,8 MB): `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-a/prototipo/edge-bundle/index.js`
- Testes:
  - `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-a/prototipo/testes/testar_gatilhos.mjs`
  - `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-a/prototipo/testes/stub_gestao.sql`
  - `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-a/prototipo/testes/edge_e2e.test.ts`
- Reversão: `/tmp/claude-0/s/593981444455/scratchpad/gratuito/agente-a/prototipo/reverter.sql`

**9. Esforço:** cerca de 2 dias de trabalho, mais cerca de 1 semana de calendário a observar.

**10. O que ficou por verificar**

- **No primeiro deploy real:**
  - se o ambiente da Supabase aceita `node:process` e `node:crypto` (a documentação diz que suporta os módulos internos do Node);
  - o tempo de arranque a frio da Edge Function;
  - o atraso do pg_net com gatilhos (só medi a partir do pg_cron).
- **Em que plano está a organização Supabase:** os limites que usei são os do plano grátis.
- **Não testei** o envio real de SMS, as bases reais nem o `next build`.
- **Fora do meu âmbito, mas ainda chama o alojamento:**
  - o job `sms-avulsos` chama o alojamento quando há SMS na fila, e os SMS dos avisos passam por ele;
  - na app do cliente, `esperarPedido` (`app-clientes/app/(app)/pedidosActions.ts`) faz o servidor de alojamento ficar até 9 s à espera de cada resposta a um pedido. Pode passar a ser o telemóvel do cliente a perguntar diretamente à base.