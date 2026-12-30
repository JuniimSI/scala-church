/* ============================================================
   Escala — app de escalas para qualquer equipe
   Dados no Firestore. O aparelho guarda um cache para abrir
   rápido e continuar funcionando sem internet.
   ============================================================ */
"use strict";

/* ---------- utilidades ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = (p = "") => {
  try {
    const a = crypto.getRandomValues(new Uint8Array(12));
    return p + [...a].map((b) => b.toString(16).padStart(2, "0")).join("");
  } catch (e) {
    return p + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-6);
  }
};
const CODE_ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => {
  const a = crypto.getRandomValues(new Uint8Array(8));
  const s = [...a].map((n) => CODE_ALPHA[n % CODE_ALPHA.length]).join("");
  return s.slice(0, 4) + "-" + s.slice(4);
};
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

/* datas em texto 'YYYY-MM-DD' no fuso local */
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const today = () => ymd(new Date());
const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
const addMonths = (s, n) => { const d = parseYmd(s); d.setMonth(d.getMonth() + n); return ymd(d); };
const mins = (t) => { const [a, b] = String(t || "0:0").split(":").map(Number); return a * 60 + b; };
const hhmm = (m) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
const WD = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const WD3 = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MO = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const fmtDay = (s) => { const d = parseYmd(s); return `${WD[d.getDay()]}, ${d.getDate()} de ${MO[d.getMonth()]}`; };
const brDate = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : "");
/* input de data com a exibição sempre em dd/mm/aaaa (o nativo segue o idioma do navegador) */
const dateInp = (id, v) => `<span class="datewrap"><input class="inp" id="${id}" type="date" value="${v}"><span class="fmt tnum" aria-hidden="true">${brDate(v)}</span></span>`;
["input", "change"].forEach((ev) => document.addEventListener(ev, (e) => {
  const t = e.target;
  if (t instanceof HTMLInputElement && t.type === "date" && t.parentElement?.classList.contains("datewrap"))
    t.parentElement.querySelector(".fmt").textContent = brDate(t.value);
}));
/* no computador, o calendário/relógio nativo só abre clicando no ícone pequeno;
   aqui ele abre ao tocar em qualquer parte do campo */
document.addEventListener("click", (e) => {
  const t = e.target;
  if (t instanceof HTMLInputElement && (t.type === "date" || t.type === "time") && typeof t.showPicker === "function") {
    try { t.showPicker(); } catch (err) { /* iframe ou navegador sem permissão: fica o comportamento nativo */ }
  }
});
const relDay = (s) => (s === today() ? "hoje" : s === addDays(today(), 1) ? "amanhã" : s === addDays(today(), -1) ? "ontem" : "");

/* paleta "vitral" — a cor do app vem dos tipos de escala */
const GLASS = ["#2F5DE0", "#12876B", "#C68A00", "#C63A57", "#6B4FD8", "#0E8A9B", "#B4603A", "#3B4A9E", "#8A2E6B", "#4E7A16"];
const colorFor = (str) => { let n = 0; for (const c of String(str)) n = (n * 31 + c.charCodeAt(0)) >>> 0; return GLASS[n % GLASS.length]; };
const initials = (name) => String(name || "?").trim().slice(0, 3).toUpperCase();

/* ícones (traço 1.7, 24px) */
const ICONS = {
  bell: '<path d="M18 9a6 6 0 0 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 15 18 9Z"/><path d="M10.2 20a2 2 0 0 0 3.6 0"/>',
  agenda: '<path d="M8 2v4M16 2v4M3 10h18"/><rect x="3" y="4" width="18" height="18" rx="3"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="3"/><path d="M8 2v4M16 2v4M3 10h18M8 15h2M14 15h2M8 19h2"/>',
  people: '<circle cx="9" cy="8" r="3.4"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5.3a3.4 3.4 0 0 1 0 6.4M18 14.4a6.5 6.5 0 0 1 3.5 5.6"/>',
  tag: '<path d="M3 12.5V4.5A1.5 1.5 0 0 1 4.5 3h8a2 2 0 0 1 1.4.6l6.5 6.5a2 2 0 0 1 0 2.8l-8 8a2 2 0 0 1-2.8 0L3.6 14.4A2 2 0 0 1 3 12.5Z"/><circle cx="7.8" cy="7.8" r="1.3"/>',
  cog: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1v.3a2 2 0 1 1-4 0v-.2a1.6 1.6 0 0 0-2.8-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3.5 14H3a2 2 0 1 1 0-4h.2A1.6 1.6 0 0 0 4.3 7.2l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.2a1.6 1.6 0 0 0-1.4 1Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  left: '<path d="M15 18l-6-6 6-6"/>',
  right: '<path d="M9 18l6-6-6-6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 1.9"/>',
  pin: '<path d="M12 21s7-5.7 7-11a7 7 0 1 0-14 0c0 5.3 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/>',
  alert: '<path d="M12 9v4.5M12 17h.01"/><path d="M10.3 3.9 2.5 17.4A2 2 0 0 0 4.2 20.4h15.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  share: '<path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7"/><path d="M16 6l-4-4-4 4M12 2v13"/>',
  key: '<circle cx="8" cy="15" r="4.5"/><path d="M11.2 11.8 20 3M17 6l2.5 2.5M14.5 8.5 17 11"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m3 17 5-4 4 3 3-2.5 6 5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  download: '<path d="M12 3v12M7 11l5 5 5-5M4 21h16"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/>',
  users: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/>',
  install: '<path d="M12 3v11M8 10l4 4 4-4"/><rect x="4" y="17" width="16" height="4" rx="1.6"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8Z"/>',
  repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14M7 22l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V20a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M9 22v-7h6v7"/>',
};
const svg = (name, cls = "ico") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ""}</svg>`;

/* ---------- armazenamento com degradação elegante ---------- */
const Store = (() => {
  let mode = "memory";
  const mem = new Map();
  const TIMEOUT = 2500;
  try { localStorage.setItem("__t", "1"); localStorage.removeItem("__t"); mode = "local"; } catch (e) { }
  if (mode === "memory" && typeof window !== "undefined" && window.storage) mode = "host";

  /* um armazenamento que nunca responde não pode travar o app inteiro */
  const LATE = Symbol("late");
  const race = (promise, ms) => Promise.race([
    Promise.resolve(promise).catch(() => LATE),
    new Promise((r) => setTimeout(() => r(LATE), ms)),
  ]);
  const degrade = (why) => {
    if (mode === "memory") return;
    mode = api.mode = "memory";
    console.warn("Escala: armazenamento indisponível (" + why + "). Seguindo só em memória.");
  };

  const api = {
    mode,
    async get(k) {
      if (mode === "local") {
        try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; }
        catch (e) { degrade("leitura local falhou"); return mem.get(k) ?? null; }
      }
      if (mode === "host") {
        const v = await race((async () => {
          const r = await window.storage.get(k);
          return r ? JSON.parse(r.value) : null;
        })(), TIMEOUT);
        if (v === LATE) { degrade("host não respondeu"); return mem.get(k) ?? null; }
        return v;
      }
      return mem.get(k) ?? null;
    },
    async set(k, v) {
      mem.set(k, v);
      if (mode === "local") {
        try { localStorage.setItem(k, JSON.stringify(v)); }
        catch (e) { toast("Espaço de armazenamento cheio. Exporte um backup e apague escalas antigas.", "bad", 6000); }
        return;
      }
      if (mode === "host") {
        const r = await race(window.storage.set(k, JSON.stringify(v)), TIMEOUT);
        if (r === LATE) degrade("host não respondeu ao gravar");
      }
    },
  };
  return api;
})();

const KEY = "escala.db.v1";
let DB = null;
const blank = () => ({ v: 2, masters: [], units: [], people: [], types: [], groups: [], places: [], escalas: [], turnos: [], session: null, prefs: { theme: "auto" } });
let saveTimer = null;
const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => Store.set(KEY, DB), 120); };
const saveNow = () => { clearTimeout(saveTimer); return Store.set(KEY, DB); };

/* seletores */
const unitsOf = (mid) => DB.units.filter((u) => u.masterId === mid || (u.editors || []).includes(mid));
const isUnitOwner = (u) => !!(u && DB.session?.masterId && u.masterId === DB.session.masterId);
const peopleOf = (uid_) => DB.people.filter((p) => p.unitId === uid_ && !p.archived);
const typesOf = (uid_) => DB.types.filter((t) => t.unitId === uid_);
const groupsOf = (uid_) => DB.groups.filter((g) => g.unitId === uid_);
const byId = (arr, id) => arr.find((x) => x.id === id);
const unitByCode = (c) => DB.units.find((u) => u.code.toUpperCase() === String(c || "").toUpperCase().replace(/\s/g, ""));

/* ---------- avisos ---------- */
function toast(msg, kind = "", ms = 3400) {
  const el = document.createElement("div");
  el.className = "toast " + kind;
  el.innerHTML = (kind === "bad" ? svg("alert") : kind === "good" ? svg("check") : "") + `<span>${h(msg)}</span>`;
  $("#toasts").appendChild(el);
  setTimeout(() => { el.style.transition = "opacity .25s, transform .25s"; el.style.opacity = "0"; el.style.transform = "translateY(8px)"; setTimeout(() => el.remove(), 260); }, ms);
}

/* ---------- sheet ---------- */
let sheetStack = [];

/* congela a página de trás para o dedo não rolar duas coisas ao mesmo tempo */
let travaY = 0, travas = 0;
function travarFundo() {
  if (travas++) return;
  travaY = window.scrollY || 0;
  const b = document.body;
  b.style.position = "fixed"; b.style.top = -travaY + "px";
  b.style.left = "0"; b.style.right = "0"; b.style.width = "100%";
}
function destravarFundo() {
  if (--travas > 0) return;
  travas = 0;
  const b = document.body;
  b.style.position = ""; b.style.top = ""; b.style.left = ""; b.style.right = ""; b.style.width = "";
  window.scrollTo(0, travaY);
}

/* arrastar para baixo fecha a folha */
function arrastarParaFechar(el, close) {
  const corpo = el.querySelector(".sbody");
  let y0 = 0, dy = 0, ativo = false, t0 = 0, noCorpo = false;

  const podeIniciar = (alvo) => {
    if (window.matchMedia("(min-width:760px)").matches) return false;
    if (alvo.closest("input,textarea,select")) return false;
    return true;
  };
  const inicio = (ev) => {
    const t = ev.touches ? ev.touches[0] : ev;
    if (!podeIniciar(ev.target)) return;
    noCorpo = !!(corpo && corpo.contains(ev.target));
    if (noCorpo && corpo.scrollTop > 0) return;
    y0 = t.clientY; dy = 0; ativo = true; t0 = Date.now();
    el.style.transition = "none";
  };
  const mover = (ev) => {
    if (!ativo) return;
    const t = ev.touches ? ev.touches[0] : ev;
    const d = t.clientY - y0;
    if (noCorpo && corpo.scrollTop > 0) { ativo = false; el.style.transform = ""; el.style.transition = ""; return; }
    if (d <= 0) { dy = 0; el.style.transform = ""; return; }
    dy = d;
    el.style.transform = `translateY(${d}px)`;
    if (ev.cancelable && d > 4) ev.preventDefault();
  };
  const fim = () => {
    if (!ativo) return;
    ativo = false;
    el.style.transition = "";
    const vel = dy / Math.max(1, Date.now() - t0);
    el.style.transform = "";
    if (dy > 110 || (dy > 40 && vel > 0.5)) close();
  };
  el.addEventListener("touchstart", inicio, { passive: true });
  el.addEventListener("touchmove", mover, { passive: false });
  el.addEventListener("touchend", fim);
  el.addEventListener("touchcancel", fim);
}
function sheet({ title, body, foot, onMount, wide }) {
  const layer = $("#layer");
  const scrim = document.createElement("div"); scrim.className = "scrim";
  const el = document.createElement("div"); el.className = "sheet"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
  if (wide) el.style.maxWidth = "760px";
  el.innerHTML = `<div class="grip"></div>
    <div class="shead"><h3>${h(title)}</h3><button class="icobtn" data-close aria-label="Fechar">${svg("x")}</button></div>
    <div class="sbody">${body}</div>${foot ? `<div class="sfoot">${foot}</div>` : ""}`;
  layer.append(scrim, el);
  layer.style.pointerEvents = "auto";
  travarFundo();
  requestAnimationFrame(() => { scrim.classList.add("on"); el.classList.add("on"); });
  let fechando = false;
  const close = () => {
    if (fechando) return; fechando = true;
    scrim.classList.remove("on"); el.classList.remove("on");
    destravarFundo();
    setTimeout(() => { scrim.remove(); el.remove(); sheetStack = sheetStack.filter((s) => s.el !== el); if (!sheetStack.length) layer.style.pointerEvents = "none"; }, 340);
  };
  arrastarParaFechar(el, () => close());
  scrim.addEventListener("click", close);
  el.addEventListener("click", (ev) => { if (ev.target.closest("[data-close]")) close(); });
  sheetStack.push({ el, close });
  setTimeout(() => { const f = el.querySelector("input,select,textarea,button:not([data-close])"); if (f && window.innerWidth > 760) f.focus(); }, 360);
  onMount && onMount(el, close);
  return { el, close };
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && sheetStack.length) sheetStack[sheetStack.length - 1].close(); });

function confirmSheet(title, text, okLabel, danger) {
  return new Promise((res) => {
    let done = false;
    const settle = (v) => { if (!done) { done = true; res(v); } };
    const s = sheet({
      title, body: `<p style="margin:2px 0 16px;color:var(--ink-2);line-height:1.55">${h(text)}</p>`,
      foot: `<button class="btn" data-close>Cancelar</button><button class="btn ${danger ? "dang" : "pri"}" data-ok>${h(okLabel)}</button>`,
      onMount(el, close) {
        el.querySelector("[data-ok]").onclick = () => { settle(true); close(); };
      },
    });
    const orig = s.close;
    s.close = () => { settle(false); orig(); };
    const i = sheetStack.findIndex((x) => x.el === s.el);
    if (i > -1) sheetStack[i].close = s.close;
    const sc = $("#layer").querySelectorAll(".scrim");
    sc[sc.length - 1].addEventListener("click", () => settle(false));
    s.el.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) settle(false); });
  });
}

/* ---------- roteador ----------
   A rota vive numa variável nossa. A URL é só um espelho, atualizado quando o
   navegador deixa. Em about:srcdoc (o visualizador embutido) o histórico é
   proibido, então o app precisa funcionar sem ele. */
const Router = {
  cur: null,
  urlOk: true,
  readHash() {
    try { return ((location.hash || "#/").slice(1)) || "/"; } catch (e) { return "/"; }
  },
  go(path, replace) {
    Router.cur = path;
    let viaHash = false;
    if (Router.urlOk) {
      try {
        if (replace) history.replaceState(null, "", "#" + path);
        else if (Router.readHash() !== path) { location.hash = path; viaHash = true; }
      } catch (e) { Router.urlOk = false; }
    }
    if (!viaHash) render();
  },
  path() { return Router.cur != null ? Router.cur : Router.readHash(); },
};
addEventListener("hashchange", () => { Router.cur = Router.readHash(); render(); });
/* links internos não dependem de navegação do navegador */
document.addEventListener("click", (e) => {
  const a = e.target.closest && e.target.closest('a[href^="#/"]');
  if (!a) return;
  e.preventDefault();
  Router.go(a.getAttribute("href").slice(1));
});
