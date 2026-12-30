// node worker/webpush.test.mjs — faz o papel do navegador e decifra o que o servidor cifrou.
import assert from "node:assert";
import { createDecipheriv, createECDH, createPublicKey, hkdfSync, randomBytes, verify } from "node:crypto";
import { assinarVapid, cifrar, novaChaveVapid } from "./webpush.js";

const aparelho = createECDH("prime256v1"); aparelho.generateKeys();
const auth = randomBytes(16), msg = JSON.stringify({ title: "Olá", body: "ação às 18h 🎉" });
const m = Buffer.from(await cifrar(msg, aparelho.getPublicKey("base64url"), auth.toString("base64url")));
const salt = m.subarray(0, 16), pub = m.subarray(21, 86), corpo = m.subarray(86);
const k = (ikm, s, info, n) => Buffer.from(hkdfSync("sha256", ikm, s, info, n));
const ikm = k(aparelho.computeSecret(pub), auth, Buffer.concat([Buffer.from("WebPush: info\0"), aparelho.getPublicKey(), pub]), 32);
const d = createDecipheriv("aes-128-gcm", k(ikm, salt, "Content-Encoding: aes128gcm\0", 16), k(ikm, salt, "Content-Encoding: nonce\0", 12));
d.setAuthTag(corpo.subarray(-16));
const claro = Buffer.concat([d.update(corpo.subarray(0, -16)), d.final()]);
assert.equal(claro.at(-1), 2);
assert.equal(claro.subarray(0, -1).toString(), msg);

const chave = await novaChaveVapid();
const [, jwt] = (await assinarVapid("https://fcm.googleapis.com", "https://exemplo.com", chave)).match(/t=([^,]+)/);
const [a, b, s] = jwt.split(".");
const { d: _, ...publica } = chave.jwk;
assert(verify("sha256", Buffer.from(a + "." + b), { key: createPublicKey({ key: publica, format: "jwk" }), dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url")));
assert.equal(JSON.parse(Buffer.from(b, "base64url")).aud, "https://fcm.googleapis.com");
console.log("ok");

import { lembrete } from "./lembrete.js";
const em = (t) => Date.parse(t + ":00-03:00"), noite = { date: "2027-01-03", start: "18:00", escala: "Louvor", lugar: "Templo" }, cedo = { date: "2027-01-03", start: "07:30" };
assert.equal(lembrete(noite, em("2027-01-03T06:59")), null);
assert.deepEqual(lembrete(noite, em("2027-01-03T07:00")), { title: "Hoje você serve às 18:00", body: "Louvor · Templo", ttl: 11 * 3600 });
assert.equal(lembrete(noite, em("2027-01-03T18:00")), null);
assert.equal(lembrete(cedo, em("2027-01-02T18:59")), null);
assert.equal(lembrete(cedo, em("2027-01-02T19:00")).title, "Amanhã você serve às 07:30");
assert.equal(lembrete(cedo, em("2027-01-03T07:00")).title, "Hoje você serve às 07:30");
assert.equal(lembrete({ ...noite, start: "" }, em("2027-01-03T10:00")), null);
console.log("lembretes ok");
