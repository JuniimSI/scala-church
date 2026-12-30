// Web Push sem dependência: cifra (RFC 8291 / aes128gcm) e assinatura VAPID (RFC 8292).
const enc = new TextEncoder();
export const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const deB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const junta = (...partes) => new Uint8Array(partes.flatMap((p) => [...p]));
const EC = (name) => ({ name, namedCurve: "P-256" });

async function hkdf(salt, ikm, info, bytes) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, bytes * 8));
}

export async function cifrar(texto, p256dh, auth) {
  const pubAparelho = deB64u(p256dh);
  const par = await crypto.subtle.generateKey(EC("ECDH"), true, ["deriveBits"]);
  const pubMinha = new Uint8Array(await crypto.subtle.exportKey("raw", par.publicKey));
  const chaveAparelho = await crypto.subtle.importKey("raw", pubAparelho, EC("ECDH"), false, []);
  const segredo = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: chaveAparelho }, par.privateKey, 256));
  const ikm = await hkdf(deB64u(auth), segredo, junta(enc.encode("WebPush: info\0"), pubAparelho, pubMinha), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const chave = await crypto.subtle.importKey("raw", await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["encrypt"]);
  const iv = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const corpo = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, chave, junta(enc.encode(texto), [2])));
  // cabeçalho: salt | tamanho do registro (4096) | tamanho da chave | chave pública
  return junta(salt, [0, 0, 16, 0], [pubMinha.length], pubMinha, corpo);
}

export async function novaChaveVapid() {
  const par = await crypto.subtle.generateKey(EC("ECDSA"), true, ["sign"]);
  return { jwk: await crypto.subtle.exportKey("jwk", par.privateKey), pub: b64u(await crypto.subtle.exportKey("raw", par.publicKey)) };
}

export async function assinarVapid(origem, contato, { jwk, pub }) {
  const chave = await crypto.subtle.importKey("jwk", jwk, EC("ECDSA"), false, ["sign"]);
  const parte = (o) => b64u(enc.encode(JSON.stringify(o)));
  const dados = parte({ typ: "JWT", alg: "ES256" }) + "." + parte({ aud: origem, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: contato });
  const assinatura = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, chave, enc.encode(dados));
  return `vapid t=${dados}.${b64u(assinatura)}, k=${pub}`;
}
