// Notificações do Escala. Só /api/* passa por aqui; o app em si é arquivo estático.
//
// Quem pode o quê: o token do Firebase é conferido pelo próprio Firestore, que só devolve a
// unidade se ele for válido. Qualquer pessoa logada (inclusive anônima, pelo código) inscreve
// o próprio aparelho; enviar aviso é só do dono e dos mantenedores da unidade.
import { DurableObject } from "cloudflare:workers";
import { assinarVapid, cifrar, novaChaveVapid } from "./webpush.js";

const PROJETO = "scala-church";
const SITE = "https://scala-church.jrformatandoti.workers.dev";
const ORIGENS = [SITE, "https://juniimsi.github.io"];
// O servidor só fala com os serviços de push dos navegadores, nunca com um endereço qualquer.
const SERVICOS = /^https:\/\/(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)\//;
// O plano grátis permite 50 chamadas externas por vez; o app pede a próxima página.
const POR_PAGINA = 40;
const MAX_APARELHOS = 1000;

class Erro extends Error {
  constructor(status, msg) { super(msg); this.status = status; }
}

async function lerUnidade(token, unitId) {
  if (!token || !/^[\w-]{3,80}$/.test(unitId || "")) throw new Erro(400, "Pedido inválido.");
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${PROJETO}/databases/(default)/documents/units/${unitId}?mask.fieldPaths=masterId&mask.fieldPaths=editors`,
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
};

export class Push extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS aparelhos (id INTEGER PRIMARY KEY AUTOINCREMENT, unidade TEXT NOT NULL,
      endpoint TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, pessoa TEXT NOT NULL, UNIQUE (unidade, endpoint))`);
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
    const assinaturas = new Map();
    const assinar = (o) => assinaturas.get(o) || assinaturas.set(o, assinarVapid(o, SITE, this.vapid)).get(o);
    let enviados = 0, falhas = 0;
    await Promise.all(lista.map(async (a) => {
      try {
        const r = await fetch(a.endpoint, {
          method: "POST",
          headers: { authorization: await assinar(new URL(a.endpoint).origin), "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: "86400", urgency: "high" },
          body: await cifrar(JSON.stringify(aviso), a.p256dh, a.auth),
        });
        if (r.ok) enviados++;
        else {
          falhas++;
          // 404/410: a pessoa desinstalou o app ou tirou a permissão.
          if (r.status === 404 || r.status === 410) this.sql.exec("DELETE FROM aparelhos WHERE id = ?", a.id);
          else console.warn("push recusado", r.status, new URL(a.endpoint).host);
        }
      } catch (e) { falhas++; console.warn("push falhou", e.message); }
    }));
    return { enviados, falhas, cursor: lista.length === POR_PAGINA ? lista.at(-1).id : null };
  }
}
