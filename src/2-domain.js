/* ============================================================
   Regras de negócio — modelo v2

     Unidade
       ├─ Tipos       (fotografia, louvor…)
       ├─ Pessoas
       ├─ Lugares     (templo, sala 2, entrada…)
       └─ Escalas     container: tipo + nome + período
            └─ Turnos  dia, hora, lugar, quem serve
   ============================================================ */

const placesOf = (uid_) => DB.places.filter((p) => p.unitId === uid_);
const escalasOf = (uid_) => DB.escalas.filter((e) => e.unitId === uid_);
const turnosOf = (uid_) => DB.turnos.filter((t) => t.unitId === uid_);
const turnosDe = (escalaId) => DB.turnos.filter((t) => t.escalaId === escalaId).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
const escalaDe = (turno) => byId(DB.escalas, turno.escalaId);
const tipoDe = (turno) => byId(DB.types, escalaDe(turno)?.typeId);
const corDe = (turno) => tipoDe(turno)?.color || "var(--brand)";
const lugarDe = (turno) => byId(DB.places, turno.placeId);
const nomeLugar = (turno) => lugarDe(turno)?.name || "";

function pessoasDaEscala(escalaId) {
  const set = new Set();
  for (const t of turnosDe(escalaId)) for (const p of t.peopleIds || []) set.add(p);
  return [...set].map((id) => byId(DB.people, id)).filter(Boolean);
}
function periodoTexto(e) {
  if (!e.from) return "sem período";
  const a = parseYmd(e.from), b = e.to ? parseYmd(e.to) : null;
  if (!b || e.from === e.to) return `${a.getDate()} de ${MO[a.getMonth()]}`;
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear())
    return `${a.getDate()} a ${b.getDate()} de ${MO[a.getMonth()]}`;
  return `${a.getDate()}/${pad(a.getMonth() + 1)} a ${b.getDate()}/${pad(b.getMonth() + 1)}`;
}
function escalaAtiva(e) { const h = today(); return (!e.from || e.from <= h) && (!e.to || e.to >= h); }

/* ---------- conflitos: cruzam TODAS as escalas da unidade ---------- */
function findConflicts(unitId, draft) {
  const a1 = mins(draft.start), a2 = mins(draft.end);
  const out = [];
  const escopo = DB.turnos.filter((t) => t.date === draft.date && t.id !== draft.id && (t.unitId === unitId || sameOwner(t.unitId, unitId)));
  for (const t of escopo) {
    if (a1 < mins(t.end) && mins(t.start) < a2) {
      for (const pid of (draft.peopleIds || []).filter((p) => (t.peopleIds || []).includes(p))) out.push({ turno: t, personId: pid });
    }
  }
  return out;
}
function sameOwner(uA, uB) {
  const a = byId(DB.units, uA), b = byId(DB.units, uB);
  return !!(a && b && a.masterId && a.masterId === b.masterId && a.crossCheck !== false && b.crossCheck !== false);
}
function busySet(unitId, draft) {
  const set = new Map();
  const a1 = mins(draft.start), a2 = mins(draft.end);
  if (!(a2 > a1)) return set;
  for (const t of DB.turnos) {
    if (t.date !== draft.date || t.id === draft.id) continue;
    if (!(t.unitId === unitId || sameOwner(t.unitId, unitId))) continue;
    if (!(a1 < mins(t.end) && mins(t.start) < a2)) continue;
    for (const pid of t.peopleIds || []) set.set(pid, t);
  }
  return set;
}

/* ---------- recorrência ---------- */
function occurrences(date, rule, count, limite) {
  const out = [date];
  if (rule === "none" || !count || count < 2) return out;
  for (let i = 1; i < count; i++) {
    const next = rule === "weekly" ? addDays(out[i - 1], 7) : rule === "biweekly" ? addDays(out[i - 1], 14) : addMonths(out[i - 1], 1);
    if (limite && next > limite) break;
    out.push(next);
  }
  return out;
}

/* ---------- .ics ---------- */
function icsFor(turnos, unit) {
  const st = (d, t) => d.replace(/-/g, "") + "T" + t.replace(":", "") + "00";
  const esc = (s) => String(s || "").replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Escala//PT-BR//", "CALSCALE:GREGORIAN"];
  for (const t of turnos) {
    const e = escalaDe(t), tipo = byId(DB.types, e?.typeId);
    const who = (t.peopleIds || []).map((p) => byId(DB.people, p)?.name).filter(Boolean).join(", ");
    lines.push("BEGIN:VEVENT", `UID:${t.id}@escala`, `DTSTAMP:${st(today(), "00:00")}`,
      `DTSTART:${st(t.date, t.start)}`, `DTEND:${st(t.date, t.end)}`,
      `SUMMARY:${esc((e?.name || "Escala") + (tipo ? " · " + tipo.name : ""))}`,
      `LOCATION:${esc(nomeLugar(t) || unit?.name || "")}`,
      `DESCRIPTION:${esc((who ? "Equipe: " + who : "") + (t.notes ? "\n" + t.notes : ""))}`, "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
function download(name, text, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type: type + ";charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ---------- convite compactado ---------- */
function baseUrl() {
  try {
    const u = new URL(location.href);
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    u.hash = ""; u.search = "";
    return u.toString();
  } catch (e) { return ""; }
}

/* ---------- migração do modelo antigo ---------- */
function acharOuCriarLugar(unitId, nome) {
  const n = String(nome || "").trim();
  if (!n) return "";
  const achou = DB.places.find((p) => p.unitId === unitId && p.name.toLowerCase() === n.toLowerCase());
  if (achou) return achou.id;
  const novo = { id: uid("l_"), unitId, name: n, detail: "" };
  DB.places.push(novo);
  return novo.id;
}
function migrarEventos(unitId, eventos) {
  const grupos = new Map();
  for (const ev of eventos) {
    const chave = (ev.typeId || "sem") + "|" + (ev.date || today()).slice(0, 7);
    if (!grupos.has(chave)) grupos.set(chave, []);
    grupos.get(chave).push(ev);
  }
  for (const [chave, evs] of grupos) {
    const [typeId, ym] = chave.split("|");
    const tipo = byId(DB.types, typeId);
    const datas = evs.map((e) => e.date).sort();
    const m = Number(ym.split("-")[1]);
    const escala = {
      id: uid("s_"), unitId, typeId: tipo ? typeId : (typesOf(unitId)[0]?.id || ""),
      name: `${tipo ? tipo.name : "Escala"} · ${MO[m - 1] || ""}`.trim(),
      from: datas[0], to: datas[datas.length - 1],
      image: evs.find((e) => e.image)?.image || "", notes: "", createdAt: Date.now(),
    };
    DB.escalas.push(escala);
    for (const ev of evs) {
      DB.turnos.push({
        id: ev.id || uid("h_"), unitId, escalaId: escala.id, date: ev.date, start: ev.start, end: ev.end,
        placeId: acharOuCriarLugar(unitId, ev.location), peopleIds: ev.peopleIds || [],
        notes: ev.notes || "", status: ev.status || "confirmed",
        groupId: ev.groupId || null, createdAt: ev.createdAt || Date.now(),
      });
    }
  }
}
function migrarBanco() {
  DB.places = DB.places || [];
  DB.groups = DB.groups || [];
  DB.escalas = DB.escalas || [];
  DB.turnos = DB.turnos || [];
  /* pessoa: grupo único (groupId) virou lista (groupIds) */
  for (const p of DB.people) {
    if (p.groupId !== undefined) { if (p.groupId && !(p.groupIds || []).includes(p.groupId)) p.groupIds = [...(p.groupIds || []), p.groupId]; delete p.groupId; }
  }
  if ((DB.v || 1) >= 2) return false;
  for (const t of DB.types) {
    if (t.place && !t.placeId) { t.placeId = acharOuCriarLugar(t.unitId, t.place); delete t.place; }
  }
  const antigos = DB.events || [];
  for (const u of DB.units) migrarEventos(u.id, antigos.filter((e) => e.unitId === u.id));
  delete DB.events;
  DB.v = 2;
  return antigos.length > 0;
}

/* impede que uma sessão aponte para unidade que não é da conta */
function sanearSessao() {
  const s = DB.session; if (!s) return;
  if (s.role !== "master" || !s.masterId) return;
  const u = byId(DB.units, s.unitId);
  if (u && u.masterId !== s.masterId && !(u.editors || []).includes(s.masterId)) s.unitId = (unitsOf(s.masterId)[0] || {}).id || null;
}

/* troca o código de convite: invalida os convites antigos */
async function trocarCodigo(u) {
  if (!(await confirmSheet("Trocar o código de convite?",
    "Os convites antigos param de funcionar e todo mundo vai precisar do código novo. Use isso quando alguém sair da equipe.",
    "Trocar código", true))) return;
  const antigo = u.code;
  u.code = newCode();
  if (Cloud.on && u.cloud && Cloud.user) {
    try {
      const { doc, setDoc, deleteDoc, getDoc } = Cloud.fb;
      for (let i = 0; i < 6; i++) {
        const ref = doc(Cloud.db, "codes", u.code);
        const snap = await getDoc(ref);
        if (!snap.exists()) { await setDoc(ref, { unitId: u.id, masterId: Cloud.user.uid }); break; }
        u.code = newCode();
      }
      try { await deleteDoc(doc(Cloud.db, "codes", antigo)); } catch (e) { }
      await Cloud.pushUnit(u);
    } catch (e) { toast(authError(e), "bad", 6000); }
  }
  save(); render();
  toast("Código novo: " + u.code, "good", 6000);
}

/* ---------- sessão ---------- */
const S = {
  get master() { return DB.session?.role === "master" ? byId(DB.masters, DB.session.masterId) : null; },
  get unit() { return byId(DB.units, DB.session?.unitId) || null; },
  get isMaster() { return DB.session?.role === "master"; },
  get person() { return byId(DB.people, DB.session?.personId) || null; },
  set(patch) { DB.session = { ...(DB.session || {}), ...patch }; save(); },
  end() {
    DB.session = null; save();
    if (Cloud.on) { Cloud.signOutAll().catch(() => { }); }
    Router.go("/", true);
  },
};

/* ---------- demonstração ---------- */
function seedDemo() {
  const m = { id: uid("m_"), name: "Equipe demo", email: "demo@escala.app", pw: "", salt: "", demo: true, createdAt: Date.now() };
  DB.masters.push(m);
  const u = { id: uid("u_"), masterId: m.id, code: newCode(), name: "Igreja Universal — Sede", place: "Rua das Acácias, 120", color: "#0F5A50", allowOverlap: false, crossCheck: true, createdAt: Date.now() };
  DB.units.push(u);

  const L = [["Templo — palco", "Ao lado do púlpito"], ["Templo — nave", "Área central"], ["Entrada principal", "Portão da rua"], ["Sala 2 — infantil", "Primeiro andar"], ["Cabine técnica", "Fundos do templo"]]
    .map(([name, detail]) => ({ id: uid("l_"), unitId: u.id, name, detail }));
  DB.places.push(...L);

  const T = [
    ["Louvor", "#6B4FD8", 0, 120, "bolt"], ["Fotografia", "#2F5DE0", 1, 120, "image"],
    ["Escolinha", "#C68A00", 3, 90, "people"], ["Recepção", "#12876B", 2, 120, "users"],
    ["Sonoplastia", "#C63A57", 4, 150, "clock"],
  ].map(([name, color, li, dur, icon]) => ({ id: uid("t_"), unitId: u.id, name, color, placeId: L[li].id, dur, icon, img: "", emoji: "" }));
  DB.types.push(...T);

  const nomes = ["Ana Beatriz", "Carlos Mendes", "Débora Lima", "Eduardo Rocha", "Fernanda Alves", "Gabriel Souza", "Helena Dias", "Igor Nascimento", "Júlia Prado", "Marcos Vinícius"];
  const P = nomes.map((n, i) => ({ id: uid("p_"), unitId: u.id, name: n, role: ["Voluntário", "Líder", "Voluntário", "Aprendiz"][i % 4], phone: "", email: "", color: GLASS[i % GLASS.length], photo: "", createdAt: Date.now() }));
  DB.people.push(...P);

  const G = ["Louvor e som", "Apoio"].map((name) => ({ id: uid("g_"), unitId: u.id, name, createdAt: Date.now() }));
  DB.groups.push(...G);
  [T[0], T[4]].forEach((t) => { t.groupId = G[0].id; });
  [T[2], T[3]].forEach((t) => { t.groupId = G[1].id; });
  [0, 1, 3, 5, 9].forEach((i) => { P[i].groupIds = [G[0].id]; });
  [2, 6, 7, 8].forEach((i) => { P[i].groupIds = [G[1].id]; });
  P[1].groupIds.push(G[1].id); /* Carlos serve nos dois grupos */

  const mesAtual = today().slice(0, 7);
  const [Y, M] = mesAtual.split("-").map(Number);
  const ultimo = new Date(Y, M, 0).getDate();
  const mkEscala = (ti, nome) => {
    const e = { id: uid("s_"), unitId: u.id, typeId: T[ti].id, name: nome, from: `${mesAtual}-01`, to: `${mesAtual}-${pad(ultimo)}`, image: "", notes: "", createdAt: Date.now() };
    DB.escalas.push(e); return e;
  };
  const mkTurno = (e, dOff, start, end, li, pes) => DB.turnos.push({
    id: uid("h_"), unitId: u.id, escalaId: e.id, date: addDays(today(), dOff), start, end,
    placeId: L[li].id, peopleIds: pes.map((i) => P[i].id), notes: "", status: "confirmed", createdAt: Date.now(),
  });

  const eF = mkEscala(1, "Fotografia · " + MO[M - 1]);
  mkTurno(eF, 1, "09:00", "11:00", 1, [4]);
  mkTurno(eF, 8, "09:00", "11:00", 1, [4, 0]);
  mkTurno(eF, 15, "19:00", "21:00", 0, [9]);

  const eL = mkEscala(0, "Louvor · " + MO[M - 1]);
  mkTurno(eL, 0, "19:00", "21:00", 0, [0, 3, 5]);
  mkTurno(eL, 3, "20:00", "22:00", 0, [0, 3, 5, 1]);
  mkTurno(eL, 7, "19:00", "21:00", 0, [1, 5]);

  const eR = mkEscala(3, "Recepção · " + MO[M - 1]);
  mkTurno(eR, 1, "09:00", "11:00", 2, [2, 6]);
  mkTurno(eR, 8, "09:00", "11:00", 2, [6]);

  const eE = mkEscala(2, "Escolinha · " + MO[M - 1]);
  mkTurno(eE, 1, "09:00", "10:30", 3, [8, 7]);

  const eS = mkEscala(4, "Sonoplastia · " + MO[M - 1]);
  mkTurno(eS, 1, "18:00", "20:30", 4, [9]);

  return u;
}
