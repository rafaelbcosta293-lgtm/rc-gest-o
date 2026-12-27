// Testes dos gatilhos da migração 20270105100000 em PGlite (Postgres 17 em WASM).
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const [stub, migracao] = process.argv.slice(2)
const db = new PGlite()
await db.exec(readFileSync(stub, 'utf8'))
await db.exec(readFileSync(migracao, 'utf8'))

const q = async (s, p) => (await db.query(s, p)).rows
const um = async (s, p) => (await q(s, p))[0]
const marcas = async () => (await q(`select cliente_id from app_clientes_marcas order by id`)).map((r) => r.cliente_id)
const pedidosHttp = async () => (await um(`select count(*)::int n from net.pedidos`)).n
const limpar = async () => { await db.exec(`delete from app_clientes_marcas; delete from net.pedidos;`) }
let ok = 0
const teste = async (nome, f) => { await limpar(); await f(); ok++; console.log('ok -', nome) }

const A = '00000000-0000-0000-0000-00000000000a' // cliente com conta
const B = '00000000-0000-0000-0000-00000000000b' // cliente sem conta
const C = '00000000-0000-0000-0000-00000000000c' // cliente com conta
await db.exec(`
  insert into estudios values (1, 'lumiar', 'Lumiar');
  insert into clientes values ('${A}', 1, 'Ana Silva', null), ('${B}', 1, 'Bruno', null), ('${C}', 1, 'Carla', null);
  insert into perfis values ('00000000-0000-0000-0000-0000000000f1', 'Rui PT');
  insert into servicos (id, chave, nome) values (1, 'pt', 'Treino PT'), (2, 'pilates', 'Pilates');
`)

// A migração aplica-se com o sistema antigo: nada acorda enquanto acordar=false.
await teste('com o interruptor desligado marca mas não chama ninguém', async () => {
  await db.exec(`insert into app_clientes_contas (cliente_id, conta_id) values ('${A}', gen_random_uuid())`)
  assert.equal(await pedidosHttp(), 0)
  assert.deepEqual(await marcas(), [A])
})

await db.exec(`update app_clientes_sync set acordar = true`)
await teste('ligado mas sem endereço no Vault: não chama', async () => {
  await db.exec(`insert into presencas (cliente_id, data, estado) values ('${A}', current_date, 'Presente')`)
  assert.equal(await pedidosHttp(), 0)
  assert.deepEqual(await marcas(), [A])
})
await db.exec(`insert into vault.decrypted_secrets values ('app_clientes_ef_url', 'https://x.supabase.co/functions/v1/app-clientes-sync'), ('app_clientes_cron_secret', 's3gr3d0')`)
await db.exec(`insert into app_clientes_contas (cliente_id, conta_id) values ('${C}', gen_random_uuid())`)

await teste('treino de cliente com conta: 1 marca e 1 chamada com o segredo', async () => {
  await db.exec(`insert into agenda_eventos (estudio_id, cliente_id, tipo, data, hora_inicio, duracao_min, estado, servico_id) values (1, '${A}', 'Treino', current_date + 1, '10:00', 60, 'Agendado', 1)`)
  assert.deepEqual(await marcas(), [A])
  const p = await um(`select url, headers from net.pedidos`)
  assert.equal(p.url, 'https://x.supabase.co/functions/v1/app-clientes-sync?modo=mudou')
  assert.equal(p.headers.Authorization, 'Bearer s3gr3d0')
})

await teste('cliente sem conta: nada', async () => {
  await db.exec(`insert into agenda_eventos (estudio_id, cliente_id, tipo, data, hora_inicio, duracao_min, estado, servico_id) values (1, '${B}', 'Treino', current_date, '10:00', 60, 'Agendado', 1)`)
  assert.deepEqual(await marcas(), [])
  assert.equal(await pedidosHttp(), 0)
})

await teste('reunião (não vai para a app): nada; passar a Treino: marca', async () => {
  await db.exec(`insert into agenda_eventos (id, estudio_id, cliente_id, tipo, data, hora_inicio, duracao_min, estado, servico_id) values ('10000000-0000-0000-0000-000000000001', 1, '${A}', 'Reunião', current_date, '10:00', 60, 'Agendado', 1)`)
  assert.deepEqual(await marcas(), [])
  await db.exec(`update agenda_eventos set tipo = 'Treino' where id = '10000000-0000-0000-0000-000000000001'`)
  assert.deepEqual(await marcas(), [A])
})

await teste('lembrete enviado (coluna que não vai para a app): não acorda', async () => {
  await db.exec(`update agenda_eventos set lembrete_enviado = true where cliente_id = '${A}'`)
  assert.deepEqual(await marcas(), [])
  assert.equal(await pedidosHttp(), 0)
})

await teste('treino passa de A para C: marca os dois', async () => {
  await db.exec(`update agenda_eventos set cliente_id = '${C}' where id = '10000000-0000-0000-0000-000000000001'`)
  assert.deepEqual((await marcas()).sort(), [A, C].sort())
  assert.equal(await pedidosHttp(), 1)
})

await teste('muitas alterações numa transação: uma só chamada', async () => {
  await db.exec(`begin;
    insert into presencas (cliente_id, data, estado) select '${A}', current_date - g, 'Presente' from generate_series(1, 50) g;
    insert into avaliacoes (cliente_id, data, peso_kg) values ('${C}', current_date, 70);
    commit;`)
  assert.equal((await marcas()).length, 51)
  assert.equal(await pedidosHttp(), 1)
})

await teste('transações separadas: uma chamada cada', async () => {
  await db.exec(`insert into avaliacoes (cliente_id, data) values ('${A}', current_date)`)
  await db.exec(`insert into avaliacoes (cliente_id, data) values ('${A}', current_date)`)
  assert.equal(await pedidosHttp(), 2)
})

await teste('transação desfeita: nem marca nem chamada', async () => {
  await db.exec(`begin; insert into avaliacoes (cliente_id, data) values ('${A}', current_date); rollback;`)
  assert.deepEqual(await marcas(), [])
  assert.equal(await pedidosHttp(), 0)
})

let aula
await teste('aula nova: marca geral (vagas), uma por transação', async () => {
  aula = (await um(`insert into aulas (estudio_id, servico_id, data, hora_inicio, duracao_min, lotacao, estado) values (1, 2, current_date + 2, '18:00', 50, 8, 'Aberta') returning id`)).id
  await db.exec(`begin;
    insert into aulas (estudio_id, servico_id, data, hora_inicio, duracao_min, lotacao, estado) select 1, 2, current_date + g, '19:00', 50, 8, 'Aberta' from generate_series(3, 12) g;
    commit;`)
  assert.deepEqual(await marcas(), [null, null])
  assert.equal(await pedidosHttp(), 2)
})

await teste('nota interna da aula: não acorda', async () => {
  await db.exec(`update aulas set nota = 'x' where id = '${aula}'`)
  assert.equal(await pedidosHttp(), 0)
})

await teste('inscrição: conta do cliente + geral', async () => {
  await db.exec(`insert into aulas_inscricoes (aula_id, cliente_id, estado) values ('${aula}', '${A}', 'Inscrito')`)
  assert.deepEqual(await marcas(), [A, null])
})

await teste('lista de espera: todos os que esperam por essa aula', async () => {
  await db.exec(`insert into aulas_lista_espera (aula_id, cliente_id) values ('${aula}', '${C}')`)
  await limpar()
  await db.exec(`update aulas_lista_espera set estado = 'saiu' where cliente_id = '${C}'`)
  assert.deepEqual(await marcas(), [C])
  await limpar()
  await db.exec(`insert into aulas_lista_espera (aula_id, cliente_id) values ('${aula}', '${A}'), ('${aula}', '${C}')`)
  assert.deepEqual([...new Set(await marcas())].sort(), [A, C].sort())
})

await teste('nome de serviço muda: todas as contas + geral', async () => {
  await db.exec(`update servicos set nome = 'Pilates Clínico' where id = 2`)
  assert.deepEqual((await marcas()).map(String).sort(), [A, C, 'null'].sort())
})

await teste('nome do cliente (e não o resto da ficha)', async () => {
  await db.exec(`update clientes set nome_preferido = 'Aninhas' where id = '${A}'`)
  assert.deepEqual(await marcas(), [A])
})

await teste('plano de treino marcado na app (gatilho antigo redefinido)', async () => {
  const s = (await um(`insert into sessoes (cliente_id, na_app) values ('${C}', true) returning id`)).id
  assert.deepEqual(await marcas(), [C])
  await limpar()
  await db.exec(`insert into sessao_exercicios (sessao_id, exercicio_nome) values ('${s}', 'Agachamento')`)
  assert.deepEqual(await marcas(), [C])
  await limpar()
  await db.exec(`update sessoes set foco = 'Pernas' where cliente_id = '${B}'`)
  assert.deepEqual(await marcas(), [])
})

await teste('equipa decide um pedido: marca o cliente', async () => {
  await db.exec(`insert into app_clientes_pedidos values ('20000000-0000-0000-0000-000000000001', '${A}', 'em_analise')`)
  assert.deepEqual(await marcas(), [])
  await db.exec(`update app_clientes_pedidos set estado = 'aceite' where id = '20000000-0000-0000-0000-000000000001'`)
  assert.deepEqual(await marcas(), [A])
  await limpar()
  await db.exec(`update app_clientes_pedidos set respondido_app = true`)
  assert.deepEqual(await marcas(), [])
})

await teste('a cópia atualizar app_clientes_contas (hash, sincronizado_em) não acorda (sem ciclos)', async () => {
  await db.exec(`update app_clientes_contas set hash_dados = 'abc', sincronizado_em = now()`)
  assert.equal(await pedidosHttp(), 0)
})

await teste('limpar marcas: só até p_ate e só as tratadas', async () => {
  await db.exec(`insert into avaliacoes (cliente_id, data) values ('${A}', current_date)`)
  await db.exec(`insert into avaliacoes (cliente_id, data) values ('${C}', current_date)`)
  await db.exec(`insert into aulas (estudio_id, servico_id, data, hora_inicio, duracao_min, lotacao, estado) values (1, 2, current_date, '07:00', 50, 8, 'Aberta')`)
  const ate = (await um(`select max(id) m from app_clientes_marcas`)).m
  await db.exec(`insert into avaliacoes (cliente_id, data) values ('${A}', current_date)`) // entra depois da leitura
  const n = (await um(`select public.app_clientes_limpar_marcas($1, array['${A}']::uuid[], true) n`, [ate])).n
  assert.equal(n, 2)
  assert.deepEqual(await marcas(), [C, A]) // C não foi tratada; A nova (depois de ate) fica
})

await teste('marca de cliente que perdeu a conta é limpa', async () => {
  await db.exec(`insert into avaliacoes (cliente_id, data) values ('${C}', current_date)`)
  await db.exec(`update app_clientes_contas set ativa = false where cliente_id = '${C}'`)
  const ate = (await um(`select max(id) m from app_clientes_marcas`)).m
  await db.query(`select public.app_clientes_limpar_marcas($1, '{}'::uuid[], false)`, [ate])
  assert.deepEqual(await marcas(), [])
  await db.exec(`update app_clientes_contas set ativa = true where cliente_id = '${C}'`)
})

await teste('conta apagada: acorda mesmo sem contas ativas', async () => {
  await db.exec(`update app_clientes_contas set ativa = false`)
  await limpar()
  await db.exec(`insert into app_clientes_contas_a_remover values (gen_random_uuid())`)
  assert.equal(await pedidosHttp(), 1)
  assert.deepEqual(await marcas(), [null])
  await db.exec(`update app_clientes_contas set ativa = true`)
})

await teste('um erro a marcar nunca impede a gravação da equipa', async () => {
  await db.exec(`revoke all on app_clientes_marcas from public; alter table app_clientes_marcas add constraint so_para_testar check (cliente_id is null)`)
  await db.exec(`insert into avaliacoes (cliente_id, data) values ('${A}', current_date)`) // não pode rebentar
  assert.equal((await um(`select count(*)::int n from avaliacoes where cliente_id = '${A}'`)).n > 0, true)
  await db.exec(`alter table app_clientes_marcas drop constraint so_para_testar`)
})

await teste('volta de segurança agendada de 5 em 5 minutos, com a guarda', async () => {
  const j = await um(`select schedule, command from cron.job where jobname = 'app-clientes-volta'`)
  assert.equal(j.schedule, '*/5 * * * *')
  assert.match(j.command, /\?modo=volta/)
  // Corre o comando do cron como o pg_cron o correria.
  await db.exec(j.command)
  assert.equal(await pedidosHttp(), 1)
  await db.exec(`delete from net.pedidos; update app_clientes_sync set acordar = false`)
  await db.exec(j.command)
  assert.equal(await pedidosHttp(), 0)
  await db.exec(`update app_clientes_sync set acordar = true`)
})

await teste('aplicar a migração duas vezes não estraga nada', async () => {
  await db.exec(readFileSync(migracao, 'utf8'))
  assert.equal((await um(`select count(*)::int n from cron.job where jobname = 'app-clientes-volta'`)).n, 1)
  await db.exec(`insert into avaliacoes (cliente_id, data) values ('${A}', current_date)`)
  assert.deepEqual(await marcas(), [A])
  assert.equal(await pedidosHttp(), 1)
})

console.log(`\n${ok} testes passaram`)
