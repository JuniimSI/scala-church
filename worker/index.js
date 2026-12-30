// Notificações do Escala. Só /api/* passa por aqui; o app em si é arquivo estático.
//
// Quem pode o quê: o token do Firebase é conferido pelo próprio Firestore, que só devolve a
// unidade se ele for válido. Qualquer pessoa logada (inclusive anônima, pelo código) inscreve
// o próprio aparelho; enviar aviso é só do dono e dos mantenedores da unidade.
import { DurableObject } from "cloudflare:workers";
import { dia, lembrete } from "./lembrete.js";
import { assinarVapid, cifrar, novaChaveVapid } from "./webpush.js";

const PROJETO = "scala-church";
const SITE = "https://scala-church.jrformatandoti.workers.dev";
const ORIGENS = [SITE, "https://juniimsi.github.io"];
// O servidor só fala com os serviços de push dos navegadores, nunca com um endereço qualquer.
const SERVICOS = /^https:\/\/(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)\//;
// O plano grátis permite 50 chamadas externas por vez; o app pede a próxima página.
const POR_PAGINA = 40;
const MAX_APARELHOS = 1000;

// Chamadas externas por execução dos lembretes, com folga sob o limite de 50.
const ORCAMENTO = 45;
// Pública, a mesma do index.html: só funciona a partir dos endereços liberados no Google Cloud.
const CHAVE_FIREBASE = "AIzaSyAxrQrh6E_orFeRERd76t_vQ5wp9vWaf-E";
const DOCS = `https://firestore.googleapis.com/v1/projects/${PROJETO}/databases/(default)/documents/units/`;

class Erro extends Error {
  constructor(status, msg) { super(msg); this.status = status; }
}

async function lerUnidade(token, unitId) {
  if (!token || !/^[\w-]{3,80}$/.test(unitId || "")) throw new Erro(400, "Pedido inválido.");
  const r = await fetch(`${DOCS}${unitId}?mask.fieldPaths=masterId&mask.fieldPaths=editors`,
    { headers: { authorization: "Bearer " + token } });
  if (r.status === 401 || r.status === 403) throw new Erro(401, "Entre de novo no app.");
  if (r.status === 404) throw new Erro(404, "Unidade não encontrada.");
  if (!r.ok) throw new Erro(503, "O servidor não respondeu. Tente de novo.");
  const f = (await r.json()).fields || {};
  const meio = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  return {
    uid: JSON.parse(atob(meio)).user_id,
    gestores: [f.masterId?.stringValue, ...(f.editors?.arrayValue?.values || []).map((v) => v.stringValue)],
  };
}

const texto = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

async function api(req, env) {
  const rota = new URL(req.url).pathname;
  const push = env.PUSH.get(env.PUSH.idFromName("unico"));
  if (req.method === "GET" && rota === "/api/push/key") return { key: await push.chavePublica() };
  if (req.method !== "POST" || !["/api/push/subscribe", "/api/push/unsubscribe", "/api/push/send"].includes(rota)) throw new Erro(404, "Não encontrado.");

  const d = await req.json().catch(() => { throw new Erro(400, "Pedido inválido."); });
  const token = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
  const { uid, gestores } = await lerUnidade(token, d?.unitId);

  if (rota === "/api/push/send") {
    if (!gestores.includes(uid)) throw new Erro(403, "Só quem organiza a unidade pode enviar avisos.");
    const title = texto(d.title, 80), body = texto(d.body, 300);
    if (!title) throw new Erro(400, "Escreva o título do aviso.");
    const pessoas = Array.isArray(d.personIds) ? d.personIds.filter((p) => typeof p === "string").slice(0, 500) : null;
    return push.enviar(d.unitId, { title, body }, pessoas, Number(d.cursor) || 0);
  }

  const endpoint = texto(d.endpoint, 1000);
  if (!SERVICOS.test(endpoint)) throw new Erro(400, "Este navegador não é compatível.");
  if (rota === "/api/push/unsubscribe") return push.sair(d.unitId, endpoint);
  if (!/^[\w-]{87}$/.test(d.p256dh || "") || !/^[\w-]{22}$/.test(d.auth || "")) throw new Erro(400, "Pedido inválido.");
  if (!(await push.entrar(d.unitId, endpoint, d.p256dh, d.auth, texto(d.personId, 80)))) throw new Erro(429, "Limite de aparelhos atingido.");
  return { ok: true };
}

export default {
  async fetch(req, env) {
    const origem = req.headers.get("origin");
    const cab = { "cache-control": "no-store", vary: "origin" };
    if (ORIGENS.includes(origem)) Object.assign(cab, { "access-control-allow-origin": origem, "access-control-allow-headers": "authorization, content-type", "access-control-max-age": "86400" });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cab });
    try {
      return Response.json(await api(req, env), { headers: cab });
    } catch (e) {
      if (!(e instanceof Erro)) console.error(e);
      return Response.json({ erro: e instanceof Erro ? e.message : "Algo falhou no servidor." }, { status: e.status || 500, headers: cab });
    }
  },
  // De hora em hora, das 7h às 20h (wrangler.jsonc).
  async scheduled(_evento, env) {
    await env.PUSH.get(env.PUSH.idFromName("unico")).lembrar();
  },
};

export class Push extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS aparelhos (id INTEGER PRIMARY KEY AUTOINCREMENT, unidade TEXT NOT NULL,
      endpoint TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, pessoa TEXT NOT NULL, UNIQUE (unidade, endpoint))`);
    this.sql.exec("CREATE TABLE IF NOT EXISTS lembrados (horario TEXT NOT NULL, aparelho INTEGER NOT NULL, dia TEXT NOT NULL, PRIMARY KEY (horario, aparelho))");
    // A chave nasce aqui no primeiro uso e nunca sai: não há segredo para cadastrar à mão.
    ctx.blockConcurrencyWhile(async () => {
      this.vapid = await ctx.storage.get("vapid");
      if (!this.vapid) await ctx.storage.put("vapid", this.vapid = await novaChaveVapid());
    });
  }

  chavePublica() { return this.vapid.pub; }

  entrar(unidade, endpoint, p256dh, auth, pessoa) {
    const { n } = this.sql.exec("SELECT COUNT(*) n FROM aparelhos WHERE unidade = ? AND endpoint <> ?", unidade, endpoint).one();
    if (n >= MAX_APARELHOS) return false;
    this.sql.exec(`INSERT INTO aparelhos (unidade, endpoint, p256dh, auth, pessoa) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (unidade, endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, pessoa = excluded.pessoa`, unidade, endpoint, p256dh, auth, pessoa);
    return true;
  }

  sair(unidade, endpoint) {
    this.sql.exec("DELETE FROM aparelhos WHERE unidade = ? AND endpoint = ?", unidade, endpoint);
    return { ok: true };
  }

  async enviar(unidade, aviso, pessoas, cursor) {
    const lista = this.sql.exec("SELECT * FROM aparelhos WHERE unidade = ? AND id > ? AND (? IS NULL OR pessoa IN (SELECT value FROM json_each(?))) ORDER BY id LIMIT ?",
      unidade, cursor, pessoas && 1, JSON.stringify(pessoas || []), POR_PAGINA).toArray();
    const assinar = this.assinador();
    const certos = await Promise.all(lista.map((a) => this.mandar(a, aviso, 86400, assinar)));
    const enviados = certos.filter(Boolean).length;
    return { enviados, falhas: lista.length - enviados, cursor: lista.length === POR_PAGINA ? lista.at(-1).id : null };
  }

  assinador() {
    const feitas = new Map();
    return (o) => feitas.get(o) || feitas.set(o, assinarVapid(o, SITE, this.vapid)).get(o);
  }

  async mandar(a, aviso, ttl, assinar) {
    try {
      const r = await fetch(a.endpoint, {
        method: "POST",
        headers: { authorization: await assinar(new URL(a.endpoint).origin), "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: String(ttl), urgency: "high" },
        body: await cifrar(JSON.stringify(aviso), a.p256dh, a.auth),
      });
      if (r.ok) return true;
      // 404/410: a pessoa desinstalou o app ou tirou a permissão.
      if (r.status === 404 || r.status === 410) this.sql.exec("DELETE FROM aparelhos WHERE id = ?", a.id);
      else console.warn("push recusado", r.status, new URL(a.endpoint).host);
    } catch (e) { console.warn("push falhou", e.message); }
    return false;
  }

  /* ---------- lembretes automáticos ---------- */

  /** Login anônimo do Firebase, o mesmo de quem entra pelo código: lê a escala e não altera nada. */
  async tokenLeitura() {
    const pedir = async (url, corpo) => {
      const r = await fetch(`${url}?key=${CHAVE_FIREBASE}`, { method: "POST", headers: { "content-type": "application/json", referer: SITE + "/" }, body: JSON.stringify(corpo) });
      if (!r.ok) throw Object.assign(new Error("login do Firebase: " + r.status), { status: r.status });
      return r.json();
    };
    const guardado = await this.ctx.storage.get("firebase");
    if (guardado) {
      try { return (await pedir("https://securetoken.googleapis.com/v1/token", { grant_type: "refresh_token", refresh_token: guardado })).id_token; }
      catch (e) { if (e.status !== 400) throw e; } // 400: a conta anônima foi apagada; cria outra
    }
    const nova = await pedir("https://identitytoolkit.googleapis.com/v1/accounts:signUp", { returnSecureToken: true });
    await this.ctx.storage.put("firebase", nova.refreshToken);
    return nova.idToken;
  }

  lembrar() {
    this.sql.exec("DELETE FROM lembrados WHERE dia < ?", dia(Date.now()));
    return this.processar(this.sql.exec("SELECT DISTINCT unidade FROM aparelhos WHERE pessoa <> ''").toArray().map((l) => l.unidade));
  }

  async alarm() { await this.processar((await this.ctx.storage.get("fila")) || []); }

  /** Atende as unidades até gastar o orçamento de chamadas; o resto continua num alarme, em seguida. */
  async processar(fila) {
    if (!fila.length) return;
    const agora = Date.now(), assinar = this.assinador();
    const cab = { authorization: "Bearer " + await this.tokenLeitura(), "content-type": "application/json" };
    let restam = ORCAMENTO - 2;
    while (fila.length && restam >= 10) {
      const unidade = fila[0];
      try {
        const usadas = await this.lembrarUnidade(unidade, agora, cab, assinar, restam);
        restam -= usadas.chamadas;
        if (usadas.faltou) break;
      } catch (e) { restam -= 3; console.error("lembretes de", unidade, e.message); }
      fila = fila.slice(1);
    }
    await this.ctx.storage.put("fila", fila);
    if (fila.length) await this.ctx.storage.setAlarm(Date.now() + 5000);
  }

  async lembrarUnidade(unidade, agora, cab, assinar, limite) {
    let chamadas = 0;
    const ler = async (url, corpo) => {
      chamadas++;
      const r = await fetch(url, { headers: cab, ...(corpo && { method: "POST", body: JSON.stringify(corpo) }) });
      if (!r.ok) throw new Error("Firestore " + r.status);
      return r.json();
    };
    const dias = [dia(agora), dia(agora + 864e5)].map((d) => ({ stringValue: d }));
    const linhas = await ler(`${DOCS}${unidade}:runQuery`, { structuredQuery: { from: [{ collectionId: "turnos" }], where: { fieldFilter: { field: { fieldPath: "date" }, op: "IN", value: { arrayValue: { values: dias } } } } } });
    const envios = [];
    for (const { document: d } of linhas) {
      if (!d) continue;
      const f = d.fields, v = (c) => f[c]?.stringValue || "";
      const turno = { date: v("date"), start: v("start"), status: v("status"), escalaId: v("escalaId"), placeId: v("placeId") };
      const pessoas = (f.peopleIds?.arrayValue?.values || []).map((p) => p.stringValue);
      if (!pessoas.length || !lembrete(turno, agora)) continue;
      // Com data e hora na chave, um horário remarcado gera um lembrete novo.
      const horario = [d.name.split("/").pop(), turno.date, turno.start].join("|");
      const aparelhos = this.sql.exec(`SELECT * FROM aparelhos WHERE unidade = ? AND pessoa IN (SELECT value FROM json_each(?))
        AND id NOT IN (SELECT aparelho FROM lembrados WHERE horario = ?)`, unidade, JSON.stringify(pessoas), horario).toArray();
      for (const a of aparelhos) envios.push({ a, turno, horario });
    }
    if (!envios.length) return { chamadas };

    const lugares = (await ler(`${DOCS}${unidade}?mask.fieldPaths=places`)).fields?.places?.arrayValue?.values || [];
    const nomes = new Map(), porVez = [];
    for (const e of envios) {
      if (chamadas + porVez.length + 2 > limite) break;
      const id = e.turno.escalaId;
      if (id && !nomes.has(id)) nomes.set(id, await ler(`${DOCS}${unidade}/escalas/${encodeURIComponent(id)}?mask.fieldPaths=name`).then((x) => x.fields?.name?.stringValue || "", () => ""));
      const lugar = lugares.find((l) => l.mapValue.fields.id?.stringValue === e.turno.placeId)?.mapValue.fields.name?.stringValue;
      porVez.push({ ...e, aviso: lembrete({ ...e.turno, escala: nomes.get(id), lugar }, agora) });
    }
    await Promise.all(porVez.map(async ({ a, turno, horario, aviso: { ttl, ...aviso } }) => {
      // Marca antes de mandar: numa falha, melhor perder um lembrete do que repetir o mesmo de hora em hora.
      this.sql.exec("INSERT OR IGNORE INTO lembrados (horario, aparelho, dia) VALUES (?, ?, ?)", horario, a.id, turno.date);
      await this.mandar(a, aviso, ttl, assinar);
    }));
    return { chamadas: chamadas + porVez.length, faltou: porVez.length < envios.length };
  }
}
