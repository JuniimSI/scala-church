/* ============================================================
   Casca do app + páginas de leitura
   ============================================================ */
const TABS_MASTER = [["escalas", "Escalas", "tag"], ["agenda", "Agenda", "agenda"], ["calendar", "Calendário", "calendar"], ["people", "Pessoas", "people"], ["settings", "Ajustes", "cog"]];
/* convidado: só as próprias escalas, o calendário (leitura) e um Ajustes enxuto */
const TABS_VIEWER = [["mine", "Minhas", "users"], ["calendar", "Calendário", "calendar"], ["settings", "Ajustes", "cog"]];
const VIEWER_OK = TABS_VIEWER.map((t) => t[0]);
let UI = { tab: "agenda", filterType: "all", filterPerson: "all", day: today(), month: today().slice(0, 7), q: "", escalaId: null };

function navHtml(tab) {
  const tabs = S.isMaster ? TABS_MASTER : TABS_VIEWER;
  return `<nav class="nav">${tabs.map(([k, label, ic]) => `<a href="#/app/${k}" ${k === tab ? 'aria-current="page"' : ""}>${svg(ic)}<span>${label}</span></a>`).join("")}</nav>`;
}

function viewApp(tab, param) {
  const u = S.unit;
  if (!u) return viewWelcome();
  if (!S.isMaster && !VIEWER_OK.includes(tab)) tab = "mine";
  UI.tab = tab;
  const canEdit = S.isMaster && !u.shared;
  let corpo;
  if (tab === "escala") { UI.escalaId = param; corpo = pageEscalaDetalhe(u, param); }
  else corpo = ({ escalas: pageEscalas, agenda: pageAgenda, calendar: pageCalendar, people: pagePeople, settings: pageSettings, mine: pageMine }[tab] || pageAgenda)(u);
  const navTab = tab === "escala" ? "escalas" : tab;
  return `<div class="shell">
    <aside class="side">
      <div class="mark"><i>${svg("bolt", "ico s")}</i> Escala <span class="tnum" style="font-size:11px;font-weight:600;color:var(--muted);align-self:flex-end;margin-bottom:2px">v${APP_VERSION}</span></div>
      <button class="unitpill" id="uswitch" style="width:100%;margin-bottom:10px">
        <span class="sig" style="background:${h(u.color)}">${h(initials(u.name))}</span>
        <b>${h(u.name)}</b>${svg("down", "ico s")}</button>
      ${canEdit ? `<button class="btn pri block" id="newtop" style="margin-bottom:10px">${svg("plus")} Nova escala</button>` : ""}
      ${S.isMaster ? `<button class="btn block" id="searchdesk" style="margin-bottom:14px;justify-content:flex-start">${svg("search")} Buscar<span style="flex:1"></span><kbd style="font-size:11px;color:var(--muted);font-family:inherit">/</kbd></button>` : `<div style="height:6px"></div>`}
      ${navHtml(navTab)}
      <div style="flex:1"></div>
      <button class="li" id="acct" style="border:0;border-radius:var(--r2);background:var(--surface-2)">
        <span class="av" style="background:var(--ink);width:32px;height:32px;font-size:12px">${h(initials(S.isMaster ? S.master?.name : S.person?.name || u.name))}</span>
        <span class="t"><b style="font-size:14px">${h(S.isMaster ? S.master?.name || "Organizador" : S.person?.name || "Convidado")}</b><small>${S.isMaster ? "Organizador" : "Só leitura"}</small></span>
      </button>
    </aside>
    <div class="colwrap">
      <header class="topbar mobonly">
        <button class="unitpill" id="uswitch2"><span class="sig" style="background:${h(u.color)}">${h(initials(u.name))}</span><b>${h(u.name)}</b>${svg("down", "ico s")}</button>
        <div class="grow"></div>
        ${S.isMaster ? `<button class="icobtn" id="searchbtn" aria-label="Buscar">${svg("search")}</button>` : ""}
        <button class="icobtn" id="acct2" aria-label="Conta">${svg("cog")}</button>
      </header>
      <main id="main">${corpo}</main>
      ${navHtml(navTab)}
      ${canEdit && tab === "escalas" ? `<button class="fab mobonly" id="fab">${svg("plus")} Escala</button>` : ""}
      ${canEdit && tab === "escala" ? `<button class="fab mobonly" id="fabh">${svg("plus")} Horário</button>` : ""}
    </div>
  </div>`;
}

function bindApp() {
  const u = S.unit;
  $("#fab") && ($("#fab").onclick = () => editEscala(null));
  $("#fabh") && ($("#fabh").onclick = () => editTurno(UI.escalaId, null));
  $("#newtop") && ($("#newtop").onclick = () => editEscala(null));
  $("#uswitch") && ($("#uswitch").onclick = unitSwitcher);
  $("#uswitch2") && ($("#uswitch2").onclick = unitSwitcher);
  $("#acct") && ($("#acct").onclick = () => Router.go("/app/settings"));
  $("#acct2") && ($("#acct2").onclick = () => Router.go("/app/settings"));
  $("#searchbtn") && ($("#searchbtn").onclick = searchSheet);
  $("#searchdesk") && ($("#searchdesk").onclick = searchSheet);
  const onScroll = () => { const t = $(".topbar"); if (t) t.classList.toggle("scrolled", window.scrollY > 6); };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  ({ escalas: bindEscalas, escala: bindEscalaDetalhe, agenda: bindAgenda, calendar: bindCalendar, people: bindPeople, settings: bindSettings, mine: bindMine }[UI.tab] || bindAgenda)(u);
}

/* ---------- componentes ---------- */
function turnoCard(t, { semEscala } = {}) {
  const e = escalaDe(t), tipo = byId(DB.types, e?.typeId);
  const c = tipo?.color || "var(--brand)";
  const ppl = (t.peopleIds || []).map((p) => byId(DB.people, p)).filter(Boolean);
  const show = ppl.slice(0, 4);
  const lugar = nomeLugar(t);
  return `<button class="card" data-tu="${t.id}" style="--c:${h(c)}">
    <span class="bar"></span>
    ${e?.image ? `<span class="thumb photo" style="background-image:url(${h(e.image)})"></span>` : `<span class="thumb">${typeGlyph(tipo, 24)}</span>`}
    <span class="body">
      <span class="tline"><span class="time tnum">${h(t.start)}–${h(t.end)}</span>${!semEscala && tipo ? `<span class="chip">${h(tipo.name)}</span>` : ""}${semEscala && t.status === "tentative" ? `<span class="chip" style="--c:var(--warn)">a confirmar</span>` : ""}</span>
      <h3>${h(semEscala ? (lugar || "Horário") : (e?.name || "Escala"))}</h3>
      ${!semEscala && lugar ? `<span class="meta">${svg("pin", "ico s")}<span>${h(lugar)}</span></span>` : ""}
      ${semEscala && t.notes ? `<span class="meta">${svg("info", "ico s")}<span>${h(t.notes)}</span></span>` : ""}
      <span class="faces">
        ${show.map((p) => `<span class="face" style="background:${h(p.color)}${p.photo ? `;background-image:url(${h(p.photo)})` : ""}" title="${h(p.name)}">${p.photo ? "" : h(initials(p.name))}</span>`).join("")}
        ${ppl.length > 4 ? `<span class="face more">+${ppl.length - 4}</span>` : ""}
        ${!ppl.length ? `<span style="font-size:12.5px;color:var(--muted)">Ninguém escalado</span>` : ""}
      </span>
    </span>
  </button>`;
}

function groupByDay(list) {
  const map = new Map();
  for (const t of list) { if (!map.has(t.date)) map.set(t.date, []); map.get(t.date).push(t); }
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([d, ts]) => [d, ts.sort((a, b) => mins(a.start) - mins(b.start))]);
}
function dayHead(d) {
  const dt = parseYmd(d), rel = relDay(d);
  return `<div class="dayhead ${d === today() ? "today" : ""}"><span class="dnum tnum">${dt.getDate()}</span>
    <span class="dtxt">${WD3[dt.getDay()]} · ${MO[dt.getMonth()].slice(0, 3)}${rel ? " · " + rel : ""}</span></div>`;
}
function typeFilters(u) {
  const ts = typesOf(u.id), ppl = peopleOf(u.id);
  if (UI.filterType !== "all" && !byId(DB.types, UI.filterType)) UI.filterType = "all";
  if (UI.filterPerson !== "all" && !byId(DB.people, UI.filterPerson)) UI.filterPerson = "all";
  if (ts.length < 2 && !ppl.length) return "";
  const tipos = ts.length < 2 ? "" : `<button class="filt" data-ft="all" aria-pressed="${UI.filterType === "all"}">Tudo</button>
    ${ts.map((t) => `<button class="filt" data-ft="${t.id}" aria-pressed="${UI.filterType === t.id}" style="${UI.filterType === t.id ? `background:${h(t.color)};border-color:transparent;color:#fff` : ""}">${h(t.name)}</button>`).join("")}`;
  const pessoas = ppl.map((p) => {
    const on = UI.filterPerson === p.id;
    return `<button class="fperson" data-fp="${p.id}" aria-pressed="${on}" title="${h(p.name)}" aria-label="${h(p.name)}"
      style="flex:none;width:34px;height:34px;border-radius:50%;border:2px solid ${on ? "var(--ink)" : "transparent"};padding:0;display:grid;place-items:center;font-size:10px;letter-spacing:-.2px;font-weight:700;color:#fff;cursor:pointer;background:${h(p.color)}${p.photo ? `;background-size:cover;background-position:center;background-image:url(${h(p.photo)})` : ""};opacity:${UI.filterPerson === "all" || on ? 1 : 0.45}">${p.photo ? "" : h(initials(p.name))}</button>`;
  }).join("");
  return `<div class="scroller">${tipos}${tipos && pessoas ? `<span style="flex:none;width:1px;background:var(--line);margin:4px 3px"></span>` : ""}${pessoas}</div>`;
}
function bindFilters() {
  $$("[data-ft]").forEach((b) => b.onclick = () => { UI.filterType = b.dataset.ft; render(); });
  $$("[data-fp]").forEach((b) => b.onclick = () => { UI.filterPerson = UI.filterPerson === b.dataset.fp ? "all" : b.dataset.fp; render(); });
}
function applyFilter(list) {
  let l = list;
  if (UI.filterType !== "all") l = l.filter((t) => escalaDe(t)?.typeId === UI.filterType);
  if (UI.filterPerson !== "all") l = l.filter((t) => (t.peopleIds || []).includes(UI.filterPerson));
  if (UI.q) {
    const q = UI.q.toLowerCase();
    l = l.filter((t) => ((escalaDe(t)?.name || "") + " " + nomeLugar(t) + " " + (t.peopleIds || []).map((p) => byId(DB.people, p)?.name).join(" ")).toLowerCase().includes(q));
  }
  return l;
}
function emptyState(title, text, action, icon = "agenda") {
  return `<div class="empty"><div class="glyph">${svg(icon)}</div><h3>${h(title)}</h3><p>${h(text)}</p>
    ${action ? `<button class="btn pri" id="emptyact">${svg("plus")} ${h(action)}</button>` : ""}</div>`;
}
function bindCards() { $$("[data-tu]").forEach((b) => b.onclick = () => showTurno(b.dataset.tu)); }

/* ---------- Escalas (lista de containers) ---------- */
function pageEscalas(u) {
  const canEdit = S.isMaster && !u.shared;
  const todas = escalasOf(u.id).sort((a, b) => (b.from || "").localeCompare(a.from || ""));
  const ativas = todas.filter(escalaAtiva);
  const futuras = todas.filter((e) => e.from && e.from > today());
  const passadas = todas.filter((e) => e.to && e.to < today());
  const bloco = (titulo, lista) => !lista.length ? "" : `<div class="lb" style="font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);font-weight:700;margin:18px 2px 8px">${h(titulo)}</div>
    <div class="cards">${lista.map(escalaCard).join("")}</div>`;
  return `<div class="pagehead"><div><h2>Escalas</h2><div class="sub">${todas.length ? todas.length + (todas.length === 1 ? " escala nesta unidade" : " escalas nesta unidade") : "Nenhuma escala ainda"}</div></div>
    ${canEdit ? `<button class="btn sm pri deskonly" id="nova">${svg("plus", "ico s")} Nova</button>` : ""}</div>
  ${todas.length ? bloco("Em andamento", ativas) + bloco("Próximas", futuras) + bloco("Encerradas", passadas)
    : emptyState("Nenhuma escala ainda", "Uma escala reúne os horários de um tipo num período. Ex.: Fotografia de agosto.", canEdit ? "Criar escala" : "", "tag")}`;
}
function escalaCard(e) {
  const t = byId(DB.types, e.typeId);
  const ts = turnosDe(e.id);
  const pess = pessoasDaEscala(e.id);
  return `<button class="card" data-es="${e.id}" style="--c:${h(t?.color || "var(--brand)")}">
    <span class="bar"></span>
    ${e.image ? `<span class="thumb photo" style="background-image:url(${h(e.image)})"></span>` : `<span class="thumb">${typeGlyph(t, 24)}</span>`}
    <span class="body">
      <span class="tline">${t ? `<span class="chip">${h(t.name)}</span>` : ""}<span style="font-size:12.5px;color:var(--muted)">${h(periodoTexto(e))}</span></span>
      <h3>${h(e.name)}</h3>
      <span class="meta">${svg("clock", "ico s")}<span>${ts.length} ${ts.length === 1 ? "horário" : "horários"} · ${pess.length} ${pess.length === 1 ? "pessoa" : "pessoas"}</span></span>
    </span>
  </button>`;
}
function bindEscalas() {
  $$("[data-es]").forEach((b) => b.onclick = () => Router.go("/app/escala/" + b.dataset.es));
  $("#nova") && ($("#nova").onclick = () => editEscala(null));
  $("#emptyact") && ($("#emptyact").onclick = () => editEscala(null));
}

/* ---------- Detalhe de uma escala ---------- */
function pageEscalaDetalhe(u, id) {
  const e = byId(DB.escalas, id);
  if (!e) return emptyState("Escala não encontrada", "Ela pode ter sido apagada em outro aparelho.", "", "alert");
  const canEdit = S.isMaster && !u.shared;
  const t = byId(DB.types, e.typeId);
  const ts = turnosDe(e.id);
  const pess = pessoasDaEscala(e.id);
  const grupos = groupByDay(ts);
  const carga = pess.map((p) => ({ p, n: ts.filter((x) => (x.peopleIds || []).includes(p.id)).length })).sort((a, b) => b.n - a.n);
  return `<button class="btn ghost sm" id="voltar" style="margin:2px 0 6px -8px">${svg("left")} Escalas</button>
  ${e.image ? `<div style="height:120px;border-radius:var(--r3);background:url(${h(e.image)}) center/cover;margin-bottom:14px"></div>` : ""}
  <div class="pagehead"><div>
    <div style="display:flex;gap:8px;align-items:center;margin-bottom:6px">
      ${t ? `<span class="chip" style="--c:${h(t.color)};height:24px">${h(t.name)}</span>` : ""}
      <span style="font-size:12.5px;color:var(--muted)">${h(periodoTexto(e))}</span></div>
    <h2 style="font-size:26px">${h(e.name)}</h2></div>
    ${canEdit ? `<button class="btn sm" id="edesc">${svg("edit", "ico s")}<span class="deskonly">Editar</span></button>` : ""}</div>
  <div class="stats">
    <div class="stat"><b class="tnum">${ts.length}</b><small>horários</small></div>
    <div class="stat"><b class="tnum">${pess.length}</b><small>pessoas</small></div>
  </div>
  ${e.notes ? `<div class="notice" style="margin-bottom:16px">${svg("info")}<span style="white-space:pre-wrap">${h(e.notes)}</span></div>` : ""}
  ${canEdit ? `<button class="btn pri block deskonly" id="addh" style="margin-bottom:16px">${svg("plus")} Adicionar horário</button>` : ""}
  ${grupos.length ? grupos.map(([d, list]) => `<section class="daygroup">${dayHead(d)}<div class="cards">${list.map((x) => turnoCard(x, { semEscala: true })).join("")}</div></section>`).join("")
    : emptyState("Sem horários ainda", "Adicione o primeiro dia e horário desta escala.", canEdit ? "Adicionar horário" : "", "clock")}
  ${carga.length ? `<div class="divider"></div>
    <div class="lb" style="font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);font-weight:700;margin:0 2px 8px">Distribuição</div>
    <div class="list">${carga.map(({ p, n }) => `<div class="li"><span class="av" style="background:${h(p.color)}${p.photo ? `;background-image:url(${h(p.photo)})` : ""}">${p.photo ? "" : h(initials(p.name))}</span>
      <span class="t"><b>${h(p.name)}</b><small>${h(p.role || "")}</small></span>
      <span class="badge" style="${n > 4 ? "background:var(--warn-soft);color:var(--warn)" : "background:var(--brand-soft);color:var(--brand)"}">${n}×</span></div>`).join("")}</div>` : ""}
  <button class="btn block" id="icsesc" style="margin-top:16px">${svg("download")} Enviar esta escala para o calendário</button>`;
}
function bindEscalaDetalhe(u) {
  const id = UI.escalaId;
  $("#voltar") && ($("#voltar").onclick = () => Router.go("/app/escalas"));
  $("#edesc") && ($("#edesc").onclick = () => editEscala(id));
  $("#addh") && ($("#addh").onclick = () => editTurno(id, null));
  $("#emptyact") && ($("#emptyact").onclick = () => editTurno(id, null));
  $("#icsesc") && ($("#icsesc").onclick = () => {
    const e = byId(DB.escalas, id);
    download((e?.name || "escala").replace(/\W+/g, "-").toLowerCase() + ".ics", icsFor(turnosDe(id), u), "text/calendar");
  });
  bindCards();
}

/* ---------- Agenda (todos os horários, cronológico) ---------- */
function pageAgenda(u) {
  const all = applyFilter(turnosOf(u.id).filter((t) => t.date >= today()));
  const grupos = groupByDay(all).slice(0, 40);
  const semana = turnosOf(u.id).filter((t) => t.date >= today() && t.date < addDays(today(), 7));
  const me = S.person;
  const minhas = me ? semana.filter((t) => (t.peopleIds || []).includes(me.id)).length : null;
  return `<div class="pagehead"><div><h2>Agenda</h2><div class="sub">${all.length === 1 ? "1 horário daqui pra frente" : all.length + " horários daqui pra frente"}</div></div>
    <button class="btn sm deskonly" id="exp">${svg("download", "ico s")} Exportar</button></div>
  <div class="stats">
    <div class="stat"><b class="tnum">${semana.length}</b><small>nos 7 dias</small></div>
    <div class="stat"><b class="tnum">${escalasOf(u.id).filter(escalaAtiva).length}</b><small>escalas ativas</small></div>
    <div class="stat"><b class="tnum">${peopleOf(u.id).length}</b><small>pessoas</small></div>
    ${minhas !== null ? `<div class="stat"><b class="tnum" style="color:var(--brand)">${minhas}</b><small>suas</small></div>` : ""}
  </div>
  ${typeFilters(u)}
  ${grupos.length ? grupos.map(([d, list]) => `<section class="daygroup">${dayHead(d)}<div class="cards">${list.map((x) => turnoCard(x)).join("")}</div></section>`).join("")
    : emptyState("Nada marcado ainda", S.isMaster && !u.shared ? "Crie uma escala e adicione os horários dela." : "Quando o organizador publicar, aparece aqui.", S.isMaster && !u.shared ? "Criar escala" : "")}`;
}
function bindAgenda() {
  bindCards();
  bindFilters();
  $("#exp") && ($("#exp").onclick = () => exportSheet());
  $("#emptyact") && ($("#emptyact").onclick = () => editEscala(null));
}

/* ---------- Calendário + trilha do dia ---------- */
function pageCalendar(u) {
  const [Y, M] = UI.month.split("-").map(Number);
  const first = new Date(Y, M - 1, 1), start = new Date(first); start.setDate(1 - first.getDay());
  const ts = turnosOf(u.id);
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const s = ymd(d), out = d.getMonth() !== M - 1;
    const dd = applyFilter(ts.filter((t) => t.date === s));
    const dots = [...new Set(dd.map((t) => corDe(t)))].slice(0, 3);
    cells.push(`<button class="day ${out ? "out" : ""} ${s === today() ? "today" : ""} ${s === UI.day ? "sel" : ""}" data-d="${s}">
      <span class="tnum">${d.getDate()}</span><span class="dots">${dots.map((c) => `<i style="--c:${h(c)}"></i>`).join("")}</span></button>`);
  }
  const dia = applyFilter(ts.filter((t) => t.date === UI.day)).sort((a, b) => mins(a.start) - mins(b.start));
  const canEdit = S.isMaster && !u.shared;
  return `<div class="pagehead"><div><h2>Calendário</h2><div class="sub">Escolha um dia para ver a trilha de horários</div></div></div>
  ${typeFilters(u)}
  <div class="calwrap"><div class="cal">
    <div class="calhead">
      <button class="icobtn" data-mv="-1" aria-label="Mês anterior">${svg("left")}</button>
      <b>${MO[M - 1]} ${Y}</b>
      <button class="icobtn" data-mv="1" aria-label="Próximo mês">${svg("right")}</button>
      <button class="btn sm" data-mv="0">Hoje</button>
    </div>
    <div class="calgrid">${WD3.map((w) => `<div class="wd">${w}</div>`).join("")}${cells.join("")}</div>
  </div>
  <div class="dayside">
  <div class="pagehead" style="margin-top:0"><div><h2 style="font-size:22px">${h(fmtDay(UI.day))}</h2>
    <div class="sub">${dia.length ? dia.length + (dia.length === 1 ? " horário neste dia" : " horários neste dia") : "Dia livre"}</div></div></div>
  ${dia.length ? dayRail(dia) : `<div class="notice">${svg("info")}<span>Nenhum horário em ${h(fmtDay(UI.day))}.</span></div>`}
  ${!S.isMaster ? `<button class="btn block" id="icscal" style="margin-top:12px">${svg("download")} Exportar calendário (.ics)</button>` : ""}
  ${canEdit ? `<button class="btn pri block" id="addcal" style="margin-top:12px">${svg("plus")} Novo horário neste dia</button>
    ${dia.length ? `<div class="hint" style="margin-top:6px;text-align:center">Ou toque num espaço vazio da trilha para escolher a hora.</div>` : ""}` : ""}
  </div></div>`;
}
function dayRail(list) {
  const lo = Math.max(0, Math.min(...list.map((t) => mins(t.start))) - 60);
  const hi = Math.min(24 * 60, Math.max(...list.map((t) => mins(t.end))) + 60);
  const span = Math.max(120, hi - lo);
  const pplOf = (t) => (t.peopleIds || []).map((p) => byId(DB.people, p)).filter(Boolean);
  /* com gente escalada o painel precisa de espaço para título, horário e as bolinhas */
  const minH = (t) => (pplOf(t).length ? 74 : 38);
  const need = Math.max(0, ...list.filter((t) => pplOf(t).length).map((t) => (minH(t) + 4) / Math.max(1, mins(t.end) - mins(t.start))));
  const PX = clamp(Math.max(520 / span, Math.min(need, 1.3)), 0.55, 1.4);
  const y = (m) => (m - lo) * PX;
  const sorted = [...list].sort((a, b) => mins(a.start) - mins(b.start));
  const clusters = []; let cur = null;
  for (const t of sorted) {
    const s = mins(t.start), en = mins(t.end);
    const hgt = Math.max(minH(t), (en - s) * PX - 4);
    const ve = Math.max(en, s + (hgt + 4) / PX); // fim visual: painel curto não pode cobrir o seguinte
    if (!cur || s >= cur.end) { cur = { items: [], end: ve }; clusters.push(cur); }
    cur.end = Math.max(cur.end, ve);
    cur.items.push({ t, s, en, ve, hgt });
  }
  const placed = [];
  for (const cl of clusters) {
    const cols = [];
    for (const it of cl.items) {
      let ci = cols.findIndex((c) => c <= it.s);
      if (ci === -1) { ci = cols.length; cols.push(0); }
      cols[ci] = it.ve; it.ci = ci;
    }
    const n = Math.max(1, cols.length);
    for (const it of cl.items) placed.push({ ...it, n });
  }
  const hours = [];
  for (let m = Math.ceil(lo / 60) * 60; m <= hi; m += 60) hours.push(m);
  const now = new Date(); const nowM = now.getHours() * 60 + now.getMinutes();
  const showNow = UI.day === today() && nowM > lo && nowM < hi;
  const railH = Math.max(span * PX + 16, ...placed.map((p) => y(p.s) + p.hgt + 8));
  return `<div class="rail" data-lo="${lo}" data-px="${PX}" style="height:${railH}px">
    ${hours.map((m) => `<div class="hr" style="top:${y(m)}px"><b class="tnum">${hhmm(m)}</b></div>`).join("")}
    ${showNow ? `<div class="now" style="top:${y(nowM)}px"></div>` : ""}
    ${placed.map(({ t, s, hgt, ci, n }) => {
      const e = escalaDe(t);
      const tipo = e ? byId(DB.types, e.typeId) : null;
      const grupo = tipo?.groupId ? byId(DB.groups, tipo.groupId) : null;
      const ppl = pplOf(t);
      /* quantas bolinhas cabem na largura da coluna; o resto vira "+N" */
      const cap = [8, 4, 2][n - 1] || 1;
      const k = ppl.length > cap ? Math.max(1, cap - 1) : ppl.length;
      return `<button class="pane" data-tu="${t.id}" style="--c:${h(corDe(t))};top:${y(s)}px;height:${hgt}px;left:calc(52px + (100% - 60px) * ${(ci / n).toFixed(4)});width:calc((100% - 60px) / ${n} - 6px)">
        <b>${h(e?.name || "Horário")}${grupo ? ` (${h(grupo.name)})` : ""}</b><small class="tnum">${h(t.start)}–${h(t.end)}</small>
        ${ppl.length ? `<span class="pf">${ppl.slice(0, k).map((p) => `<span class="face" style="background:${h(p.color)}${p.photo ? `;background-image:url(${h(p.photo)})` : ""}" title="${h(p.name)}">${p.photo ? "" : h(initials(p.name))}</span>`).join("")}${ppl.length > k ? `<span class="face more">+${ppl.length - k}</span>` : ""}</span>` : ""}</button>`;
    }).join("")}
  </div>`;
}
function bindCalendar() {
  bindFilters();
  $$("[data-mv]").forEach((b) => b.onclick = () => {
    const n = +b.dataset.mv;
    UI.month = n === 0 ? today().slice(0, 7) : addMonths(UI.month + "-01", n).slice(0, 7);
    if (n === 0) UI.day = today();
    render();
  });
  $$("[data-d]").forEach((b) => b.onclick = () => { UI.day = b.dataset.d; UI.month = UI.day.slice(0, 7); render(); });
  $("#addcal") && ($("#addcal").onclick = () => novoTurnoNoDia(UI.day));
  $("#icscal") && ($("#icscal").onclick = () => download(`${S.unit.name.replace(/\W+/g, "-").toLowerCase()}.ics`, icsFor(turnosOf(S.unit.id), S.unit), "text/calendar"));
  const rail = $(".rail");
  if (rail && S.isMaster && !S.unit.shared) rail.addEventListener("click", (ev) => {
    if (ev.target.closest("[data-tu]")) return;
    const m = clamp(Math.round((+rail.dataset.lo + (ev.clientY - rail.getBoundingClientRect().top) / +rail.dataset.px) / 30) * 30, 0, 23 * 60 + 30);
    novoTurnoNoDia(UI.day, hhmm(m));
  });
  bindCards();
}

/* ---------- Minhas (convidado) ---------- */
function pageMine(u) {
  const me = S.person;
  if (!me) return `<div class="pagehead"><h2>Minhas escalas</h2></div>
    <div class="empty"><div class="glyph">${svg("users")}</div><h3>Diga quem você é</h3><p>Escolha seu nome e o app separa só os seus horários.</p>
    <button class="btn pri" id="pick">Escolher meu nome</button></div>`;
  const list = turnosOf(u.id).filter((t) => (t.peopleIds || []).includes(me.id) && t.date >= today());
  const grupos = groupByDay(list);
  const feitas = turnosOf(u.id).filter((t) => (t.peopleIds || []).includes(me.id) && t.date < today()).length;
  return `<div class="pagehead"><div><h2>Seus horários</h2><div class="sub">${h(me.name)} · ${list.length} pela frente · ${feitas} já feitos</div></div>
    <button class="btn sm" id="chg">Trocar</button></div>
  ${grupos.length ? grupos.map(([d, list2]) => `<section class="daygroup">${dayHead(d)}<div class="cards">${list2.map((x) => turnoCard(x)).join("")}</div></section>`).join("")
    : `<div class="empty"><div class="glyph">${svg("check")}</div><h3>Você está livre</h3><p>Nenhum horário no seu nome por enquanto.</p></div>`}
  ${list.length ? `<button class="btn block" id="ics" style="margin-top:8px">${svg("download")} Enviar para o meu calendário</button>` : ""}`;
}
function bindMine(u) {
  bindCards();
  $("#pick") && ($("#pick").onclick = () => Router.go("/who"));
  $("#chg") && ($("#chg").onclick = () => Router.go("/who"));
  $("#ics") && ($("#ics").onclick = () => {
    const me = S.person;
    download("minhas-escalas.ics", icsFor(turnosOf(u.id).filter((t) => (t.peopleIds || []).includes(me.id) && t.date >= today()), u), "text/calendar");
  });
}
