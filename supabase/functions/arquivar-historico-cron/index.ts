// Arquiva o histórico do pg_cron (cron.job_run_details) em ficheiros no Storage
// ANTES de o apagar. Cada chamada trata o mês civil mais antigo com linhas
// mais velhas do que MANTER_DIAS. Só apaga depois de confirmar que os ficheiros
// gravados no Storage são iguais (SHA-256) ao que foi exportado.
// Chamada: POST com o cabeçalho x-arquivo-segredo (valor no Vault:
// arquivo_historico_segredo). ?ensaio=1 grava os ficheiros mas não apaga nada.
import postgres from "npm:postgres@3.4.5";
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const BUCKET = "arquivo-historico";
const MANTER_DIAS = 7;

function resposta(corpo: unknown, estado = 200) {
  return new Response(JSON.stringify(corpo), {
    status: estado,
    headers: { "Content-Type": "application/json" },
  });
}

function iguais(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function campo(v: string | null) {
  if (v === null) return "";
  return /[",\r\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v;
}

async function gzip(texto: string) {
  const fluxo = new Blob([texto]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(fluxo).arrayBuffer());
}

async function sha256(bytes: Uint8Array) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as BufferSource));
  return Array.from(h, (b) => b.toString(16).padStart(2, "0")).join("");
}

function chaveServico() {
  const antiga = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (antiga) return antiga;
  const novas = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (novas) {
    const obj = JSON.parse(novas) as Record<string, string>;
    return obj.default ?? Object.values(obj)[0];
  }
  throw new Error("sem chave de serviço no ambiente");
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return resposta({ erro: "método não permitido" }, 405);
  const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { max: 1, prepare: false });
  try {
    const [s] = await sql`select decrypted_secret from vault.decrypted_secrets
                          where name = 'arquivo_historico_segredo'`;
    if (!s || !iguais(req.headers.get("x-arquivo-segredo") ?? "", s.decrypted_secret)) {
      return resposta({ erro: "não autorizado" }, 401);
    }
    const ensaio = new URL(req.url).searchParams.get("ensaio") === "1";

    const [intervalo] = await sql`
      with c as (select now() - make_interval(days => ${MANTER_DIAS}) as corte),
           m as (select min(start_time) as de from cron.job_run_details, c
                 where start_time < c.corte)
      select m.de::text as de,
             least(c.corte, date_trunc('month', m.de, 'UTC') + interval '1 month')::text as ate,
             to_char(m.de at time zone 'UTC', 'YYYY-MM') as mes,
             to_char(m.de at time zone 'UTC', 'YYYY-MM-DD') as dia_de,
             to_char(least(c.corte, date_trunc('month', m.de, 'UTC') + interval '1 month')
                     at time zone 'UTC', 'YYYY-MM-DD"T"HH24MI') as dia_ate
      from m, c`;
    if (!intervalo?.de) return resposta({ nada: true });
    const { de, ate } = intervalo;

    // Os ~5 comandos distintos vão para um ficheiro à parte; cada execução
    // refere-os por número (sem perder nada e com ficheiros muito mais pequenos).
    const comandos = await sql`
      select md5(command) as chave, command, min(jobid)::text as jobid,
             count(*)::int as execucoes
      from cron.job_run_details
      where start_time >= ${de}::timestamptz and start_time < ${ate}::timestamptz
      group by command order by min(runid)`;
    const numero = new Map<string, number>();
    let csvComandos = "comando_id,jobid,execucoes,command\n";
    comandos.forEach((c, i) => {
      numero.set(c.chave, i + 1);
      csvComandos += `${i + 1},${c.jobid},${c.execucoes},${campo(c.command)}\n`;
    });
    const nomes = await sql`select jobid::text, jobname, schedule from cron.job order by jobid`;
    csvComandos += "\n# jobs atuais (jobid,jobname,schedule)\n";
    for (const j of nomes) csvComandos += `# ${j.jobid},${campo(j.jobname)},${campo(j.schedule)}\n`;

    const linhas = await sql`
      select runid::text, jobid::text, job_pid::text, database, username, md5(command) as chave,
             status, return_message, start_time::text, end_time::text
      from cron.job_run_details
      where start_time >= ${de}::timestamptz and start_time < ${ate}::timestamptz
      order by runid`;
    const partes: string[] = [
      "runid,jobid,job_pid,database,username,comando_id,status,return_message,start_time,end_time\n",
    ];
    let maxRunid = 0n;
    for (const l of linhas) {
      const r = BigInt(l.runid);
      if (r > maxRunid) maxRunid = r;
      partes.push(
        `${l.runid},${l.jobid ?? ""},${l.job_pid ?? ""},${campo(l.database)},${campo(l.username)},` +
          `${numero.get(l.chave)},${campo(l.status)},${campo(l.return_message)},` +
          `${l.start_time ?? ""},${l.end_time ?? ""}\n`,
      );
    }
    const execucoes = await gzip(partes.join(""));
    const ficheiroComandos = new TextEncoder().encode(csvComandos);

    const storage = createClient(Deno.env.get("SUPABASE_URL")!, chaveServico(), {
      auth: { persistSession: false },
    }).storage.from(BUCKET);
    const base = `cron/${intervalo.mes}/${intervalo.dia_de}_a_${intervalo.dia_ate}${ensaio ? "_ensaio" : ""}`;
    const ficheiros = [
      { caminho: `${base}_execucoes.csv.gz`, bytes: execucoes, tipo: "application/gzip" },
      { caminho: `${base}_comandos.csv`, bytes: ficheiroComandos, tipo: "text/csv" },
    ];
    for (const f of ficheiros) {
      const { error } = await storage.upload(f.caminho, f.bytes, { contentType: f.tipo, upsert: true });
      if (error) return resposta({ erro: `falhou a gravação de ${f.caminho}: ${error.message}` }, 500);
      const { data, error: e2 } = await storage.download(f.caminho);
      if (e2 || !data) return resposta({ erro: `não consegui reler ${f.caminho}` }, 500);
      const relido = new Uint8Array(await data.arrayBuffer());
      if ((await sha256(relido)) !== (await sha256(f.bytes))) {
        return resposta({ erro: `o ficheiro ${f.caminho} gravado não é igual ao exportado` }, 500);
      }
    }

    let apagadas = 0;
    if (!ensaio) {
      apagadas = await sql.begin(async (t) => {
        const r = await t`delete from cron.job_run_details
                          where start_time >= ${de}::timestamptz and start_time < ${ate}::timestamptz
                            and runid <= ${maxRunid.toString()}::bigint`;
        if (r.count !== linhas.length) {
          throw new Error(`ia apagar ${r.count} linhas mas exportei ${linhas.length}; nada apagado`);
        }
        return r.count;
      });
    }
    return resposta({
      ensaio, de, ate, linhas: linhas.length, comandos: comandos.length, apagadas,
      ficheiros: ficheiros.map((f) => ({ caminho: f.caminho, bytes: f.bytes.length })),
    });
  } catch (e) {
    return resposta({ erro: String(e instanceof Error ? e.message : e) }, 500);
  } finally {
    await sql.end({ timeout: 5 });
  }
});
