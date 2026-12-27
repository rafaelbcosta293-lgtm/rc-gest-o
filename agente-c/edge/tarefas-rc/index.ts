// @ts-nocheck — GERADO por construir.sh a partir do código da app; não editar à mão.
// Cabeça do ficheiro gerado: no Supabase Edge Runtime as variáveis vêm de
// Deno.env. O código da app lê process.env — mapeia-se aqui, uma vez.
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY já existem em todas as Edge
// Functions do projeto (são injetadas pelo Supabase); os nomes da app
// (NEXT_PUBLIC_SUPABASE_URL) apontam para elas.
import process from 'node:process'
const env = process.env as Record<string, string | undefined>
env.NEXT_PUBLIC_SUPABASE_URL ??= Deno.env.get('SUPABASE_URL')
env.SUPABASE_SERVICE_ROLE_KEY ??= Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
// ../../codigo/lib/supabase/admin.ts
import { createClient } from "npm:@supabase/supabase-js@2.116.0";
function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY n\xE3o est\xE1 configurada nas vari\xE1veis de ambiente do projeto."
    );
  }
  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}

// ../../codigo/lib/appClientes/ligacao.ts
import { createClient as createClient2 } from "npm:@supabase/supabase-js@2.116.0";
function appClientesConfigurada() {
  return !!(process.env.APP_CLIENTES_SUPABASE_URL && process.env.APP_CLIENTES_SUPABASE_KEY && process.env.APP_CLIENTES_SYNC_TOKEN);
}
function ligarAppClientes() {
  const url = process.env.APP_CLIENTES_SUPABASE_URL;
  const chave = process.env.APP_CLIENTES_SUPABASE_KEY;
  const token = process.env.APP_CLIENTES_SYNC_TOKEN;
  if (!url || !chave || !token) {
    throw new Error("A app do cliente ainda n\xE3o est\xE1 configurada (APP_CLIENTES_SUPABASE_URL / _KEY / _SYNC_TOKEN).");
  }
  const app = createClient2(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
  return { app, token };
}

// ../../codigo/lib/data/clientes.ts
function primeiroNome(nomeCompleto) {
  return nomeCompleto.trim().split(/\s+/)[0] ?? nomeCompleto.trim();
}
function primeiroNomeExibicao(nomeCompleto, nomePreferido) {
  return nomePreferido?.trim() || primeiroNome(nomeCompleto);
}

// ../../codigo/lib/data/hoje.ts
function hojeEmLisboa(agora = /* @__PURE__ */ new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(agora);
}

// ../../codigo/lib/data/aulasVirtuais.ts
var CHAVE_SERVICO_VIRTUAIS = "virtuais";
function agruparPorCategoria(aulas) {
  const ordenadas = [...aulas].sort(
    (a, b) => a.ordem - b.ordem || (a.criado_em ?? "").localeCompare(b.criado_em ?? "") || a.id.localeCompare(b.id)
  );
  const grupos = [];
  for (const a of ordenadas) {
    const g = grupos.find((x) => x.categoria === a.categoria);
    if (g) g.aulas.push(a);
    else grupos.push({ categoria: a.categoria, aulas: [a] });
  }
  return grupos;
}
function montarAulasVirtuaisApp(aulas) {
  return agruparPorCategoria(aulas.filter((a) => a.publicada)).flatMap((g) => g.aulas).map((a, i) => ({
    id: a.id,
    titulo: a.titulo,
    descricao: a.descricao,
    categoria: a.categoria,
    nivel: a.nivel,
    duracao_min: a.duracao_min,
    youtube_id: a.youtube_id,
    // Ordem final (1, 2, 3…), já com as categorias juntas.
    ordem: i + 1
  }));
}

// ../../codigo/lib/appClientes/tempo.ts
function desvioLisboaMin(d) {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Lisbon",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).formatToParts(d);
  const v = (t) => Number(partes.find((p) => p.type === t)?.value);
  const local = Date.UTC(v("year"), v("month") - 1, v("day"), v("hour"), v("minute"));
  return Math.round((local - Math.floor(d.getTime() / 6e4) * 6e4) / 6e4);
}
function instanteLisboa(data, hora2) {
  const [a, m, d] = data.split("-").map(Number);
  const [h, mi] = hora2.split(":").map(Number);
  const comoUtc = Date.UTC(a, m - 1, d, h, mi);
  let t = comoUtc - desvioLisboaMin(new Date(comoUtc)) * 6e4;
  const corrigido = desvioLisboaMin(new Date(t));
  t = comoUtc - corrigido * 6e4;
  return new Date(t);
}
function somarDiasIso(dia, n) {
  const d = /* @__PURE__ */ new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// ../../codigo/lib/appClientes/copia.ts
import { createHash } from "node:crypto";
var HORAS_CANCELAR_AULA = 2;
var hhmm = (h) => h.slice(0, 5);
function montarAulas(aulas, ocupadas, servicos, nomes, slugs) {
  const r = [];
  for (const a of aulas) {
    const slug = slugs.get(a.estudio_id);
    if (!slug) continue;
    const servico = servicos.get(a.servico_id);
    const inicio = instanteLisboa(a.data, a.hora_inicio);
    const abre = servico?.reserva_abre_horas;
    r.push({
      id: a.id,
      estudio_slug: slug,
      servico: servico?.nome ?? "Aula",
      data: a.data,
      hora_inicio: hhmm(a.hora_inicio),
      duracao_min: a.duracao_min,
      instrutor: a.instrutor_id ? primeiroNome(nomes.get(a.instrutor_id) ?? "") || null : null,
      lotacao: a.lotacao,
      ocupadas: Math.min(a.lotacao, ocupadas.get(a.id) ?? 0),
      estado: a.estado,
      reserva_abre_em: abre ? new Date(inicio.getTime() - abre * 36e5).toISOString() : null,
      cancelar_ate: new Date(inicio.getTime() - HORAS_CANCELAR_AULA * 36e5).toISOString()
    });
  }
  return r.sort((x, y) => (x.data + x.hora_inicio).localeCompare(y.data + y.hora_inicio) || x.id.localeCompare(y.id));
}
var MAX_PLANOS_NA_APP = 8;
var limpo = (v) => v?.trim() || null;
function montarPlanos(planos, nomes) {
  return planos.map((p) => ({
    id: p.id,
    data: p.data,
    titulo: [limpo(p.tipo_treino), limpo(p.foco)].filter(Boolean).join(" \xB7 ") || "Plano de treino",
    autor: p.pt_id ? primeiroNome(nomes.get(p.pt_id) ?? "") || null : null,
    exercicios: [...p.sessao_exercicios ?? []].filter((e) => e.exercicio_nome?.trim()).sort((a, b) => a.ordem - b.ordem).map((e) => ({
      bloco: e.bloco,
      nome: e.exercicio_nome.trim(),
      series: limpo(e.series),
      reps: limpo(e.reps),
      carga: limpo(e.carga),
      descanso: limpo(e.descanso),
      nota: limpo(e.nota)
    }))
  })).filter((p) => p.exercicios.length > 0).sort((a, b) => b.data.localeCompare(a.data) || a.id.localeCompare(b.id)).slice(0, MAX_PLANOS_NA_APP);
}
var porDataHora = (a, b) => (a.data + (a.hora_inicio ?? "")).localeCompare(b.data + (b.hora_inicio ?? "")) || a.id.localeCompare(b.id);
function montarDadosConta(input) {
  const nomeServico = (id) => id != null ? input.servicos.get(id)?.nome ?? null : null;
  const treinos = input.eventos.filter((e) => e.tipo === "Treino" || e.tipo === "Avalia\xE7\xE3o").map((e) => ({
    id: e.id,
    data: e.data,
    hora_inicio: hhmm(e.hora_inicio),
    duracao_min: e.duracao_min,
    servico: e.tipo === "Avalia\xE7\xE3o" ? "Avalia\xE7\xE3o f\xEDsica" : nomeServico(e.servico_id) ?? "Treino",
    instrutor: e.pt_id ? primeiroNome(input.nomes.get(e.pt_id) ?? "") || null : null,
    estado: e.estado
  })).sort(porDataHora);
  const presencas = [
    ...input.presencas.map((p) => ({ id: p.id, data: p.data, estado: p.estado, tipo: "Treino" })),
    ...input.inscricoes.filter((i) => i.estado === "Presente" || i.estado === "Faltou").map((i) => ({ id: i.id, data: i.data, estado: i.estado, tipo: nomeServico(i.servico_id) ?? "Aula" }))
  ].sort(porDataHora);
  return {
    conta_id: input.contaId,
    nome: input.nome,
    servicos: [...new Set((input.servicosDoCliente ?? []).map((id) => input.servicos.get(id)?.nome).filter((n) => !!n))].sort(),
    planos: montarPlanos(input.planos ?? [], input.nomes),
    inscricoes: input.inscricoes.filter((i) => input.aulasNaApp.has(i.aula_id)).map((i) => ({ aula_id: i.aula_id, estado: i.estado })).sort((a, b) => a.aula_id.localeCompare(b.aula_id)),
    treinos,
    presencas,
    avaliacoes: input.avaliacoes.map((a) => {
      const { cliente_id, ...resto } = a;
      void cliente_id;
      return resto;
    }).sort(porDataHora),
    avisos: input.avisos ?? [],
    espera: (input.espera ?? []).filter((e) => input.aulasNaApp.has(e.aula_id)),
    consultas: input.consultas ?? []
  };
}
var DESCRICAO_SERVICO = {
  pt: "Treino individual com um PT, com um plano feito para si.",
  acompanhado: "Treino em grupo pequeno, com um PT a acompanhar.",
  pilates: "Aulas em grupo para for\xE7a, postura e mobilidade.",
  nutricao: "Consultas de nutri\xE7\xE3o e plano alimentar.",
  virtuais: "Aulas em v\xEDdeo para treinar em casa."
};
function montarServicosInfo(servicos) {
  return servicos.filter((s) => s.ativo).map((s) => ({ nome: s.nome, descricao: DESCRICAO_SERVICO[s.chave] ?? null }));
}
function impressao(d) {
  return createHash("sha256").update(JSON.stringify(d)).digest("hex");
}

// ../../codigo/lib/data/horarios.ts
var HORA_INICIO = 7;
var HORA_FIM = 22;
var hhmm2 = (totalMin) => `${String(Math.floor(totalMin / 60)).padStart(2, "0")}:${String(totalMin % 60).padStart(2, "0")}`;
var BLOCOS_HORARIO = Array.from(
  { length: (HORA_FIM - HORA_INICIO) * 2 },
  (_, i) => {
    const hora2 = HORA_INICIO + Math.floor(i / 2);
    const minuto = i % 2 === 0 ? 0 : 30;
    const inicio = hora2 * 60 + minuto;
    return { hora: hora2, minuto, label: hhmm2(inicio), intervalo: `${hhmm2(inicio)}\u2013${hhmm2(inicio + 30)}` };
  }
);
var CHAVES_DE_BLOCO = new Set(BLOCOS_HORARIO.map((b) => `${b.hora}_${b.minuto}`));
function somarDias(dataISO, dias) {
  const d = /* @__PURE__ */ new Date(`${dataISO}T00:00:00`);
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
}

// fonte/react-cache.ts
var cache = (fn) => fn;

// ../../codigo/lib/data/contasPartilhadas.ts
var VALIDADE_MS = 5 * 60 * 1e3;

// ../../codigo/lib/data/memoria.ts
var LIMITE_DE_ENTRADAS = 500;
function criarMemoria(validadeMs) {
  const mapa = /* @__PURE__ */ new Map();
  function arrumar(agora) {
    if (mapa.size <= LIMITE_DE_ENTRADAS) return;
    for (const [chave, entrada] of mapa) if (entrada.ate <= agora) mapa.delete(chave);
    while (mapa.size > LIMITE_DE_ENTRADAS) {
      const primeira = mapa.keys().next();
      if (primeira.done) break;
      mapa.delete(primeira.value);
    }
  }
  return {
    // "guardar" decide se a resposta merece ficar (ex.: não se guarda
    // "sem sessão" nem uma lista vazia — pergunta-se outra vez a seguir).
    // Uma resposta que falhe também nunca fica guardada.
    obter(chave, carregar, guardar = () => true) {
      if (!chave) return carregar();
      const agora = Date.now();
      const existente = mapa.get(chave);
      if (existente && existente.ate > agora) return existente.valor;
      const entrada = { valor: carregar(), ate: agora + validadeMs };
      mapa.set(chave, entrada);
      arrumar(agora);
      const esquecer = () => {
        if (mapa.get(chave) === entrada) mapa.delete(chave);
      };
      entrada.valor.then((valor) => {
        if (!guardar(valor)) esquecer();
      }, esquecer);
      return entrada.valor;
    },
    limpar() {
      mapa.clear();
    }
  };
}
var chaveDaSessao = cache(async (supabase) => {
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
});

// ../../codigo/lib/data/estudios.ts
var VALIDADE_ESTUDIOS_MS = 5 * 6e4;
var memoriaEstudios = criarMemoria(VALIDADE_ESTUDIOS_MS);
var getEstudios = cache(async (supabase) => {
  const chave = await chaveDaSessao(supabase);
  try {
    return await memoriaEstudios.obter(
      chave,
      async () => {
        const { data, error } = await supabase.from("estudios").select("*").eq("ativo", true).order("nome");
        if (error) throw new Error(error.message);
        return data ?? [];
      },
      (estudios) => estudios.length > 0
    );
  } catch {
    return [];
  }
});
var getEstudioPorSlug = cache(async (supabase, slug) => {
  const estudios = await getEstudios(supabase);
  return estudios.find((e) => e.slug === slug) ?? null;
});

// ../../codigo/lib/data/smsGateway.ts
var LIMIAR_CRISE = 1;
var REGRA_GATEWAY_OFFLINE = "sms_gateway_offline";
async function obterEstadoGateway(admin, estudioId) {
  const { data, error } = await admin.from("estado_sms_gateway").select("*").eq("estudio_id", estudioId).single();
  if (error) throw new Error(error.message);
  return data;
}
async function registarAlertaGatewayOffline(admin, estudio) {
  await admin.from("alerts").insert({
    estudio_id: estudio.id,
    regra_chave: REGRA_GATEWAY_OFFLINE,
    severidade: "Cr\xEDtico",
    titulo: `SMS Gateway (${estudio.nome}) offline \u2014 as mensagens por SMS n\xE3o est\xE3o a ser enviadas`,
    descricao: `O telem\xF3vel que envia SMS (lembretes de treino, parab\xE9ns de anivers\xE1rio) em ${estudio.nome} n\xE3o respondeu, nem depois de tentar de novo. Verifica se est\xE1 ligado, com bateria, com rede e com a app do gateway aberta, e depois carrega em "Reenviar" em Alertas \u2192 Mensagens (lembretes e parab\xE9ns de anivers\xE1rio).`
  });
}
async function resolverAlertaGatewayOffline(admin, estudioId) {
  await admin.from("alerts").update({ estado: "Resolvido", resolvido_em: (/* @__PURE__ */ new Date()).toISOString(), atualizado_em: (/* @__PURE__ */ new Date()).toISOString() }).eq("regra_chave", REGRA_GATEWAY_OFFLINE).eq("estudio_id", estudioId).neq("estado", "Resolvido");
}
async function registarSucessoGateway(admin, estudio, estadoAtual) {
  if (estadoAtual.tentativas_falhadas === 0) return estadoAtual;
  if (estadoAtual.alerta_registado_em) {
    await resolverAlertaGatewayOffline(admin, estudio.id);
  }
  const { data } = await admin.from("estado_sms_gateway").update({
    tentativas_falhadas: 0,
    ultima_falha_em: null,
    offline_desde: null,
    alerta_registado_em: null,
    atualizado_em: (/* @__PURE__ */ new Date()).toISOString()
  }).eq("estudio_id", estudio.id).select().single();
  return data ?? estadoAtual;
}
async function registarFalhaGateway(admin, estudio, estadoAtual, falha) {
  const novasTentativas = estadoAtual.tentativas_falhadas + 1;
  const agoraISO = (/* @__PURE__ */ new Date()).toISOString();
  const mensagem = falha.mensagem.slice(0, 500);
  await admin.from("sms_gateway_falhas").insert({ estudio_id: estudio.id, origem: falha.origem, mensagem });
  const { data: atualizado } = await admin.from("estado_sms_gateway").update({
    tentativas_falhadas: novasTentativas,
    ultima_falha_em: agoraISO,
    ultimo_erro: mensagem,
    offline_desde: estadoAtual.offline_desde ?? agoraISO,
    atualizado_em: agoraISO
  }).eq("estudio_id", estudio.id).select().single();
  let estado = atualizado ?? estadoAtual;
  if (novasTentativas >= LIMIAR_CRISE && !estado.alerta_registado_em) {
    await registarAlertaGatewayOffline(admin, estudio);
    const { data: atualizadoAlerta } = await admin.from("estado_sms_gateway").update({ alerta_registado_em: (/* @__PURE__ */ new Date()).toISOString() }).eq("estudio_id", estudio.id).select().single();
    if (atualizadoAlerta) estado = atualizadoAlerta;
  }
  return estado;
}

// ../../codigo/lib/sms/gateway.ts
var CAMINHO_ENVIO = "/3rdparty/v1/message";
var TIMEOUT_MS = 15e3;
function normalizarTelefoneSms(telefone) {
  if (!telefone) return null;
  const limpo2 = telefone.replace(/[\s()-]/g, "");
  if (!limpo2) return null;
  if (limpo2.startsWith("+")) return limpo2;
  if (/^9\d{8}$/.test(limpo2)) return `+351${limpo2}`;
  if (/^351\d{9}$/.test(limpo2)) return `+${limpo2}`;
  return null;
}
function credenciaisDoEstudio(estudioSlug) {
  const sufixo = estudioSlug.toUpperCase();
  return {
    url: process.env[`SMS_GATEWAY_URL_${sufixo}`],
    utilizador: process.env[`SMS_GATEWAY_USERNAME_${sufixo}`],
    password: process.env[`SMS_GATEWAY_PASSWORD_${sufixo}`]
  };
}
var PRIORIDADE_MAX = 99;
var PRIORIDADE_MIN = -128;
function prioridadePorOrdem(indice) {
  return Math.max(PRIORIDADE_MIN, PRIORIDADE_MAX - Math.max(0, Math.floor(indice)));
}
async function enviarSms(estudioSlug, telefoneDestino, texto, opcoes = {}) {
  const { url, utilizador, password } = credenciaisDoEstudio(estudioSlug);
  if (!url || !utilizador || !password) {
    const sufixo = estudioSlug.toUpperCase();
    return {
      ok: false,
      tipo: "configuracao",
      mensagem: `SMS_GATEWAY_URL/USERNAME/PASSWORD_${sufixo} n\xE3o est\xE3o todas configuradas.`
    };
  }
  const numero = normalizarTelefoneSms(telefoneDestino);
  if (!numero) {
    return { ok: false, tipo: "rejeitado", mensagem: `N\xFAmero inv\xE1lido: "${telefoneDestino}".` };
  }
  const autenticacao = Buffer.from(`${utilizador}:${password}`).toString("base64");
  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), TIMEOUT_MS);
  try {
    const resposta = await fetch(`${url.replace(/\/$/, "")}${CAMINHO_ENVIO}`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${autenticacao}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: texto,
        phoneNumbers: [numero],
        ...opcoes.prioridade === void 0 ? {} : { priority: opcoes.prioridade }
      }),
      signal: controlador.signal
    });
    if (resposta.ok) {
      const dados = await resposta.json().catch(() => null);
      return typeof dados?.id === "string" && dados.id ? { ok: true, id: dados.id } : { ok: true };
    }
    const corpo = await resposta.text().catch(() => "");
    if (opcoes.prioridade !== void 0 && (resposta.status === 400 || resposta.status === 422)) {
      clearTimeout(temporizador);
      return enviarSms(estudioSlug, telefoneDestino, texto);
    }
    if (resposta.status === 401 || resposta.status === 403 || resposta.status >= 500) {
      return { ok: false, tipo: "offline", mensagem: `HTTP ${resposta.status}: ${corpo}` };
    }
    return { ok: false, tipo: "rejeitado", mensagem: `HTTP ${resposta.status}: ${corpo}` };
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message : String(erro);
    return { ok: false, tipo: "offline", mensagem };
  } finally {
    clearTimeout(temporizador);
  }
}
function lerEstadoDoGateway(estado) {
  if (estado === "Sent" || estado === "Delivered") return "enviado";
  if (estado === "Failed") return "falhou";
  return "a_aguardar";
}
async function estadoDoSms(estudioSlug, id) {
  const { url, utilizador, password } = credenciaisDoEstudio(estudioSlug);
  if (!url || !utilizador || !password) return { ok: false, mensagem: "Gateway por configurar." };
  const autenticacao = Buffer.from(`${utilizador}:${password}`).toString("base64");
  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), TIMEOUT_MS);
  try {
    const resposta = await fetch(`${url.replace(/\/$/, "")}${CAMINHO_ENVIO}/${encodeURIComponent(id)}`, {
      headers: { Authorization: `Basic ${autenticacao}` },
      signal: controlador.signal
    });
    if (!resposta.ok) {
      const corpo = await resposta.text().catch(() => "");
      return { ok: false, mensagem: `HTTP ${resposta.status}: ${corpo}`.slice(0, 300) };
    }
    const dados = await resposta.json().catch(() => null);
    const destinatario = dados?.recipients?.[0];
    const bruto = destinatario?.state ?? dados?.state;
    const erro = typeof destinatario?.error === "string" ? destinatario.error : "";
    return { ok: true, estado: lerEstadoDoGateway(bruto), detalhe: [String(bruto ?? "?"), erro].filter(Boolean).join(" \u2014 ") };
  } catch (erro) {
    return { ok: false, mensagem: erro instanceof Error ? erro.message : String(erro) };
  } finally {
    clearTimeout(temporizador);
  }
}

// ../../codigo/lib/data/lembretesSms.ts
var TENTATIVAS_SE_OFFLINE = 3;
var ESPERA_ENTRE_TENTATIVAS_MS = 40e3;
var esperar = (ms) => new Promise((r) => setTimeout(r, ms));
var TEMPLATE_LEMBRETE_OMISSAO = "Ol\xE1 {nome}! Lembramos que o teu treino \xE9 {dia_semana}, dia {dia_mes}, \xE0s {hora}. Contamos contigo! Com os melhores cumprimentos, Equipa RC Private Fitness Studio";
var CHAVE_TEMPLATE_LEMBRETE = "msg_lembrete_treino";
var CHAVE_TEMPLATE_LEMBRETE_SABADO = "msg_lembrete_treino_sabado";
var NOMES_DIA_SEMANA = [
  "segunda-feira",
  "ter\xE7a-feira",
  "quarta-feira",
  "quinta-feira",
  "sexta-feira",
  "s\xE1bado",
  "domingo"
];
function nomeDiaSemana(dataISO) {
  const diaSemanaJs = (/* @__PURE__ */ new Date(`${dataISO}T00:00:00Z`)).getUTCDay();
  const indice = (diaSemanaJs + 6) % 7;
  return NOMES_DIA_SEMANA[indice];
}
function oQueLembrar(evento) {
  if (evento.tipo === "Avalia\xE7\xE3o") return { artigo: "a", nome: "avalia\xE7\xE3o" };
  if (evento.tipo === "Sess\xE3o experimental") return evento.visita_tipo === "Visita de condi\xE7\xF5es" ? { artigo: "a", nome: "visita" } : null;
  if (evento.tipo === "Reuni\xE3o") return { artigo: "a", nome: "reuni\xE3o" };
  if (evento.tipo === "Outro") return { artigo: "a", nome: "marca\xE7\xE3o" };
  return null;
}
var oQueLembrarDaAula = (servicoNome) => ({
  artigo: "a",
  nome: servicoNome?.trim() ? `aula de ${servicoNome.trim()}` : "aula"
});
var ARTIGO_NO_FEMININO = { o: "a", do: "da", no: "na", ao: "\xE0", pelo: "pela" };
var POSSESSIVO_NO_FEMININO = { teu: "tua", seu: "sua" };
function adaptarAoEvento(template, oQue) {
  if (!oQue) return template;
  return template.replace(/(?<![\p{L}\d])(?:(o|do|no|ao|pelo)\s+)?(?:(teu|seu)\s+)?treino(?![\p{L}\d])/giu, (tudo, artigo, possessivo) => {
    const feminino = oQue.artigo === "a";
    const art = artigo ? feminino ? ARTIGO_NO_FEMININO[artigo.toLowerCase()] : artigo.toLowerCase() : null;
    const poss = possessivo ? feminino ? POSSESSIVO_NO_FEMININO[possessivo.toLowerCase()] : possessivo.toLowerCase() : null;
    const novo = [art, poss, oQue.nome].filter(Boolean).join(" ");
    const comMaiuscula = tudo[0] !== tudo[0].toLowerCase();
    return comMaiuscula ? novo[0].toUpperCase() + novo.slice(1) : novo;
  });
}
function preencherTemplateLembrete(template, dados) {
  const diaMes = Number(dados.data.slice(8, 10));
  const hora2 = dados.horaInicio.slice(0, 5);
  const base = dados.naoEAmanha ? dados.templateSabado?.trim() ? dados.templateSabado : trocarAmanhaPorProximo(template, dados.data) : template;
  return adaptarAoEvento(base, dados.oQue ?? null).replaceAll("{nome}", primeiroNomeExibicao(dados.nome, dados.nomePreferido)).replaceAll("{dia_semana}", nomeDiaSemana(dados.data)).replaceAll("{dia_mes}", String(diaMes)).replaceAll("{hora}", hora2);
}
function trocarAmanhaPorProximo(template, dataISO) {
  const dia = nomeDiaSemana(dataISO);
  const proximo = dia === "s\xE1bado" || dia === "domingo" ? `no pr\xF3ximo ${dia}` : `na pr\xF3xima ${dia}`;
  return template.replace(/amanhã(\s*,\s*\{dia_semana\}|\s+\{dia_semana\})?/giu, () => proximo);
}
function dataDeAmanhaEmLisboa(agora = /* @__PURE__ */ new Date()) {
  const hojeLisboa = agora.toLocaleDateString("en-CA", { timeZone: "Europe/Lisbon" });
  return somarDias(hojeLisboa, 1);
}
function templateDeHoje(template) {
  return template.replace(/^(\s*)bom dia\b/iu, (_tudo, espaco) => `${espaco}Ol\xE1`).replace(/amanhã/iu, (tudo) => tudo[0] === "A" ? "Hoje" : "hoje");
}
function agoraEmLisboa(agora = /* @__PURE__ */ new Date()) {
  const dia = agora.toLocaleDateString("en-CA", { timeZone: "Europe/Lisbon" });
  const [h, m] = agora.toLocaleTimeString("en-GB", { timeZone: "Europe/Lisbon", hourCycle: "h23", hour: "2-digit", minute: "2-digit" }).split(":").map(Number);
  return { dia, minutos: h * 60 + m };
}
var hhmm3 = (minutos2) => `${String(Math.floor(minutos2 / 60)).padStart(2, "0")}:${String(minutos2 % 60).padStart(2, "0")}`;
var ANTECEDENCIA_MINIMA_HOJE_MIN = 60;
var JANELA_ENVIO_IMEDIATO = { inicio: 8 * 60, fim: 21 * 60 + 30 };
var DIAS_FECHO_OMISSAO = [0];
var DIAS_FECHO_POR_ESTUDIO = {};
function diaDaSemanaNumero(dataISO) {
  return (/* @__PURE__ */ new Date(`${dataISO}T00:00:00Z`)).getUTCDay();
}
function estudioFechadoEm(dataISO, estudioSlug) {
  return (DIAS_FECHO_POR_ESTUDIO[estudioSlug] ?? DIAS_FECHO_OMISSAO).includes(diaDaSemanaNumero(dataISO));
}
function proximoDiaAlvoLembrete(amanha, estudioSlug) {
  const fechados = DIAS_FECHO_POR_ESTUDIO[estudioSlug] ?? DIAS_FECHO_OMISSAO;
  let dia = amanha;
  while (fechados.includes(diaDaSemanaNumero(dia))) {
    dia = somarDias(dia, 1);
  }
  return dia;
}
function destinoLembrete(evento) {
  if (evento.cliente) {
    return { nome: evento.cliente.nome, telefone: evento.cliente.telefone, nomePreferido: evento.cliente.nome_preferido, clienteId: evento.cliente.id };
  }
  if (evento.tipo === "Sess\xE3o experimental" && evento.titulo) {
    return { nome: evento.titulo, telefone: evento.telefone, nomePreferido: null };
  }
  return null;
}
function destinoDaInscricao(i) {
  if (i.cliente) return { nome: i.cliente.nome, telefone: i.cliente.telefone, nomePreferido: i.cliente.nome_preferido, clienteId: i.cliente.id };
  if (i.convidado_nome?.trim()) return { nome: i.convidado_nome.trim(), telefone: i.convidado_telefone, nomePreferido: null };
  return null;
}
async function carregarPendentesLembrete(db, estudioId, dia) {
  const [{ data: eventosData, error: erroEventos }, { data: inscricoesData, error: erroInscricoes }] = await Promise.all([
    db.from("agenda_eventos").select("id, tipo, data, hora_inicio, titulo, telefone, visita_tipo, cliente:clientes(id, nome, telefone, nome_preferido)").eq("estudio_id", estudioId).eq("estado", "Agendado").eq("data", dia).eq("lembrete_enviado", false).order("hora_inicio"),
    db.from("aulas_inscricoes").select("id, convidado_nome, convidado_telefone, cliente:clientes(id, nome, telefone, nome_preferido), aula:aulas!inner(data, hora_inicio, servico:servicos(nome))").eq("estado", "Inscrito").eq("lembrete_enviado", false).eq("aula.estudio_id", estudioId).eq("aula.data", dia).eq("aula.estado", "Aberta")
  ]);
  if (erroEventos) throw new Error(erroEventos.message);
  if (erroInscricoes) throw new Error(erroInscricoes.message);
  const pendentes = [];
  for (const evento of eventosData ?? []) {
    const destino = destinoLembrete(evento);
    if (!destino) continue;
    pendentes.push({ origem: "evento", id: evento.id, data: evento.data, hora_inicio: evento.hora_inicio, destino, oQue: oQueLembrar(evento) });
  }
  for (const inscricao of inscricoesData ?? []) {
    if (!inscricao.aula) continue;
    const destino = destinoDaInscricao(inscricao);
    if (!destino) continue;
    pendentes.push({
      origem: "aula",
      id: inscricao.id,
      data: inscricao.aula.data,
      hora_inicio: inscricao.aula.hora_inicio,
      destino,
      oQue: oQueLembrarDaAula(inscricao.aula.servico?.nome)
    });
  }
  return pendentes.sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio));
}
async function obterTemplates(admin) {
  const { data, error } = await admin.from("config").select("chave, valor").in("chave", [CHAVE_TEMPLATE_LEMBRETE, CHAVE_TEMPLATE_LEMBRETE_SABADO]);
  if (error) throw new Error(error.message);
  const valor = (chave) => (data ?? []).find((c) => c.chave === chave)?.valor?.trim() || null;
  return {
    diario: valor(CHAVE_TEMPLATE_LEMBRETE) ?? TEMPLATE_LEMBRETE_OMISSAO,
    sabado: valor(CHAVE_TEMPLATE_LEMBRETE_SABADO)
  };
}
async function processarLembretesDoEstudio(admin, estudio, amanha, templates, tentativasSeOffline = TENTATIVAS_SE_OFFLINE, hoje) {
  const diaAlvo = proximoDiaAlvoLembrete(amanha, estudio.slug);
  const [pendentesAlvo, pendentesHoje] = await Promise.all([
    carregarPendentesLembrete(admin, estudio.id, diaAlvo),
    hoje && !estudioFechadoEm(hoje.dia, estudio.slug) ? carregarPendentesLembrete(admin, estudio.id, hoje.dia) : Promise.resolve([])
  ]);
  const envios = [
    ...pendentesHoje.filter((p) => p.hora_inicio.slice(0, 5) >= (hoje?.aPartirDe ?? "99:99")).map((p) => ({ pendente: p, texto: textoDoLembrete(p, templates, { hoje: true }) })),
    ...pendentesAlvo.map((p) => ({ pendente: p, texto: textoDoLembrete(p, templates, { naoEAmanha: diaAlvo !== amanha }) }))
  ];
  return enviarLembretes(admin, estudio, envios, tentativasSeOffline);
}
function textoDoLembrete(p, templates, modo) {
  return preencherTemplateLembrete(modo.hoje ? templateDeHoje(templates.diario) : templates.diario, {
    nome: p.destino.nome,
    data: p.data,
    horaInicio: p.hora_inicio,
    nomePreferido: p.destino.nomePreferido,
    naoEAmanha: !modo.hoje && modo.naoEAmanha,
    templateSabado: templates.sabado,
    oQue: p.oQue
  });
}
async function enviarLembretes(admin, estudio, envios, tentativasSeOffline) {
  let estado = await obterEstadoGateway(admin, estudio.id);
  let enviados = 0;
  let falhasPorNumero = 0;
  let gatewayOffline = false;
  const semNumero = envios.filter((e) => !normalizarTelefoneSms(e.pendente.destino.telefone));
  falhasPorNumero += semNumero.length;
  if (semNumero.length > 0) {
    console.warn(`Lembretes SMS (${estudio.slug}): ${semNumero.length} sem n\xFAmero de telem\xF3vel v\xE1lido \u2014 n\xE3o enviados.`);
  }
  const aEnviar = envios.filter((e) => normalizarTelefoneSms(e.pendente.destino.telefone));
  for (const [indice, { pendente: evento, texto }] of aEnviar.entries()) {
    const destino = evento.destino;
    let resultado = await enviarSms(estudio.slug, destino.telefone ?? "", texto, { prioridade: prioridadePorOrdem(indice) });
    for (let tentativa = 1; enviados === 0 && !resultado.ok && resultado.tipo === "offline" && tentativa < tentativasSeOffline; tentativa++) {
      console.warn(`Lembretes SMS (${estudio.slug}): telem\xF3vel sem resposta (${resultado.mensagem}) \u2014 nova tentativa daqui a ${ESPERA_ENTRE_TENTATIVAS_MS / 1e3}s`);
      await esperar(ESPERA_ENTRE_TENTATIVAS_MS);
      resultado = await enviarSms(estudio.slug, destino.telefone ?? "", texto, { prioridade: prioridadePorOrdem(indice) });
    }
    if (resultado.ok) {
      await admin.from(evento.origem === "aula" ? "aulas_inscricoes" : "agenda_eventos").update({ lembrete_enviado: true, lembrete_enviado_em: (/* @__PURE__ */ new Date()).toISOString() }).eq("id", evento.id);
      enviados++;
      estado = await registarSucessoGateway(admin, estudio, estado);
      continue;
    }
    if (resultado.tipo === "offline" || resultado.tipo === "configuracao") {
      gatewayOffline = true;
      estado = await registarFalhaGateway(admin, estudio, estado, { origem: "lembretes", mensagem: resultado.mensagem });
      console.error(`Lembretes SMS (${estudio.slug}): gateway offline (${resultado.mensagem})`);
      break;
    }
    falhasPorNumero++;
    console.error(`Lembrete SMS n\xE3o enviado (${evento.origem} ${evento.id}, ${estudio.slug}): ${resultado.mensagem}`);
  }
  return {
    estudioSlug: estudio.slug,
    estudioNome: estudio.nome,
    enviados,
    falhasPorNumero,
    pendentesRestantes: envios.length - enviados,
    gatewayOffline
  };
}
async function processarLembretesSms(admin, opcoes = {}) {
  const amanha = dataDeAmanhaEmLisboa();
  const agora = agoraEmLisboa();
  const hoje = opcoes.incluirHoje ? { dia: agora.dia, aPartirDe: hhmm3(agora.minutos + ANTECEDENCIA_MINIMA_HOJE_MIN) } : void 0;
  const [estudios, templates] = await Promise.all([getEstudios(admin), obterTemplates(admin)]);
  const porEstudio = await Promise.all(
    estudios.map((estudio) => processarLembretesDoEstudio(admin, estudio, amanha, templates, TENTATIVAS_SE_OFFLINE, hoje))
  );
  return { porEstudio, gatewayOffline: porEstudio.some((r) => r.gatewayOffline) };
}

// ../../codigo/lib/appClientes/avisos.ts
var hhmm4 = (h) => h ? h.slice(0, 5) : null;
function montarAvisosApp(avisos, agora) {
  return avisos.filter((a) => instanteLisboa(a.data, a.hora) > agora).map((a) => ({
    id: a.id,
    tipo: a.tipo,
    alvo_tipo: a.alvo_tipo,
    alvo_id: a.alvo_id,
    titulo: a.titulo,
    data_antes: a.data_antes,
    hora_antes: hhmm4(a.hora_antes),
    data: a.data,
    hora: hhmm4(a.hora),
    criado_em: a.criado_em
  })).sort((x, y) => (x.data + x.hora).localeCompare(y.data + y.hora) || x.id.localeCompare(y.id));
}
function posicoesNaEspera(entradas, clienteId) {
  const porAula = /* @__PURE__ */ new Map();
  for (const e of entradas) porAula.set(e.aula_id, [...porAula.get(e.aula_id) ?? [], e]);
  const r = [];
  for (const [aula, lista] of porAula) {
    const ordem = [...lista].sort((a, b) => a.criado_em.localeCompare(b.criado_em) || a.cliente_id.localeCompare(b.cliente_id));
    const i = ordem.findIndex((e) => e.cliente_id === clienteId);
    if (i >= 0) r.push({ aula_id: aula, posicao: i + 1 });
  }
  return r.sort((a, b) => a.aula_id.localeCompare(b.aula_id));
}
var CHAVE_SMS_LIGADO = "app_avisos_sms";
var ESPERA_RESPOSTA_MIN = 120;
var ESPERA_SEM_APP_MIN = 10;
var ESPERA_AULA_PROXIMA_MIN = 15;
var AULA_PROXIMA_HORAS = 3;
var TEXTO_SMS_HORARIO = "Ol\xE1 {nome}! A sua aula de {servico} de {dia_semana}, dia {dia_mes}, mudou de hor\xE1rio: passa a ser \xE0s {hora} (em vez das {hora_antes}). Se n\xE3o puder vir, avise-nos.\n\nCom os melhores cumprimentos,\nA equipa RC Private Fitness Studio";
var TEXTO_SMS_LUGAR = "Ol\xE1 {nome}! Vagou um lugar na aula de {servico} de {dia_semana}, dia {dia_mes}, \xE0s {hora}, e o lugar j\xE1 \xE9 seu. Se afinal n\xE3o puder vir, avise-nos.\n\nCom os melhores cumprimentos,\nA equipa RC Private Fitness Studio";
function textoSmsAviso(a, nome) {
  const [, , d] = a.data.split("-");
  const molde = a.tipo === "lugar_lista_espera" || !a.hora_antes ? TEXTO_SMS_LUGAR : TEXTO_SMS_HORARIO;
  return molde.replace("{nome}", nome).replace("{servico}", a.titulo).replace("{dia_semana}", nomeDiaSemana(a.data)).replace("{dia_mes}", String(Number(d))).replace("{hora}", hhmm4(a.hora)).replace("{hora_antes}", hhmm4(a.hora_antes) ?? "");
}
function horaDeEnviarSms(agora) {
  const { dia, minutos: minutos2 } = agoraEmLisboa(agora);
  if ((/* @__PURE__ */ new Date(`${dia}T00:00:00Z`)).getUTCDay() === 0) return false;
  return minutos2 >= JANELA_ENVIO_IMEDIATO.inicio && minutos2 <= JANELA_ENVIO_IMEDIATO.fim;
}
function avisoPrecisaSms(a, temApp, agora) {
  if (a.alvo_tipo !== "aula") return false;
  const inicio = instanteLisboa(a.data, a.hora).getTime();
  if (inicio <= agora.getTime()) return false;
  const passou = (agora.getTime() - new Date(a.atualizado_em).getTime()) / 6e4;
  if (!temApp) return passou >= ESPERA_SEM_APP_MIN;
  if (inicio - agora.getTime() <= AULA_PROXIMA_HORAS * 36e5) return passou >= ESPERA_AULA_PROXIMA_MIN;
  return passou >= ESPERA_RESPOSTA_MIN;
}
async function enviarSmsDosAvisos(admin, agora = /* @__PURE__ */ new Date()) {
  if (!horaDeEnviarSms(agora)) return 0;
  const { data: cfg } = await admin.from("config").select("valor").eq("chave", CHAVE_SMS_LIGADO).maybeSingle();
  if (cfg?.valor?.trim().toLowerCase() !== "ligado") return 0;
  const hoje = agoraEmLisboa(agora).dia;
  const { data } = await admin.from("app_clientes_avisos").select("id, cliente_id, estudio_id, tipo, alvo_tipo, alvo_id, titulo, data_antes, hora_antes, data, hora, criado_em, atualizado_em").is("respondido_em", null).is("sms_em", null).eq("alvo_tipo", "aula").gte("data", hoje).limit(200);
  const avisos = data ?? [];
  if (avisos.length === 0) return 0;
  const ids = [...new Set(avisos.map((a) => a.cliente_id))];
  const [{ data: clientes }, { data: contas }, { data: inscricoes }] = await Promise.all([
    admin.from("clientes").select("id, nome, nome_preferido, telefone").in("id", ids),
    admin.from("app_clientes_contas").select("cliente_id, ativada_em").in("cliente_id", ids).eq("ativa", true),
    admin.from("aulas_inscricoes").select("aula_id, cliente_id").in("aula_id", [...new Set(avisos.map((a) => a.alvo_id))]).eq("estado", "Inscrito")
  ]);
  const porCliente = new Map((clientes ?? []).map((c) => [c.id, c]));
  const comApp = new Set((contas ?? []).filter((c) => c.ativada_em).map((c) => c.cliente_id));
  const inscrito = new Set((inscricoes ?? []).map((i) => `${i.aula_id}:${i.cliente_id}`));
  let n = 0;
  for (const a of avisos) {
    if (!avisoPrecisaSms(a, comApp.has(a.cliente_id), agora)) continue;
    if (!inscrito.has(`${a.alvo_id}:${a.cliente_id}`)) {
      await admin.from("app_clientes_avisos").update({ sms_em: agora.toISOString(), sms_estado: "j\xE1 n\xE3o inscrito" }).eq("id", a.id).is("sms_em", null);
      continue;
    }
    const c = porCliente.get(a.cliente_id);
    const telefone = c?.telefone?.trim();
    if (!c || !telefone) {
      await admin.from("app_clientes_avisos").update({ sms_em: agora.toISOString(), sms_estado: "sem telefone" }).eq("id", a.id).is("sms_em", null);
      continue;
    }
    const { data: marcado } = await admin.from("app_clientes_avisos").update({ sms_em: agora.toISOString(), sms_estado: "na fila" }).eq("id", a.id).is("sms_em", null).select("id");
    if (!marcado?.length) continue;
    const nome = primeiroNomeExibicao(c.nome, c.nome_preferido);
    const { error } = await admin.from("sms_avulsos").insert({
      estudio_id: a.estudio_id,
      lote: "avisos-app",
      destinatario: c.nome,
      telefone,
      texto: textoSmsAviso(a, nome)
    });
    if (error) await admin.from("app_clientes_avisos").update({ sms_estado: `erro: ${error.message}`.slice(0, 200) }).eq("id", a.id);
    else n++;
  }
  return n;
}

// ../../codigo/lib/data/leads.ts
function normalizarTelefoneLead(telefone) {
  if (!telefone) return null;
  const limpo2 = telefone.replace(/[\s()-]/g, "");
  if (!limpo2) return null;
  if (limpo2.startsWith("+")) return limpo2;
  if (/^9\d{8}$/.test(limpo2)) return `+351${limpo2}`;
  if (/^351\d{9}$/.test(limpo2)) return `+${limpo2}`;
  if (/^00351\d{9}$/.test(limpo2)) return `+${limpo2.slice(2)}`;
  return limpo2;
}
async function criarLeadAutomatica(admin, input) {
  if (input.externalId) {
    const { data: existente, error: erroExistente } = await admin.from("leads").select("id").eq("external_id", input.externalId).maybeSingle();
    if (erroExistente) return { error: erroExistente.message };
    if (existente) return { ok: true, id: existente.id, duplicado: true };
  }
  if (input.telefone) {
    const { data: abertas, error: erroAbertas } = await admin.from("leads").select("id").eq("estudio_id", input.estudioId).eq("telefone", input.telefone).neq("estado", "Ganha").neq("estado", "Perdida").limit(1);
    if (erroAbertas) return { error: erroAbertas.message };
    if (abertas && abertas.length > 0) return { ok: true, id: abertas[0].id, duplicado: true };
  }
  const { data, error } = await admin.from("leads").insert({
    estudio_id: input.estudioId,
    nome: input.nome,
    telefone: input.telefone,
    email: input.email,
    origem: input.origem,
    campanha: input.campanha ?? null,
    nota: input.nota ?? null,
    external_id: input.externalId ?? null,
    ...input.modalidadeInteresse ? { modalidade_interesse: input.modalidadeInteresse } : {},
    ...input.temperatura ? { temperatura: input.temperatura } : {},
    ...input.proximoContacto ? { proximo_contacto: input.proximoContacto } : {}
  }).select("id").single();
  if (error) {
    if (error.code === "23505" && input.externalId) {
      const { data: existente } = await admin.from("leads").select("id").eq("external_id", input.externalId).maybeSingle();
      if (existente) return { ok: true, id: existente.id, duplicado: true };
    }
    return { error: error.message };
  }
  if (!data) return { error: "N\xE3o foi poss\xEDvel criar o lead." };
  return { ok: true, id: data.id, duplicado: false };
}

// ../../codigo/lib/appClientes/recebidos.ts
function limparNotas(notas) {
  if (!Array.isArray(notas)) return [];
  const r = [];
  for (const n of notas.slice(0, 80)) {
    if (!n || typeof n !== "object") continue;
    const o = n;
    const nota = typeof o.nota === "string" ? o.nota.trim().slice(0, 500) : "";
    if (!nota || typeof o.i !== "number" || !Number.isFinite(o.i)) continue;
    r.push({ i: Math.trunc(o.i), exercicio: typeof o.exercicio === "string" ? o.exercicio.trim().slice(0, 120) : "", nota });
  }
  return r.sort((a, b) => a.i - b.i);
}
async function receberRegistos(admin, app, token, porConta) {
  const { data, error } = await app.rpc("sync_registos_pendentes", { p_token: token });
  if (error) return { n: 0, erro: `registos: ${error.message}` };
  const registos = data ?? [];
  if (registos.length === 0) return { n: 0 };
  const planos = [...new Set(registos.map((r) => r.plano_id))];
  const { data: sessoes } = await admin.from("sessoes").select("id").in("id", planos);
  const existe = new Set((sessoes ?? []).map((s) => s.id));
  const lidos = [];
  for (const r of registos) {
    const conta = porConta.get(r.conta_id);
    if (!conta) {
      lidos.push({ id: r.id, atualizado_em: r.atualizado_em });
      continue;
    }
    const { error: e } = await admin.from("planos_registos_cliente").upsert({
      id: r.id,
      cliente_id: conta.cliente_id,
      estudio_id: conta.estudio_id,
      sessao_id: existe.has(r.plano_id) ? r.plano_id : null,
      data: r.data,
      notas: limparNotas(r.notas),
      nota_final: r.nota_final?.trim().slice(0, 1e3) || null,
      concluido_em: r.concluido_em,
      atualizado_em: r.atualizado_em,
      recebido_em: (/* @__PURE__ */ new Date()).toISOString(),
      // Mudou depois de a equipa ver: volta a aparecer como novo.
      visto_em: null,
      visto_por: null
    });
    if (!e) lidos.push({ id: r.id, atualizado_em: r.atualizado_em });
  }
  if (lidos.length) {
    const { error: e } = await app.rpc("sync_marcar_registos", { p_token: token, p_lidos: lidos });
    if (e) return { n: lidos.length, erro: `marcar registos: ${e.message}` };
  }
  return { n: lidos.length };
}
var ORIGEM_CONVITE = "Member-get-member";
function leadDoConvite(c, quemConvida) {
  const interesse = c.interesse?.trim();
  return {
    estudioId: quemConvida.estudio_id,
    nome: c.nome.trim().slice(0, 80),
    telefone: normalizarTelefoneLead(c.telefone),
    email: null,
    origem: ORIGEM_CONVITE,
    nota: `Convidado(a) pela app do cliente por ${quemConvida.nome}.${interesse ? ` Interesse: ${interesse}.` : ""}`,
    externalId: `app-convite:${c.id}`
  };
}
var ORIGEM_INTERESSE = "App do cliente";
function leadDoInteresse(pedidoId, servico, cliente, hoje) {
  return {
    estudioId: cliente.estudio_id,
    nome: cliente.nome.trim().slice(0, 80) || "Cliente",
    telefone: normalizarTelefoneLead(cliente.telefone),
    email: cliente.email?.trim() || null,
    origem: ORIGEM_INTERESSE,
    nota: notaDoInteresse(servico, hoje),
    externalId: `app-interesse:${pedidoId}`,
    modalidadeInteresse: servico,
    temperatura: "Quente",
    proximoContacto: hoje
  };
}
function notaDoInteresse(servico, hoje) {
  const [a, m, d] = hoje.split("-");
  return `Cliente atual. Pediu na app, a ${d}/${m}/${a}, para saber mais sobre ${servico}.`;
}
async function juntarALeadAberta(admin, leadId, texto, hoje) {
  const { data: lead, error } = await admin.from("leads").select("nota, proximo_contacto").eq("id", leadId).maybeSingle();
  if (error || !lead) return false;
  const nota = lead.nota;
  if (nota?.includes(texto)) return true;
  const prox = lead.proximo_contacto;
  const { error: e } = await admin.from("leads").update({
    nota: nota ? `${nota}
${texto}` : texto,
    ...!prox || prox > hoje ? { proximo_contacto: hoje } : {}
  }).eq("id", leadId);
  return !e;
}
async function receberConvites(admin, app, token, porConta) {
  const { data, error } = await app.rpc("sync_convites_pendentes", { p_token: token });
  if (error) return { n: 0, erro: `convites: ${error.message}` };
  const convites = data ?? [];
  if (convites.length === 0) return { n: 0 };
  const clientesIds = [...new Set(convites.map((c) => porConta.get(c.conta_id)?.cliente_id).filter((x) => !!x))];
  const { data: clientes } = clientesIds.length ? await admin.from("clientes").select("id, nome").in("id", clientesIds) : { data: [] };
  const nomeCliente = new Map((clientes ?? []).map((c) => [c.id, c.nome]));
  const lidos = [];
  for (const c of convites) {
    const conta = porConta.get(c.conta_id);
    if (!conta) {
      lidos.push(c.id);
      continue;
    }
    const dados = leadDoConvite(c, { nome: nomeCliente.get(conta.cliente_id) ?? "um cliente", estudio_id: conta.estudio_id });
    const r = await criarLeadAutomatica(admin, dados);
    if (!("ok" in r)) continue;
    if (r.duplicado && !await juntarALeadAberta(admin, r.id, dados.nota, hojeEmLisboa())) continue;
    lidos.push(c.id);
  }
  if (lidos.length) {
    const { error: e } = await app.rpc("sync_marcar_convites", { p_token: token, p_ids: lidos });
    if (e) return { n: lidos.length, erro: `marcar convites: ${e.message}` };
  }
  return { n: lidos.length };
}

// ../../codigo/lib/data/nutricao.ts
var DURACAO_PRIMEIRA = 60;
var DURACAO_SEGUINTE = 45;
var minutos = (hora2) => {
  const [h, m] = hora2.split(":").map(Number);
  return h * 60 + (m || 0);
};
var hora = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
function livresDoPeriodo(inicio, fim, ocupadas) {
  const livres = [];
  let cursor = inicio;
  for (const o of [...ocupadas].sort((a, b) => a.ini - b.ini)) {
    if (o.fim <= cursor || o.ini >= fim) continue;
    if (o.ini > cursor) livres.push({ ini: cursor, fim: Math.min(o.ini, fim) });
    cursor = Math.max(cursor, o.fim);
    if (cursor >= fim) break;
  }
  if (cursor < fim) livres.push({ ini: cursor, fim });
  return livres;
}
function horariosLivres(periodos, consultasDoDia, duracao) {
  const ocupadas = consultasDoDia.filter((c) => c.estado === "Marcada").map((c) => ({ ini: minutos(c.hora_inicio), fim: minutos(c.hora_inicio) + c.duracao_min }));
  const horas = /* @__PURE__ */ new Set();
  for (const p of periodos) {
    for (const l of livresDoPeriodo(minutos(p.hora_inicio), minutos(p.hora_fim), ocupadas)) {
      for (let t = l.ini; t + duracao <= l.fim; t += duracao) horas.add(t);
    }
  }
  return [...horas].sort((a, b) => a - b).map(hora);
}
function fimDoMesSeguinte(hoje) {
  const [a, m] = hoje.split("-").map(Number);
  const ultimo = new Date(Date.UTC(a, m + 1, 0));
  return ultimo.toISOString().slice(0, 10);
}
function montarNutricaoInfo(disponibilidade, consultas, estudios, hoje, preco) {
  const ate = fimDoMesSeguinte(hoje);
  const porDia = /* @__PURE__ */ new Map();
  for (const d of disponibilidade) {
    if (d.data <= hoje || d.data > ate || !estudios.has(d.estudio_id)) continue;
    const chave = `${d.data}|${d.estudio_id}`;
    porDia.set(chave, [...porDia.get(chave) ?? [], d]);
  }
  const dias = [];
  for (const [chave, periodos] of porDia) {
    const [data, est] = chave.split("|");
    const doDia = consultas.filter((c) => c.data === data);
    const e = estudios.get(Number(est));
    const h60 = horariosLivres(periodos, doDia, DURACAO_PRIMEIRA);
    const h45 = horariosLivres(periodos, doDia, DURACAO_SEGUINTE);
    if (h60.length || h45.length) dias.push({ data, estudio: e.slug, estudio_nome: e.nome, h60, h45 });
  }
  dias.sort((a, b) => a.data.localeCompare(b.data) || a.estudio.localeCompare(b.estudio));
  return { preco, dias };
}
function lerPedidoMarcacao(nota) {
  if (!nota) return null;
  let o;
  try {
    const v = JSON.parse(nota);
    if (!v || typeof v !== "object") return null;
    o = v;
  } catch {
    return null;
  }
  const estudio = typeof o.e === "string" ? o.e : "";
  const data = typeof o.d === "string" ? o.d : "";
  const h = typeof o.h === "string" ? o.h : "";
  if (!/^[a-z-]{2,20}$/.test(estudio) || !/^\d{4}-\d{2}-\d{2}$/.test(data) || !/^\d{2}:\d{2}$/.test(h)) return null;
  return { estudio, data, hora: h, primeira: o.p === true, modo: o.m === "online" ? "online" : "presencial" };
}
var diaCurto = (data) => {
  const [, m, d] = data.split("-").map(Number);
  return `${d}/${m}`;
};
var respostaMarcada = (p, estudioNome) => `Consulta marcada para ${diaCurto(p.data)} \xE0s ${p.hora} (${p.modo === "online" ? "online" : `presencial em ${estudioNome}`}). Pagamento no est\xFAdio ou por MB Way.`;
var HORAS_DESMARCAR_CONSULTA = 24;
function precoDaConsulta(planos) {
  const valores = planos.filter((p) => p.ativo).map((p) => Number(p.valor)).filter((v) => v > 0);
  return valores.length ? Math.min(...valores) : null;
}

// ../../codigo/lib/appClientes/nutricao.ts
function montarConsultasApp(consultas, nomesEstudios) {
  return consultas.filter((c) => c.estado === "Marcada" || c.estado === "Conclu\xEDda").map((c) => ({
    id: c.id,
    data: c.data,
    hora_inicio: c.hora_inicio.slice(0, 5),
    duracao_min: c.duracao_min,
    modo: c.modo === "online" ? "online" : "presencial",
    estudio_nome: nomesEstudios.get(c.estudio_id) ?? null,
    primeira: c.primeira,
    estado: c.estado,
    confirmacao: c.confirmacao,
    ajustada: !!c.ajustada_em
  })).sort((a, b) => (a.data + a.hora_inicio).localeCompare(b.data + b.hora_inicio) || a.id.localeCompare(b.id));
}
var RESPOSTAS_NUTRICAO = {
  invalido: "Pedido de marca\xE7\xE3o incompleto. Tente de novo.",
  desmarcada: "A consulta foi desmarcada.",
  vem: "Obrigado! A consulta fica confirmada.",
  naoVem: "A consulta foi desmarcada. Pode marcar outra na p\xE1gina da Nutri\xE7\xE3o."
};
function avaliarDesmarcarConsulta(c, clienteId, agora) {
  if (!c || c.cliente_id !== clienteId) return "Consulta n\xE3o encontrada.";
  if (c.estado !== "Marcada") return "Esta consulta j\xE1 n\xE3o est\xE1 marcada.";
  const inicio = instanteLisboa(c.data, c.hora_inicio);
  if (inicio <= agora) return "Esta consulta j\xE1 come\xE7ou. Fale com o est\xFAdio.";
  if (inicio.getTime() - agora.getTime() < HORAS_DESMARCAR_CONSULTA * 36e5)
    return `Faltam menos de ${HORAS_DESMARCAR_CONSULTA} horas. Para desmarcar, fale com o est\xFAdio.`;
  return null;
}
function avaliarConfirmarConsulta(c, clienteId, agora) {
  if (!c || c.cliente_id !== clienteId) return "Consulta n\xE3o encontrada.";
  if (c.estado !== "Marcada") return "Esta consulta j\xE1 n\xE3o est\xE1 marcada.";
  if (instanteLisboa(c.data, c.hora_inicio) <= agora) return "Esta consulta j\xE1 come\xE7ou.";
  return null;
}

// ../../codigo/lib/appClientes/pedidos.ts
var RESPOSTAS = {
  inscrito: "Inscri\xE7\xE3o confirmada.",
  cancelado: "Inscri\xE7\xE3o cancelada.",
  emAnalise: "Pedido enviado \xE0 equipa. A resposta aparece aqui.",
  desmarcado: "O treino foi desmarcado.",
  semConta: "A sua conta n\xE3o tem acesso. Fale com a equipa do est\xFAdio.",
  foraDeTempo: "O pedido n\xE3o foi tratado a tempo. Fale com a equipa do est\xFAdio.",
  saiuDaEspera: "Saiu da lista de espera.",
  mantem: "Obrigado! Fica com o novo hor\xE1rio.",
  cancelouAviso: "A sua reserva foi cancelada.",
  interesse: "Pedido enviado. A equipa vai contact\xE1-lo.",
  voucher: "Pedido recebido. A equipa vai falar consigo para combinar o valor e o pagamento.",
  voucherInvalido: "Pedido de voucher incompleto. Tente de novo."
};
function lerPedidoVoucher(nota) {
  if (!nota) return null;
  let bruto;
  try {
    bruto = JSON.parse(nota);
  } catch {
    return null;
  }
  if (!bruto || typeof bruto !== "object") return null;
  const o = bruto;
  const texto = (v, max) => typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
  const servico = texto(o.s, 40);
  const para = texto(o.p, 60);
  const mensagem = texto(o.m, 150);
  if (!servico || !para) return null;
  return { servico, para, mensagem: mensagem || null, pagamento: o.pg === "MB Way" ? "MB Way" : "No est\xFAdio" };
}
function respostaCheckinApp(dados) {
  const d = dados ?? {};
  const sessao = d.tipo === "aula" ? "na aula" : "no treino";
  const hora2 = typeof d.hora === "string" ? ` das ${d.hora}` : "";
  switch (d.estado) {
    case "ok":
      return d.repetido === true ? { estado: "aceite", resposta: `A sua presen\xE7a ${sessao}${hora2} j\xE1 estava registada.` } : { estado: "aceite", resposta: `Presen\xE7a registada ${sessao}${hora2}. Bom treino!` };
    case "sem_mensalidade":
      return { estado: "recusado", resposta: "Presen\xE7a n\xE3o registada: mensalidade por regularizar. Fale com o seu instrutor." };
    case "recusado":
      return { estado: "recusado", resposta: "N\xE3o encontr\xE1mos um treino ou aula seu agora. A presen\xE7a regista-se a partir de 30 minutos antes." };
    case "codigo_invalido":
      return { estado: "recusado", resposta: "O c\xF3digo j\xE1 mudou. Leia outra vez o c\xF3digo do tablet." };
    case "atrasado":
      return { estado: "recusado", resposta: "O registo demorou demasiado. Leia outra vez o c\xF3digo do tablet." };
    default:
      return null;
  }
}
var naListaDeEspera = (posicao) => `Est\xE1 na lista de espera (n.\xBA ${posicao}). Se vagar um lugar, fica com ele e recebe um aviso.`;
function avaliarDesmarcacao(evento, clienteId, agora) {
  if (!evento || evento.cliente_id !== clienteId || !["Treino", "Avalia\xE7\xE3o"].includes(evento.tipo)) return "Treino n\xE3o encontrado.";
  if (evento.estado === "Cancelado") return "Este treino j\xE1 est\xE1 desmarcado.";
  if (evento.estado !== "Agendado") return "Este treino j\xE1 n\xE3o pode ser desmarcado.";
  if (instanteLisboa(evento.data, evento.hora_inicio) <= agora) return "Este treino j\xE1 come\xE7ou. Fale com a equipa do est\xFAdio.";
  return null;
}
function fecharDesmarcacao(evento, agora) {
  if (!evento || evento.estado === "Cancelado") return "aceite";
  if (instanteLisboa(evento.data, evento.hora_inicio) <= agora) return "recusado";
  return null;
}
function erroDeRegra(error) {
  if (!error) return null;
  return error.code === "P0001" ? error.message : null;
}

// ../../codigo/lib/appClientes/sincronizar.ts
var MINUTOS_ENTRE_COPIAS = 5;
var CONTAS_POR_VOLTA = 60;
var DIAS_AULAS_ANTES = 7;
var DIAS_AULAS_DEPOIS = 31;
var DIAS_TREINOS_ANTES = 60;
var DIAS_TREINOS_DEPOIS = 90;
var DIAS_PRESENCAS = 365;
var DIAS_CONSULTAS_ANTES = 30;
var chunks = (xs, n) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
async function sincronizarAppClientes(admin, agora = /* @__PURE__ */ new Date(), opcoes = {}) {
  const soPedidos = opcoes.soPedidos === true;
  const { app, token } = ligarAppClientes();
  const rel = { pedidos: 0, registos: 0, convites: 0, sms: 0, aulas: 0, aulasVirtuais: 0, contasCopiadas: 0, contasVistas: 0, removidas: 0, erros: [] };
  const hoje = hojeEmLisboa(agora);
  const { data: aRemover } = await admin.from("app_clientes_contas_a_remover").select("conta_id");
  for (const r of aRemover ?? []) {
    const { error } = await app.rpc("sync_desativar_conta", { p_token: token, p_conta: r.conta_id });
    if (error) rel.erros.push(`desativar: ${error.message}`);
    else {
      await admin.from("app_clientes_contas_a_remover").delete().eq("conta_id", r.conta_id);
      rel.removidas++;
    }
  }
  const { data: contasData, error: erroContas } = await admin.from("app_clientes_contas").select("cliente_id, conta_id, numero, estudio_id, ativa, hash_dados, sincronizado_em, ativada_em, ultimo_acesso");
  if (erroContas) throw new Error(erroContas.message);
  const contas = contasData ?? [];
  const ativas = contas.filter((c) => c.ativa);
  if (ativas.length === 0) return rel;
  const porConta = new Map(ativas.map((c) => [c.conta_id, c]));
  const [{ data: estudiosData }, { data: servicosData }, { data: perfisData }] = await Promise.all([
    admin.from("estudios").select("id, slug, nome"),
    admin.from("servicos").select("id, chave, nome, reserva_abre_horas, ativo, ordem").order("ordem"),
    admin.from("perfis").select("id, nome")
  ]);
  const slugs = new Map((estudiosData ?? []).map((e) => [e.id, e.slug]));
  const estudiosInfo = new Map((estudiosData ?? []).map((e) => [e.id, { slug: e.slug, nome: e.nome ?? e.slug }]));
  const nomesEstudios = new Map([...estudiosInfo].map(([id, e]) => [id, e.nome]));
  const servicos = new Map(
    (servicosData ?? []).map((s) => [s.id, { nome: s.nome, reserva_abre_horas: s.reserva_abre_horas ?? null }])
  );
  const nomes = new Map((perfisData ?? []).map((p) => [p.id, p.nome ?? ""]));
  const afetados = /* @__PURE__ */ new Set();
  const respostas = [];
  const { data: emCurso } = await admin.from("app_clientes_pedidos").select("id, cliente_id, tipo, alvo, estado, resposta").eq("respondido_app", false);
  const jaRegistados = new Set((emCurso ?? []).map((p) => p.id));
  if (emCurso && emCurso.length > 0) {
    const abertos = emCurso.filter((p) => p.estado === "em_analise" && p.tipo === "desmarcar_treino");
    const eventos = abertos.length ? (await admin.from("agenda_eventos").select("id, cliente_id, tipo, estado, data, hora_inicio").in("id", abertos.map((p) => p.alvo))).data ?? [] : [];
    const evPorId = new Map(eventos.map((e) => [e.id, e]));
    const contaDoCliente = new Map(ativas.map((c) => [c.cliente_id, c.conta_id]));
    for (const p of emCurso) {
      let estado = p.estado;
      let resposta = p.resposta ?? "";
      if (estado === "em_analise") {
        if (p.tipo !== "desmarcar_treino") continue;
        const fecho = fecharDesmarcacao(evPorId.get(p.alvo) ?? null, agora);
        if (!fecho) continue;
        estado = fecho;
        resposta = fecho === "aceite" ? RESPOSTAS.desmarcado : RESPOSTAS.foraDeTempo;
        await admin.from("app_clientes_pedidos").update({ estado, resposta, tratado_em: agora.toISOString() }).eq("id", p.id).eq("estado", "em_analise");
      }
      respostas.push({ id: p.id, estado, resposta });
      const conta = contaDoCliente.get(p.cliente_id);
      if (conta) afetados.add(conta);
    }
  }
  const { data: pedidosData, error: erroPedidos } = await app.rpc("sync_pedidos_pendentes", { p_token: token });
  if (erroPedidos) rel.erros.push(`pedidos: ${erroPedidos.message}`);
  const novos = (pedidosData ?? []).filter((p) => !jaRegistados.has(p.id));
  const registados = /* @__PURE__ */ new Map();
  if (novos.length) {
    const { data } = await admin.from("app_clientes_pedidos").select("id, estado, resposta").in("id", novos.map((p) => p.id));
    for (const r of data ?? []) registados.set(r.id, { id: r.id, estado: r.estado, resposta: r.resposta ?? "" });
  }
  for (const p of novos) {
    const conta = porConta.get(p.conta_id);
    if (!conta) {
      respostas.push({ id: p.id, estado: "recusado", resposta: RESPOSTAS.semConta });
      continue;
    }
    const anterior = registados.get(p.id);
    if (anterior) {
      respostas.push(anterior);
      continue;
    }
    const r = await tratarPedido(admin, p, conta, agora, hoje, estudiosInfo);
    if (!r) continue;
    const { error } = await admin.from("app_clientes_pedidos").upsert({
      id: p.id,
      cliente_id: conta.cliente_id,
      estudio_id: conta.estudio_id,
      tipo: r.guardarComo?.tipo ?? p.tipo,
      alvo: r.guardarComo?.alvo ?? p.alvo,
      nota: p.nota,
      criado_em: p.criado_em,
      estado: r.estado,
      resposta: r.resposta,
      tratado_em: r.estado === "em_analise" ? null : agora.toISOString(),
      respondido_app: false
    });
    if (error) {
      rel.erros.push(`registo do pedido: ${error.message}`);
      continue;
    }
    respostas.push({ id: r.id, estado: r.estado, resposta: r.resposta });
    afetados.add(conta.conta_id);
  }
  {
    const ligadas = new Map(ativas.map((c) => [c.conta_id, { cliente_id: c.cliente_id, estudio_id: c.estudio_id }]));
    const [reg, conv] = await Promise.all([receberRegistos(admin, app, token, ligadas), receberConvites(admin, app, token, ligadas)]);
    rel.registos = reg.n;
    rel.convites = conv.n;
    for (const e of [reg.erro, conv.erro]) if (e) rel.erros.push(e);
  }
  if (soPedidos && respostas.length === 0) return rel;
  let respondido = false;
  const responder = async () => {
    if (respondido || respostas.length === 0) return;
    respondido = true;
    const { error } = await app.rpc("sync_responder_pedidos", { p_token: token, p_respostas: respostas });
    if (error) rel.erros.push(`responder: ${error.message}`);
    else {
      rel.pedidos = respostas.length;
      const finais = respostas.filter((r) => r.estado !== "em_analise").map((r) => r.id);
      if (finais.length) await admin.from("app_clientes_pedidos").update({ respondido_app: true }).in("id", finais);
    }
  };
  try {
    const estudiosComContas = [...new Set(ativas.map((c) => c.estudio_id))];
    const desde = somarDiasIso(hoje, -DIAS_AULAS_ANTES);
    const { data: aulasData, error: erroAulas } = await admin.from("aulas").select("id, estudio_id, servico_id, data, hora_inicio, duracao_min, instrutor_id, lotacao, estado, aulas_inscricoes(estado)").in("estudio_id", estudiosComContas).gte("data", desde).lte("data", somarDiasIso(hoje, DIAS_AULAS_DEPOIS)).order("data").limit(1e3);
    if (erroAulas) throw new Error(erroAulas.message);
    const ocupadas = /* @__PURE__ */ new Map();
    for (const a of aulasData ?? []) {
      const insc = a.aulas_inscricoes ?? [];
      ocupadas.set(a.id, insc.filter((i) => i.estado !== "Cancelada").length);
    }
    const aulasApp = montarAulas(aulasData ?? [], ocupadas, servicos, nomes, slugs);
    const aulasNaApp = new Set(aulasApp.map((a) => a.id));
    {
      const { data, error } = await app.rpc("sync_substituir_aulas", {
        p_token: token,
        p_estudios: estudiosComContas.map((id) => slugs.get(id)).filter(Boolean),
        p_desde: desde,
        p_aulas: aulasApp
      });
      if (error) rel.erros.push(`aulas: ${error.message}`);
      else rel.aulas = data ?? 0;
    }
    if (!soPedidos) {
      const { data: servicoVirtuais } = await admin.from("servicos").select("id").eq("chave", CHAVE_SERVICO_VIRTUAIS).maybeSingle();
      const [{ data: videos, error: erroVideos }, { data: comServico, error: erroServico }] = await Promise.all([
        admin.from("aulas_virtuais").select("*").eq("publicada", true),
        servicoVirtuais ? admin.from("clientes_servicos").select("cliente_id").eq("servico_id", servicoVirtuais.id).eq("estado", "Ativo") : Promise.resolve({ data: [], error: null })
      ]);
      if (erroVideos || erroServico) rel.erros.push(`aulas virtuais: ${(erroVideos ?? erroServico).message}`);
      else {
        const emDia = new Set((comServico ?? []).map((c) => c.cliente_id));
        const { data, error } = await app.rpc("sync_substituir_aulas_virtuais", {
          p_token: token,
          p_aulas: montarAulasVirtuaisApp(videos ?? []),
          p_contas: ativas.filter((c) => emDia.has(c.cliente_id)).map((c) => c.conta_id)
        });
        if (error) rel.erros.push(`aulas virtuais: ${error.message}`);
        else rel.aulasVirtuais = data ?? 0;
      }
    }
    if (!soPedidos) {
      const { error } = await app.rpc("sync_guardar_info", {
        p_token: token,
        p_chave: "servicos",
        p_valor: JSON.stringify(montarServicosInfo(servicosData ?? []))
      });
      if (error) rel.erros.push(`servi\xE7os: ${error.message}`);
      try {
        rel.sms = await enviarSmsDosAvisos(admin, agora);
      } catch (e) {
        rel.erros.push(`sms dos avisos: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    {
      const ate = fimDoMesSeguinte(hoje);
      const [dispR, consR, planosR2] = await Promise.all([
        admin.from("nutricao_disponibilidade").select("id, estudio_id, data, hora_inicio, hora_fim").gt("data", hoje).lte("data", ate).limit(3e3),
        admin.from("nutricao_consultas").select("data, hora_inicio, duracao_min, estado").eq("estado", "Marcada").gt("data", hoje).lte("data", ate).limit(3e3),
        admin.from("planos").select("valor, ativo, servico:servicos!inner(chave)").eq("servico.chave", "nutricao").is("taxa", null)
      ]);
      const erro = dispR.error ?? consR.error ?? planosR2.error;
      if (erro) rel.erros.push(`nutri\xE7\xE3o: ${erro.message}`);
      else {
        const info = montarNutricaoInfo(
          dispR.data ?? [],
          consR.data ?? [],
          estudiosInfo,
          hoje,
          precoDaConsulta(planosR2.data ?? [])
        );
        const { error } = await app.rpc("sync_guardar_info", { p_token: token, p_chave: "nutricao", p_valor: JSON.stringify(info) });
        if (error) rel.erros.push(`nutri\xE7\xE3o: ${error.message}`);
      }
    }
    const limite = agora.getTime() - MINUTOS_ENTRE_COPIAS * 6e4;
    const devidas = ativas.filter((c) => afetados.has(c.conta_id) || !soPedidos && (!c.sincronizado_em || new Date(c.sincronizado_em).getTime() < limite)).sort((a, b) => Number(afetados.has(b.conta_id)) - Number(afetados.has(a.conta_id)) || (a.sincronizado_em ?? "").localeCompare(b.sincronizado_em ?? "")).slice(0, CONTAS_POR_VOLTA);
    if (devidas.length === 0) return rel;
    const ids = devidas.map((c) => c.cliente_id);
    const [clientesR, eventosR, presencasR, inscricoesR, avaliacoesR, planosR, servicosR, avisosR, esperaR, consultasR] = await Promise.all([
      admin.from("clientes").select("id, nome, nome_preferido").in("id", ids),
      admin.from("agenda_eventos").select("id, cliente_id, tipo, data, hora_inicio, duracao_min, estado, pt_id, servico_id").in("cliente_id", ids).in("tipo", ["Treino", "Avalia\xE7\xE3o"]).gte("data", somarDiasIso(hoje, -DIAS_TREINOS_ANTES)).lte("data", somarDiasIso(hoje, DIAS_TREINOS_DEPOIS)).limit(1e4),
      admin.from("presencas").select("id, cliente_id, data, estado").in("cliente_id", ids).gte("data", somarDiasIso(hoje, -DIAS_PRESENCAS)).limit(2e4),
      admin.from("aulas_inscricoes").select("id, cliente_id, aula_id, estado, aula:aulas!inner(data, servico_id)").in("cliente_id", ids).gte("aula.data", somarDiasIso(hoje, -DIAS_PRESENCAS)).limit(2e4),
      admin.from("avaliacoes").select(
        "id, cliente_id, data, peso_kg, altura_cm, massa_gorda_pct, massa_gorda_kg, massa_magra_kg, massa_muscular_kg, gordura_visceral, hidratacao_pct, metabolismo_kcal, idade_metabolica, imc, proxima_reavaliacao"
      ).in("cliente_id", ids).limit(5e3),
      // Planos de treino que a equipa marcou como "na app do cliente".
      admin.from("sessoes").select("id, cliente_id, data, foco, tipo_treino, pt_id, sessao_exercicios(ordem, bloco, exercicio_nome, series, reps, carga, descanso, nota)").in("cliente_id", ids).eq("na_app", true).order("data", { ascending: false }).limit(2e3),
      // Serviços em que cada cliente está inscrito (os inativos não contam).
      admin.from("clientes_servicos").select("cliente_id, servico_id, estado").in("cliente_id", ids).neq("estado", "Inativo").limit(5e3),
      // Avisos por responder (horário alterado, lugar na lista de espera).
      admin.from("app_clientes_avisos").select("id, cliente_id, estudio_id, tipo, alvo_tipo, alvo_id, titulo, data_antes, hora_antes, data, hora, criado_em, atualizado_em").in("cliente_id", ids).is("respondido_em", null).gte("data", hoje).limit(2e3),
      // Listas de espera em que estão (a posição conta com toda a lista).
      admin.from("aulas_lista_espera").select("aula_id, cliente_id").in("cliente_id", ids).eq("estado", "em_espera").limit(2e3),
      // Consultas de nutrição (a partir de 30 dias atrás).
      admin.from("nutricao_consultas").select("id, cliente_id, estudio_id, data, hora_inicio, duracao_min, modo, primeira, estado, confirmacao, ajustada_em").in("cliente_id", ids).gte("data", somarDiasIso(hoje, -DIAS_CONSULTAS_ANTES)).limit(2e3)
    ]);
    for (const r of [clientesR, eventosR, presencasR, inscricoesR, avaliacoesR, planosR, servicosR, avisosR, esperaR, consultasR]) if (r.error) throw new Error(r.error.message);
    const aulasEmEspera = [...new Set((esperaR.data ?? []).map((e) => e.aula_id))].filter((id) => aulasNaApp.has(id));
    const listas = aulasEmEspera.length ? (await admin.from("aulas_lista_espera").select("aula_id, cliente_id, criado_em").in("aula_id", aulasEmEspera).eq("estado", "em_espera").limit(5e3)).data ?? [] : [];
    const agrupar = (xs) => {
      const m = /* @__PURE__ */ new Map();
      for (const x of xs) m.set(x.cliente_id, [...m.get(x.cliente_id) ?? [], x]);
      return m;
    };
    const clientes = new Map((clientesR.data ?? []).map((c) => [c.id, c]));
    const eventos = agrupar(eventosR.data ?? []);
    const presencas = agrupar(presencasR.data ?? []);
    const inscricoes = agrupar(
      (inscricoesR.data ?? []).map(
        (i) => ({ id: i.id, cliente_id: i.cliente_id, aula_id: i.aula_id, estado: i.estado, data: i.aula.data, servico_id: i.aula.servico_id })
      )
    );
    const avaliacoes = agrupar(avaliacoesR.data ?? []);
    const planos = agrupar(planosR.data ?? []);
    const servicosDe = agrupar(servicosR.data ?? []);
    const avisosDe = agrupar(avisosR.data ?? []);
    const consultasDe = agrupar(consultasR.data ?? []);
    const mudaram = [];
    const iguais = [];
    for (const conta of devidas) {
      const cli = clientes.get(conta.cliente_id);
      const dados = montarDadosConta({
        contaId: conta.conta_id,
        nome: cli ? primeiroNomeExibicao(cli.nome, cli.nome_preferido) : "Cliente",
        eventos: eventos.get(conta.cliente_id) ?? [],
        presencas: presencas.get(conta.cliente_id) ?? [],
        inscricoes: inscricoes.get(conta.cliente_id) ?? [],
        avaliacoes: avaliacoes.get(conta.cliente_id) ?? [],
        planos: planos.get(conta.cliente_id) ?? [],
        servicosDoCliente: (servicosDe.get(conta.cliente_id) ?? []).map((x) => x.servico_id),
        aulasNaApp,
        servicos,
        nomes,
        avisos: montarAvisosApp(avisosDe.get(conta.cliente_id) ?? [], agora),
        espera: posicoesNaEspera(listas, conta.cliente_id),
        consultas: montarConsultasApp(consultasDe.get(conta.cliente_id) ?? [], nomesEstudios)
      });
      const hash = impressao(dados);
      if (hash !== conta.hash_dados || afetados.has(conta.conta_id)) mudaram.push({ conta, dados, hash });
      else iguais.push(conta);
    }
    const agoraIso = agora.toISOString();
    for (const lote of chunks(mudaram, 15)) {
      const { error } = await app.rpc("sync_substituir_dados", { p_token: token, p_dados: lote.map((l) => l.dados) });
      if (error) {
        rel.erros.push(`dados: ${error.message}`);
        continue;
      }
      await Promise.all(
        lote.map((l) => admin.from("app_clientes_contas").update({ hash_dados: l.hash, sincronizado_em: agoraIso }).eq("cliente_id", l.conta.cliente_id))
      );
      rel.contasCopiadas += lote.length;
    }
    if (iguais.length) {
      await admin.from("app_clientes_contas").update({ sincronizado_em: agoraIso }).in("cliente_id", iguais.map((c) => c.cliente_id));
    }
    rel.contasVistas = devidas.length;
    await responder();
    if (soPedidos) return rel;
    const { data: estadoContas } = await app.rpc("sync_contas", { p_token: token });
    const mesmoInstante = (a, b) => (a ? Date.parse(a) : null) === (b ? Date.parse(b) : null);
    const alteradas = (estadoContas ?? []).flatMap((e) => {
      const c = porConta.get(e.id);
      return c && !(mesmoInstante(c.ativada_em, e.ativada_em) && mesmoInstante(c.ultimo_acesso, e.ultimo_acesso)) ? [{ c, e }] : [];
    });
    for (const lote of chunks(alteradas, 15)) {
      await Promise.all(
        lote.map(({ c, e }) => admin.from("app_clientes_contas").update({ ativada_em: e.ativada_em, ultimo_acesso: e.ultimo_acesso }).eq("cliente_id", c.cliente_id))
      );
    }
    return rel;
  } finally {
    await responder();
  }
}
async function tratarPedido(admin, p, conta, agora, hoje, estudios) {
  const recusa = (error) => {
    const msg = erroDeRegra(error);
    return msg ? { id: p.id, estado: "recusado", resposta: msg } : null;
  };
  if (p.tipo === "inscrever_aula") {
    const { error } = await admin.rpc("inscrever_em_aula_app", { p_aula: p.alvo, p_cliente: conta.cliente_id });
    return error ? recusa(error) : { id: p.id, estado: "aceite", resposta: RESPOSTAS.inscrito };
  }
  if (p.tipo === "cancelar_aula") {
    const { error } = await admin.rpc("cancelar_inscricao_app", { p_aula: p.alvo, p_cliente: conta.cliente_id });
    return error ? recusa(error) : { id: p.id, estado: "aceite", resposta: RESPOSTAS.cancelado };
  }
  if (p.tipo === "desmarcar_treino") {
    const { data, error } = await admin.from("agenda_eventos").select("id, cliente_id, tipo, estado, data, hora_inicio").eq("id", p.alvo).maybeSingle();
    if (error) return null;
    const r = avaliarDesmarcacao(data ?? null, conta.cliente_id, agora);
    return r ? { id: p.id, estado: "recusado", resposta: r } : { id: p.id, estado: "em_analise", resposta: RESPOSTAS.emAnalise };
  }
  if (p.tipo === "lista_espera") {
    const { data, error } = await admin.rpc("entrar_lista_espera_app", { p_aula: p.alvo, p_cliente: conta.cliente_id });
    return error ? recusa(error) : { id: p.id, estado: "aceite", resposta: naListaDeEspera(Number(data) || 1) };
  }
  if (p.tipo === "sair_lista_espera") {
    const { error } = await admin.rpc("sair_lista_espera_app", { p_aula: p.alvo, p_cliente: conta.cliente_id });
    return error ? recusa(error) : { id: p.id, estado: "aceite", resposta: RESPOSTAS.saiuDaEspera };
  }
  if (p.tipo === "responder_aviso") {
    const resposta = p.nota === "confirmou" || p.nota === "cancelou" || p.nota === "nao_posso" ? p.nota : null;
    if (!resposta) return { id: p.id, estado: "recusado", resposta: "Resposta inv\xE1lida." };
    const { data: aviso, error: erroAviso } = await admin.from("app_clientes_avisos").select("id, alvo_tipo, alvo_id").eq("id", p.alvo).eq("cliente_id", conta.cliente_id).maybeSingle();
    if (erroAviso) return null;
    if (!aviso) return { id: p.id, estado: "recusado", resposta: "Este aviso j\xE1 n\xE3o est\xE1 ativo." };
    let decisao = {
      id: p.id,
      estado: "aceite",
      resposta: resposta === "confirmou" ? RESPOSTAS.mantem : RESPOSTAS.cancelouAviso
    };
    if (resposta === "nao_posso" || resposta === "cancelou" && aviso.alvo_tipo === "treino") {
      const { data: ev, error: error2 } = await admin.from("agenda_eventos").select("id, cliente_id, tipo, estado, data, hora_inicio").eq("id", aviso.alvo_id).maybeSingle();
      if (error2) return null;
      const r = avaliarDesmarcacao(ev ?? null, conta.cliente_id, agora);
      decisao = r ? { id: p.id, estado: "recusado", resposta: r } : { id: p.id, estado: "em_analise", resposta: RESPOSTAS.emAnalise, guardarComo: { tipo: "desmarcar_treino", alvo: aviso.alvo_id } };
    }
    const final = resposta === "cancelou" && aviso.alvo_tipo === "treino" ? "nao_posso" : resposta;
    const { error } = await admin.rpc("responder_aviso_app", { p_aviso: aviso.id, p_cliente: conta.cliente_id, p_resposta: final });
    if (error) return recusa(error);
    return decisao;
  }
  if (p.tipo === "voucher") {
    if (!lerPedidoVoucher(p.nota)) return { id: p.id, estado: "recusado", resposta: RESPOSTAS.voucherInvalido };
    return { id: p.id, estado: "em_analise", resposta: RESPOSTAS.voucher };
  }
  if (p.tipo === "checkin") {
    const { data, error } = await admin.rpc("registar_checkin_app", { p_cliente: conta.cliente_id, p_codigo: p.nota, p_quando: p.criado_em });
    if (error) return null;
    const r = respostaCheckinApp(data);
    return r ? { id: p.id, ...r } : null;
  }
  if (p.tipo === "interesse_servico") {
    const servico = (p.nota ?? "").trim().slice(0, 60);
    if (!servico) return { id: p.id, estado: "recusado", resposta: "Pedido inv\xE1lido." };
    const { data: cli, error: erroCli } = await admin.from("clientes").select("nome, telefone, email").eq("id", conta.cliente_id).maybeSingle();
    if (erroCli) return null;
    const dados = leadDoInteresse(
      p.id,
      servico,
      { nome: cli?.nome ?? "Cliente", telefone: cli?.telefone ?? null, email: cli?.email ?? null, estudio_id: conta.estudio_id },
      hoje
    );
    const { data: ja, error: erroJa } = await admin.from("leads").select("id").eq("external_id", dados.externalId).maybeSingle();
    if (erroJa) return null;
    if (!ja) {
      const r = await criarLeadAutomatica(admin, dados);
      if ("error" in r) return null;
      if (r.duplicado && !await juntarALeadAberta(admin, r.id, dados.nota, hoje)) return null;
    }
    return { id: p.id, estado: "aceite", resposta: RESPOSTAS.interesse };
  }
  if (p.tipo === "marcar_nutricao") {
    const m = lerPedidoMarcacao(p.nota);
    const estudio = m ? [...estudios].find(([, e]) => e.slug === m.estudio) : void 0;
    if (!m || !estudio) return { id: p.id, estado: "recusado", resposta: RESPOSTAS_NUTRICAO.invalido };
    const { error } = await admin.rpc("marcar_consulta_nutricao", {
      p_cliente: conta.cliente_id,
      p_estudio: estudio[0],
      p_data: m.data,
      p_hora: m.hora,
      p_duracao: m.primeira ? DURACAO_PRIMEIRA : DURACAO_SEGUINTE,
      p_primeira: m.primeira,
      p_modo: m.modo,
      p_origem: "app",
      p_pedido: p.id
    });
    return error ? recusa(error) : { id: p.id, estado: "aceite", resposta: respostaMarcada(m, estudio[1].nome) };
  }
  if (p.tipo === "desmarcar_nutricao" || p.tipo === "confirmar_nutricao") {
    const { data: c, error } = await admin.from("nutricao_consultas").select("id, cliente_id, estado, data, hora_inicio").eq("id", p.alvo).maybeSingle();
    if (error) return null;
    const consulta = c ?? null;
    const vem = p.tipo === "confirmar_nutricao" && p.nota === "vem";
    if (p.tipo === "confirmar_nutricao" && !vem && p.nota !== "nao_vem") return { id: p.id, estado: "recusado", resposta: "Resposta inv\xE1lida." };
    const r = p.tipo === "desmarcar_nutricao" ? avaliarDesmarcarConsulta(consulta, conta.cliente_id, agora) : avaliarConfirmarConsulta(consulta, conta.cliente_id, agora);
    if (r) return { id: p.id, estado: "recusado", resposta: r };
    const agoraIso = agora.toISOString();
    const mudanca = vem ? { confirmacao: "vem", confirmacao_em: agoraIso } : {
      estado: "Cancelada",
      cancelada_em: agoraIso,
      motivo_cancelamento: p.tipo === "desmarcar_nutricao" ? "Desmarcada pelo cliente na app" : "O cliente disse na v\xE9spera que n\xE3o pode ir",
      revista_em: null,
      revista_por: null,
      ...p.tipo === "confirmar_nutricao" ? { confirmacao: "nao_vem", confirmacao_em: agoraIso } : {}
    };
    const { error: erroUpd } = await admin.from("nutricao_consultas").update(mudanca).eq("id", p.alvo).eq("estado", "Marcada");
    if (erroUpd) return null;
    return {
      id: p.id,
      estado: "aceite",
      resposta: vem ? RESPOSTAS_NUTRICAO.vem : p.tipo === "desmarcar_nutricao" ? RESPOSTAS_NUTRICAO.desmarcada : RESPOSTAS_NUTRICAO.naoVem
    };
  }
  return { id: p.id, estado: "recusado", resposta: "Pedido inv\xE1lido." };
}

// ../../codigo/lib/appClientes/correr.ts
var pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function correrSincronizacao(admin, opcoes = {}) {
  const ate = Date.now() + (opcoes.esperarMs ?? 0);
  for (; ; ) {
    const { data, error } = await admin.rpc("app_clientes_reclamar_sync", { p_segundos: opcoes.segundosTrinco ?? 55 });
    if (error) return { correu: false, motivo: "erro", erro: error.message };
    if (data) break;
    if (Date.now() >= ate) return { correu: false, motivo: "em_curso" };
    await pausa(400);
  }
  try {
    const rel = await sincronizarAppClientes(admin, /* @__PURE__ */ new Date(), { soPedidos: opcoes.soPedidos });
    await admin.from("app_clientes_sync").update({ em_curso_ate: null, ultimo_fim: (/* @__PURE__ */ new Date()).toISOString(), ultimo_erro: rel.erros.length ? rel.erros.join(" | ").slice(0, 1e3) : null }).eq("id", 1);
    return { correu: true, rel };
  } catch (e) {
    const erro = e instanceof Error ? e.message : String(e);
    console.error("[app-clientes] sincroniza\xE7\xE3o falhou:", erro);
    await admin.from("app_clientes_sync").update({ em_curso_ate: null, ultimo_erro: erro.slice(0, 1e3) }).eq("id", 1);
    return { correu: false, motivo: "erro", erro };
  }
}

// ../../codigo/lib/data/smsAvulsos.ts
var MAX_TENTATIVAS = 5;
var ESPERA_ENTRE_PERGUNTAS_MS = 4e3;
var esperar2 = (ms) => new Promise((r) => setTimeout(r, ms));
function filaPresa(mensagens) {
  return mensagens.some((m) => m.estado === "aceite" || m.estado === "a_enviar");
}
async function confirmar(admin, slug, m) {
  if (!m.gateway_id) return m.estado;
  const r = await estadoDoSms(slug, m.gateway_id);
  if (!r.ok) {
    await admin.from("sms_avulsos").update({ erro: `Sem confirma\xE7\xE3o: ${r.mensagem}`.slice(0, 500) }).eq("id", m.id);
    return "aceite";
  }
  if (r.estado === "enviado") {
    await admin.from("sms_avulsos").update({ estado: "enviado", enviado_em: (/* @__PURE__ */ new Date()).toISOString(), erro: null }).eq("id", m.id);
  } else if (r.estado === "falhou") {
    await admin.from("sms_avulsos").update({ estado: "falhou", erro: `O telem\xF3vel n\xE3o conseguiu enviar: ${r.detalhe}`.slice(0, 500) }).eq("id", m.id);
  }
  return r.estado === "a_aguardar" ? "aceite" : r.estado;
}
async function processarEstudio(admin, estudio, ate, resumo) {
  while (Date.now() < ate) {
    const { data } = await admin.from("sms_avulsos").select("id, estudio_id, destinatario, telefone, texto, estado, gateway_id, tentativas").eq("estudio_id", estudio.id).in("estado", ["pendente", "a_enviar", "aceite"]).order("ordem", { ascending: true }).order("criado_em", { ascending: true });
    const fila = data ?? [];
    if (fila.length === 0) return;
    const porConfirmar = fila.find((m) => m.estado === "aceite");
    if (porConfirmar) {
      const estado = await confirmar(admin, estudio.slug, porConfirmar);
      if (estado === "enviado") resumo.enviados++;
      else if (estado === "falhou") resumo.falhados++;
      else await esperar2(ESPERA_ENTRE_PERGUNTAS_MS);
      continue;
    }
    if (filaPresa(fila)) return;
    const proxima = fila[0];
    const { data: reclamada } = await admin.from("sms_avulsos").update({ estado: "a_enviar" }).eq("id", proxima.id).eq("estado", "pendente").select("id");
    if (!reclamada?.length) return;
    const r = await enviarSms(estudio.slug, proxima.telefone, proxima.texto);
    if (r.ok) {
      await admin.from("sms_avulsos").update({ estado: "aceite", gateway_id: r.id ?? null, aceite_em: (/* @__PURE__ */ new Date()).toISOString(), erro: r.id ? null : "O telem\xF3vel aceitou mas n\xE3o deu n\xFAmero \xE0 mensagem \u2014 n\xE3o d\xE1 para confirmar o envio." }).eq("id", proxima.id);
      if (!r.id) return;
      await esperar2(ESPERA_ENTRE_PERGUNTAS_MS);
      continue;
    }
    const tentativas = proxima.tentativas + 1;
    const desiste = r.tipo === "rejeitado" || tentativas >= MAX_TENTATIVAS;
    await admin.from("sms_avulsos").update({ estado: desiste ? "falhou" : "pendente", tentativas, erro: r.mensagem.slice(0, 500) }).eq("id", proxima.id);
    if (desiste) {
      resumo.falhados++;
      continue;
    }
    return;
  }
}
async function processarSmsAvulsos(admin, orcamentoMs = 4e4) {
  const ate = Date.now() + orcamentoMs;
  const resumo = { enviados: 0, falhados: 0, porConfirmar: 0, pendentes: 0 };
  const { data: estudios } = await admin.from("estudios").select("id, slug");
  await Promise.all((estudios ?? []).map((e) => processarEstudio(admin, e, ate, resumo)));
  const { data: resto } = await admin.from("sms_avulsos").select("estado").in("estado", ["pendente", "a_enviar", "aceite"]);
  for (const m of resto ?? []) {
    if (m.estado === "pendente") resumo.pendentes++;
    else resumo.porConfirmar++;
  }
  return resumo;
}

// ../../codigo/lib/data/aniversarios.ts
function preencherMensagem(template, nome, genero, nomePreferido) {
  const estimado = genero === "Feminino" ? "estimada" : "estimado";
  return template.replaceAll("{nome}", primeiroNomeExibicao(nome, nomePreferido)).replaceAll("{estimado}", estimado);
}

// ../../codigo/lib/data/aniversariosSms.ts
function dataDeHojeEmLisboa(agora = /* @__PURE__ */ new Date()) {
  return agora.toLocaleDateString("en-CA", { timeZone: "Europe/Lisbon" });
}
async function obterTemplates2(admin) {
  const { data, error } = await admin.from("config").select("chave, valor").in("chave", ["msg_aniversario", "msg_aniversario_ex"]);
  if (error) throw new Error(error.message);
  const ativo = data?.find((c) => c.chave === "msg_aniversario")?.valor ?? "";
  const exCliente = data?.find((c) => c.chave === "msg_aniversario_ex")?.valor ?? "";
  return { ativo, exCliente };
}
async function processarAniversariosDoEstudio(admin, estudio, hoje, templates, tentativasSeOffline = TENTATIVAS_SE_OFFLINE) {
  const ano = Number(hoje.slice(0, 4));
  const mesDia = hoje.slice(5, 10);
  const [{ data: clientesData, error: erroClientes }, estadoInicial] = await Promise.all([
    admin.from("clientes").select("id, nome, telefone, estado, genero, nascimento, nome_preferido").eq("estudio_id", estudio.id).eq("teste", false).not("nascimento", "is", null),
    obterEstadoGateway(admin, estudio.id)
  ]);
  if (erroClientes) throw new Error(erroClientes.message);
  const aniversariantes = (clientesData ?? []).filter((c) => c.nascimento.slice(5, 10) === mesDia);
  if (aniversariantes.length === 0) {
    return {
      estudioSlug: estudio.slug,
      estudioNome: estudio.nome,
      enviados: 0,
      falhasPorNumero: 0,
      pendentesRestantes: 0,
      gatewayOffline: false
    };
  }
  const { data: enviosData, error: erroEnvios } = await admin.from("envios_aniversario").select("cliente_id").eq("ano", ano).in(
    "cliente_id",
    aniversariantes.map((c) => c.id)
  );
  if (erroEnvios) throw new Error(erroEnvios.message);
  const jaEnviados = new Set((enviosData ?? []).map((e) => e.cliente_id));
  const pendentes = aniversariantes.filter((c) => !jaEnviados.has(c.id));
  let estado = estadoInicial;
  let enviados = 0;
  let falhasPorNumero = 0;
  let gatewayOffline = false;
  for (const cliente of pendentes) {
    const template = cliente.estado === "Inativo" ? templates.exCliente : templates.ativo;
    if (!template) {
      falhasPorNumero++;
      console.error(`Parab\xE9ns SMS: sem modelo de mensagem configurado para "${cliente.estado}" (${estudio.slug}).`);
      continue;
    }
    const texto = preencherMensagem(template, cliente.nome, cliente.genero, cliente.nome_preferido);
    let resultado = await enviarSms(estudio.slug, cliente.telefone ?? "", texto);
    for (let tentativa = 1; enviados === 0 && !resultado.ok && resultado.tipo === "offline" && tentativa < tentativasSeOffline; tentativa++) {
      await new Promise((r) => setTimeout(r, 55e3));
      resultado = await enviarSms(estudio.slug, cliente.telefone ?? "", texto);
    }
    if (resultado.ok) {
      await admin.from("envios_aniversario").insert({ cliente_id: cliente.id, ano });
      enviados++;
      estado = await registarSucessoGateway(admin, estudio, estado);
      continue;
    }
    if (resultado.tipo === "offline" || resultado.tipo === "configuracao") {
      gatewayOffline = true;
      estado = await registarFalhaGateway(admin, estudio, estado, { origem: "aniversarios", mensagem: resultado.mensagem });
      console.error(`Parab\xE9ns SMS (${estudio.slug}): gateway offline (${resultado.mensagem})`);
      break;
    }
    falhasPorNumero++;
    console.error(`Parab\xE9ns SMS n\xE3o enviados ao cliente ${cliente.id} (${estudio.slug}): ${resultado.mensagem}`);
  }
  return {
    estudioSlug: estudio.slug,
    estudioNome: estudio.nome,
    enviados,
    falhasPorNumero,
    pendentesRestantes: pendentes.length - enviados,
    gatewayOffline
  };
}
async function processarAniversariosSms(admin) {
  const hoje = dataDeHojeEmLisboa();
  const [estudios, templates] = await Promise.all([getEstudios(admin), obterTemplates2(admin)]);
  const porEstudio = await Promise.all(
    estudios.map((estudio) => processarAniversariosDoEstudio(admin, estudio, hoje, templates))
  );
  return { porEstudio, gatewayOffline: porEstudio.some((r) => r.gatewayOffline) };
}

// fonte/entrada.ts
function segredoCerto(recebido) {
  const segredos = [process.env.TAREFAS_SECRET, process.env.APP_CLIENTES_AVISO_SECRET].filter(Boolean);
  if (!recebido) return false;
  const enc = new TextEncoder();
  return segredos.some((s) => {
    const a = enc.encode(recebido), b = enc.encode(`Bearer ${s}`);
    if (a.length !== b.length) return false;
    let d = 0;
    for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
    return d === 0;
  });
}
async function tratar(request) {
  if (!segredoCerto(request.headers.get("authorization"))) return new Response("unauthorized", { status: 401 });
  const url = new URL(request.url);
  const tarefa = url.searchParams.get("tarefa") ?? "";
  const admin = createAdminClient();
  try {
    switch (tarefa) {
      case "app-clientes": {
        if (!appClientesConfigurada()) return Response.json({ ok: true, configurada: false });
        const r = await correrSincronizacao(admin);
        if (r.correu) return Response.json({ ok: r.rel.erros.length === 0, ...r.rel });
        if (r.motivo === "em_curso") return Response.json({ ok: true, emCurso: true });
        return Response.json({ ok: false, erro: r.erro }, { status: 500 });
      }
      case "app-clientes-aviso": {
        if (!appClientesConfigurada()) return new Response(null, { status: 204 });
        const r = await correrSincronizacao(admin, { soPedidos: true, esperarMs: 15e3, segundosTrinco: 30 });
        return new Response(null, { status: r.correu || r.motivo === "em_curso" ? 204 : 500 });
      }
      case "sms-avulsos":
        return Response.json({ ok: true, ...await processarSmsAvulsos(admin) });
      case "lembretes-sms":
        return Response.json({ ok: true, ...await processarLembretesSms(admin, { incluirHoje: url.searchParams.get("primeira") === "1" }) });
      case "aniversarios-sms":
        return Response.json({ ok: true, ...await processarAniversariosSms(admin) });
      default:
        return Response.json({ ok: false, erro: "tarefa desconhecida" }, { status: 400 });
    }
  } catch (e) {
    return Response.json({ ok: false, erro: e instanceof Error ? e.message : String(e) }, { status: 500 });
  }
}
export {
  tratar
};
Deno.serve((req: Request) => tratar(req))
