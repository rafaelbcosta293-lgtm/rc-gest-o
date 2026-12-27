// Testa 02_kpi_snapshot_em_sql.sql e 03_estado_clientes_em_sql.sql num Postgres local
// (PGlite, em memória) com um esquema mínimo e dados inventados. Não liga a nenhuma BD real.
import { PGlite } from '../ferramentas/node_modules/@electric-sql/pglite/dist/index.js'
import { readFileSync } from 'node:fs'
const db = new PGlite()
const semCron = (f) => readFileSync(f, 'utf8').replace(/select cron\.schedule\([\s\S]*?\$\$\);/g, '')
await db.exec(`
create role anon; create role authenticated;
create type estado_cliente as enum ('Ativo','Suspenso','Inativo','Pendente');
create table estudios (id smallint primary key, ativo boolean);
create table clientes (id text primary key, estudio_id smallint, estado estado_cliente, estado_automatico boolean,
  cliente_pt boolean, teste boolean default false);
create table clientes_servicos (cliente_id text, servico_id smallint, estado estado_cliente, estado_automatico boolean,
  saiu_em date, primary key (cliente_id, servico_id));
create table v_resumo_pagamentos_cliente (cliente_id text, validade_maxima date);
create table v_validade_por_servico (cliente_id text, servico_id smallint, validade_maxima date);
create table kpi_snapshots_daily (id serial primary key, estudio_id smallint, data date, metricas jsonb, criado_em timestamptz default now(), unique (estudio_id, data));
create function quadro_do_dia(p_estudio smallint, p_dia date default current_date)
 returns table(leads_novas bigint, contactos bigint, contactos_sucesso bigint, sessoes_agendadas bigint, sessoes_para_hoje bigint, vendas bigint, valor_vendas numeric)
 language sql as $$ select p_estudio::bigint, 2::bigint, 1::bigint, 3::bigint, 4::bigint, 5::bigint, 99.5 $$;
insert into estudios values (1,true),(2,true),(3,false);
-- hoje = 2027-01-10
insert into clientes values
 ('a',1,'Ativo',true,true),      -- validade ontem → Pendente
 ('b',1,'Ativo',true,true),      -- validade há 60 dias → Inativo
 ('c',1,'Pendente',true,true),   -- validade há 70 dias → Inativo
 ('d',1,'Ativo',true,true),      -- válido até hoje → nada
 ('e',1,'Ativo',false,true),     -- manual → nada
 ('f',1,'Suspenso',true,true),   -- suspenso → nada
 ('g',2,'Ativo',true,true),      -- sem pagamentos → Pendente
 ('h',2,'Pendente',true,true),   -- sem pagamentos, já Pendente → nada
 ('i',3,'Ativo',true,true),      -- estúdio inativo → nada
 ('j',1,'Ativo',true,false),     -- não-PT; serviços: pilates Ativo expira → Pendente; nutrição Ativo → fica → geral Ativo
 ('k',1,'Ativo',true,false),     -- não-PT; só pilates, há 61 dias → Inativo → geral Inativo
 ('l',2,'Ativo',true,false);     -- não-PT sem serviços → Pendente
insert into v_resumo_pagamentos_cliente values ('a','2027-01-09'),('b','2026-11-11'),('c','2026-11-01'),('d','2027-01-10'),('e','2026-01-01'),('f','2026-01-01'),('i','2026-01-01');
insert into clientes_servicos values ('j',3,'Ativo',true,null),('j',4,'Ativo',true,null),('k',3,'Ativo',true,null);
insert into v_validade_por_servico values ('j',3,'2027-01-05'),('k',3,'2026-11-10');
`)
await db.exec(semCron('../sql/rc-gestao/03_estado_clientes_em_sql.sql'))
await db.exec(semCron('../sql/rc-gestao/02_kpi_snapshot_em_sql.sql'))
const r = await db.query(`select public.aplicar_estado_automatico_clientes('2027-01-10') r`)
console.log('resultado:', JSON.stringify(r.rows[0].r))
const est = Object.fromEntries((await db.query(`select id, estado from clientes order by id`)).rows.map(x => [x.id, x.estado]))
const srv = (await db.query(`select cliente_id||':'||servico_id k, estado, saiu_em from clientes_servicos order by 1`)).rows
const esperado = { a:'Pendente', b:'Inativo', c:'Inativo', d:'Ativo', e:'Ativo', f:'Suspenso', g:'Pendente', h:'Pendente', i:'Ativo', j:'Ativo', k:'Inativo', l:'Pendente' }
let falhas = 0
for (const [k, v] of Object.entries(esperado)) if (est[k] !== v) { falhas++; console.log('FALHA', k, est[k], '≠', v) }
console.log('serviços:', JSON.stringify(srv))
if (srv.find(s => s.k === 'j:3').estado !== 'Pendente' || srv.find(s => s.k === 'j:4').estado !== 'Ativo' || srv.find(s => s.k === 'k:3').estado !== 'Inativo') { falhas++; console.log('FALHA serviços') }
const r2 = await db.query(`select public.aplicar_estado_automatico_clientes('2027-01-10') r`)
console.log('2.ª corrida (deve ser tudo 0):', JSON.stringify(r2.rows[0].r))
const n = await db.query(`select public.gravar_kpi_snapshot('2027-01-10') n`)
await db.query(`select public.gravar_kpi_snapshot('2027-01-10')`)
const k = (await db.query(`select estudio_id, data::text, metricas from kpi_snapshots_daily order by 1`)).rows
console.log('kpi estúdios gravados:', n.rows[0].n, JSON.stringify(k))
if (k.length !== 2 || k[0].metricas.clientes_ativos === undefined || 'valor_vendas' in k[0].metricas) { falhas++; console.log('FALHA kpi') }
console.log(falhas ? `${falhas} FALHA(S)` : 'TODOS OS TESTES PASSARAM')
