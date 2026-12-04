/* ============================================================
   Pessoas · Tipos · Lugares · Escalas · Horários
   ============================================================ */

/* ---------- Pessoas ---------- */
function pagePeople(u) {
  const ppl = peopleOf(u.id).sort((a, b) => a.name.localeCompare(b.name, "pt"));
  const de = today(), ate = addDays(today(), 30);
  const carga = (p) => turnosOf(u.id).filter((t) => t.date >= de && t.date <= ate && (t.peopleIds || []).includes(p.id)).length;
  const canEdit = S.isMaster && !u.shared;
  return `<div class="pagehead"><div><h2>Pessoas</h2><div class="sub">${ppl.length} cadastradas · carga dos próximos 30 dias</div></div>
    ${canEdit ? `<button class="btn sm pri deskonly" id="addp">${svg("plus", "ico s")} Pessoa</button>` : ""}</div>
  ${ppl.length ? `<div class="list">${ppl.map((p) => {
    const n = carga(p);
    return `<button class="li" data-per="${p.id}">
      <span class="av" style="background:${h(p.color)}${p.photo ? `;background-image:url(${h(p.photo)})` : ""}">${p.photo ? "" : h(initials(p.name))}</span>
      <span class="t"><b>${h(p.name)}</b><small>${h([p.role || "Sem função definida", nomesGrupos(p)].filter(Boolean).join(" · "))}</small></span>
      <span class="badge" style="${n === 0 ? "" : n > 6 ? "background:var(--warn-soft);color:var(--warn)" : "background:var(--brand-soft);color:var(--brand)"}">${n}×</span>
    </button>`;
  }).join("")}</div>` : emptyState("Nenhuma pessoa ainda", "Cadastre a equipe para poder escalar e checar conflitos.", canEdit ? "Cadastrar pessoa" : "", "people")}
  ${canEdit && ppl.length ? `<button class="btn block mobonly" id="addp2" style="margin-top:12px">${svg("plus")} Cadastrar pessoa</button>` : ""}`;
}
function bindPeople() {
  $("#addp") && ($("#addp").onclick = () => editPerson(null));
  $("#addp2") && ($("#addp2").onclick = () => editPerson(null));
  $("#emptyact") && ($("#emptyact").onclick = () => editPerson(null));
  $$("[data-per]").forEach((b) => b.onclick = () => personSheet(b.dataset.per));
}

function personSheet(id) {
  const p = byId(DB.people, id), u = S.unit;
  const next = turnosOf(u.id).filter((t) => t.date >= today() && (t.peopleIds || []).includes(p.id))
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)).slice(0, 8);
  sheet({
    title: p.name,
    body: `<div style="display:flex;gap:14px;align-items:center;margin-bottom:16px">
      <span class="av" style="width:56px;height:56px;font-size:20px;background:${h(p.color)}${p.photo ? `;background-image:url(${h(p.photo)})` : ""}">${p.photo ? "" : h(initials(p.name))}</span>
      <div><div style="font-weight:600;font-size:15px">${h([p.role || "Sem função definida", nomesGrupos(p)].filter(Boolean).join(" · "))}</div>
      <div style="color:var(--muted);font-size:13.5px">${h([p.phone, p.email].filter(Boolean).join(" · ") || "Sem contato cadastrado")}</div></div></div>
    <div class="lb" style="font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);font-weight:700;margin-bottom:8px">Próximos horários</div>
    ${next.length ? next.map((t) => `<div style="display:flex;gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid var(--line)">
        <span style="width:4px;height:34px;border-radius:3px;background:${h(corDe(t))}"></span>
        <div style="flex:1;min-width:0"><b style="font-size:14.5px;display:block">${h(escalaDe(t)?.name || "Horário")}</b>
        <small style="color:var(--muted)" class="tnum">${h(fmtDay(t.date))} · ${h(t.start)}–${h(t.end)}${nomeLugar(t) ? " · " + h(nomeLugar(t)) : ""}</small></div></div>`).join("")
        : `<p style="color:var(--muted);font-size:14px">Livre no momento.</p>`}`,
    foot: S.isMaster && !u.shared
      ? `<button class="btn dang" id="del">${svg("trash", "ico s")}</button><button class="btn pri" id="ed">Editar</button>`
      : `<button class="btn block" data-close>Fechar</button>`,
    onMount(el, close) {
      el.querySelector("#ed") && (el.querySelector("#ed").onclick = () => { close(); editPerson(p.id); });
      el.querySelector("#del") && (el.querySelector("#del").onclick = async () => {
        if (!(await confirmSheet("Remover " + p.name + "?", "A pessoa sai da lista e de todos os horários futuros.", "Remover", true))) return;
        DB.people = DB.people.filter((x) => x.id !== p.id);
        const tocados = DB.turnos.filter((t) => t.unitId === u.id && (t.peopleIds || []).includes(p.id));
        tocados.forEach((t) => { t.peopleIds = (t.peopleIds || []).filter((x) => x !== p.id); });
        save(); syncUnit(u); syncTurnos(tocados);
        close(); render(); toast("Pessoa removida.");
      });
    },
  });
}

function editPerson(id) {
  const u = S.unit, p = id ? byId(DB.people, id) : null;
  const c = p?.color || GLASS[peopleOf(u.id).length % GLASS.length];
  const grupos = groupsOf(u.id).sort((a, b) => a.name.localeCompare(b.name, "pt"));
  sheet({
    title: p ? "Editar pessoa" : "Nova pessoa",
    body: `<label class="field"><span class="lb">Nome</span><input class="inp" id="n" value="${h(p?.name || "")}" placeholder="Nome completo"></label>
      <label class="field"><span class="lb">Função na equipe</span><input class="inp" id="r" value="${h(p?.role || "")}" placeholder="Ex.: baterista, fotógrafo, professora"></label>
      <div class="field"><span class="lb">Grupos</span>
        <div class="picker" id="gps">${grupos.length ? grupos.map((g) => `<button class="pchip" data-g="${g.id}" aria-pressed="${(p?.groupIds || []).includes(g.id)}">${h(g.name)}</button>`).join("")
        : `<span class="hint">Nenhum grupo ainda. Crie em Ajustes › Grupos para separar as equipes (FJU, suporte, EVG…).</span>`}</div>
        ${grupos.length ? `<div class="hint">A pessoa pode estar em mais de um grupo, e aparece nos horários das escalas desses grupos.</div>` : ""}</div>
      <div class="row"><label class="field"><span class="lb">Telefone</span><input class="inp" id="t" value="${h(p?.phone || "")}" inputmode="tel" placeholder="(00) 00000-0000"></label>
      <label class="field"><span class="lb">E-mail</span><input class="inp" id="e" value="${h(p?.email || "")}" type="email" placeholder="opcional"></label></div>
      <div class="field"><span class="lb">Cor</span><div class="swatches">${GLASS.map((g) => `<button class="sw" style="background:${g}" data-c="${g}" aria-pressed="${g === c}" aria-label="Cor"></button>`).join("")}</div></div>
      <div class="field"><span class="lb">Foto</span><input type="file" accept="image/*" id="ph" class="inp" style="padding:11px 12px;height:auto"><div class="hint">Opcional. Reduzida e guardada no aparelho.</div></div>`,
    foot: `<button class="btn" data-close>Cancelar</button><button class="btn pri" id="ok">${p ? "Salvar" : "Cadastrar"}</button>`,
    onMount(el, close) {
      let color = c, photo = p?.photo || "", groupIds = [...(p?.groupIds || [])];
      el.querySelectorAll("[data-g]").forEach((b) => b.onclick = () => {
        const gid = b.dataset.g;
        groupIds = groupIds.includes(gid) ? groupIds.filter((x) => x !== gid) : [...groupIds, gid];
        b.setAttribute("aria-pressed", groupIds.includes(gid));
      });
      el.querySelectorAll("[data-c]").forEach((b) => b.onclick = () => { color = b.dataset.c; el.querySelectorAll("[data-c]").forEach((x) => x.setAttribute("aria-pressed", x === b)); });
      el.querySelector("#ph").onchange = async (ev) => { const f = ev.target.files[0]; if (f) { photo = await shrink(f, 200); toast("Foto pronta."); } };
      el.querySelector("#ok").onclick = () => {
        const name = el.querySelector("#n").value.trim();
        if (!name) return toast("Escreva o nome.", "bad");
        const data = { name, role: el.querySelector("#r").value.trim(), groupIds, phone: el.querySelector("#t").value.trim(), email: el.querySelector("#e").value.trim(), color, photo };
        if (p) Object.assign(p, data);
        else DB.people.push({ id: uid("p_"), unitId: u.id, createdAt: Date.now(), ...data });
        save(); syncUnit(u); close(); render(); toast(p ? "Pessoa atualizada." : "Pessoa cadastrada.", "good");
      };
    },
  });
}

async function shrink(file, max, mime = "image/jpeg") {
  const img = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(img.width, img.height));
  const cv = document.createElement("canvas"); cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
  cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
  return cv.toDataURL(mime, 0.72);
}

/* símbolo do tipo: imagem enviada > emoji > ícone padrão */
function typeGlyph(t, px = 20) {
  if (!t) return svg("tag");
  if (t.img) return `<img src="${h(t.img)}" alt="" style="width:${px}px;height:${px}px;object-fit:contain;display:block">`;
  if (t.emoji) return `<span style="font-size:${Math.round(px * 0.95)}px;line-height:1">${h(t.emoji)}</span>`;
  return svg(t.icon || "tag");
}

/* ---------- Lugares ---------- */
function placesSheet() {
  const u = S.unit, canEdit = S.isMaster && !u.shared;
  const lista = placesOf(u.id).sort((a, b) => a.name.localeCompare(b.name, "pt"));
  const uso = (l) => turnosOf(u.id).filter((t) => t.placeId === l.id).length;
  sheet({
    title: "Lugares",
    body: `<p style="color:var(--ink-2);margin:0 0 14px;line-height:1.55">Onde as escalas acontecem. Cadastre uma vez e escolha na hora de montar o horário.</p>
      ${lista.length ? `<div class="list">${lista.map((l) => `<button class="li" data-lg="${l.id}">${svg("pin")}
        <span class="t"><b>${h(l.name)}</b><small>${h(l.detail || "")}</small></span>
        <span class="badge">${uso(l)}×</span></button>`).join("")}</div>`
      : `<p class="hint">Nenhum lugar cadastrado ainda.</p>`}`,
    foot: canEdit ? `<button class="btn pri block" id="novo">${svg("plus")} Novo lugar</button>` : `<button class="btn block" data-close>Fechar</button>`,
    onMount(el, close) {
      el.querySelectorAll("[data-lg]").forEach((b) => b.onclick = () => { if (canEdit) { close(); editPlace(b.dataset.lg); } });
      el.querySelector("#novo") && (el.querySelector("#novo").onclick = () => { close(); editPlace(null); });
    },
  });
}
function editPlace(id, aoSalvar) {
  const u = S.unit, l = id ? byId(DB.places, id) : null;
  sheet({
    title: l ? "Editar lugar" : "Novo lugar",
    body: `<label class="field"><span class="lb">Nome</span><input class="inp" id="n" value="${h(l?.name || "")}" placeholder="Ex.: Templo — palco"></label>
      <label class="field"><span class="lb">Detalhe</span><input class="inp" id="d" value="${h(l?.detail || "")}" placeholder="Ex.: primeiro andar, ao lado do púlpito"><div class="hint">Opcional. Ajuda quem não conhece o espaço.</div></label>`,
    foot: `${l ? `<button class="btn dang" id="del">${svg("trash", "ico s")}</button>` : ""}<button class="btn" data-close>Cancelar</button><button class="btn pri" id="ok">${l ? "Salvar" : "Criar"}</button>`,
    onMount(el, close) {
      el.querySelector("#del") && (el.querySelector("#del").onclick = async () => {
        const n = turnosOf(u.id).filter((t) => t.placeId === l.id).length;
        if (!(await confirmSheet("Apagar " + l.name + "?", n ? `${n} ${n === 1 ? "horário usa" : "horários usam"} esse lugar e ${n === 1 ? "ficará" : "ficarão"} sem lugar definido.` : "Nenhum horário usa esse lugar.", "Apagar", true))) return;
        DB.places = DB.places.filter((x) => x.id !== l.id);
        const tocados = DB.turnos.filter((t) => t.placeId === l.id);
        tocados.forEach((t) => t.placeId = "");
        DB.types.forEach((t) => { if (t.placeId === l.id) t.placeId = ""; });
        save(); syncUnit(u); syncTurnos(tocados); close(); render(); toast("Lugar apagado.");
      });
      el.querySelector("#ok").onclick = () => {
        const name = el.querySelector("#n").value.trim();
        if (!name) return toast("Dê um nome ao lugar.", "bad");
        const detail = el.querySelector("#d").value.trim();
        let novo = l;
        if (l) Object.assign(l, { name, detail });
        else { novo = { id: uid("l_"), unitId: u.id, name, detail }; DB.places.push(novo); }
        save(); syncUnit(u); close();
        if (aoSalvar) aoSalvar(novo); else render();
        toast(l ? "Lugar atualizado." : "Lugar criado.", "good");
      };
    },
  });
}

/* ---------- Grupos ---------- */
const noGrupo = (p, gid) => (p.groupIds || []).includes(gid);
const nomesGrupos = (p) => (p.groupIds || []).map((id) => byId(DB.groups, id)?.name).filter(Boolean).join(", ");
function groupsSheet() {
  const u = S.unit, canEdit = S.isMaster && !u.shared;
  const lista = groupsOf(u.id).sort((a, b) => a.name.localeCompare(b.name, "pt"));
  const uso = (g) => peopleOf(u.id).filter((p) => noGrupo(p, g.id)).length;
  const tps = (g) => typesOf(u.id).filter((t) => t.groupId === g.id).length;
  sheet({
    title: "Grupos",
    body: `<p style="color:var(--ink-2);margin:0 0 14px;line-height:1.55">Equipes dentro da unidade — FJU, suporte, EVG… Cada pessoa pertence a um grupo, e cada tipo de escala pode ficar restrito a um grupo: nos horários, só aparecem as pessoas daquele grupo.</p>
      ${lista.length ? `<div class="list">${lista.map((g) => `<button class="li" data-gr="${g.id}">${svg("users")}
        <span class="t"><b>${h(g.name)}</b><small>${uso(g)} ${uso(g) === 1 ? "pessoa" : "pessoas"} · ${tps(g)} ${tps(g) === 1 ? "tipo" : "tipos"} de escala</small></span>
        ${svg("right")}</button>`).join("")}</div>`
      : `<p class="hint">Nenhum grupo cadastrado ainda.</p>`}`,
    foot: canEdit ? `<button class="btn pri block" id="novo">${svg("plus")} Novo grupo</button>` : `<button class="btn block" data-close>Fechar</button>`,
    onMount(el, close) {
      el.querySelectorAll("[data-gr]").forEach((b) => b.onclick = () => { if (canEdit) { close(); editGroup(b.dataset.gr); } });
      el.querySelector("#novo") && (el.querySelector("#novo").onclick = () => { close(); editGroup(null); });
    },
  });
}
function editGroup(id) {
  const u = S.unit, g = id ? byId(DB.groups, id) : null;
  sheet({
    title: g ? "Editar grupo" : "Novo grupo",
    body: `<label class="field"><span class="lb">Nome</span><input class="inp" id="n" value="${h(g?.name || "")}" placeholder="Ex.: FJU, suporte, EVG"></label>`,
    foot: `${g ? `<button class="btn dang" id="del">${svg("trash", "ico s")}</button>` : ""}<button class="btn" data-close>Cancelar</button><button class="btn pri" id="ok">${g ? "Salvar" : "Criar"}</button>`,
    onMount(el, close) {
      el.querySelector("#del") && (el.querySelector("#del").onclick = async () => {
        const np = peopleOf(u.id).filter((p) => noGrupo(p, g.id)).length;
        const nt = typesOf(u.id).filter((t) => t.groupId === g.id).length;
        if (!(await confirmSheet("Apagar o grupo " + g.name + "?",
          np || nt ? `${np} ${np === 1 ? "pessoa" : "pessoas"} e ${nt} ${nt === 1 ? "tipo ficam" : "tipos ficam"} sem esse grupo.` : "Nada usa esse grupo.",
          "Apagar", true))) return;
        DB.groups = DB.groups.filter((x) => x.id !== g.id);
        DB.people.forEach((p) => { if (p.groupIds) p.groupIds = p.groupIds.filter((x) => x !== g.id); });
        DB.types.forEach((t) => { if (t.groupId === g.id) t.groupId = ""; });
        save(); syncUnit(u); close(); render(); toast("Grupo apagado.");
      });
      el.querySelector("#ok").onclick = () => {
        const name = el.querySelector("#n").value.trim();
        if (!name) return toast("Dê um nome ao grupo.", "bad");
        if (g) g.name = name;
        else DB.groups.push({ id: uid("g_"), unitId: u.id, name, createdAt: Date.now() });
        save(); syncUnit(u); close(); render(); toast(g ? "Grupo atualizado." : "Grupo criado.", "good");
      };
    },
  });
}

/* ---------- Tipos ---------- */
function typesSheet() {
  const u = S.unit, canEdit = S.isMaster && !u.shared;
  const ts = typesOf(u.id);
  const uso = (t) => escalasOf(u.id).filter((e) => e.typeId === t.id).length;
  sheet({
    title: "Tipos de escala",
    body: `<p style="color:var(--ink-2);margin:0 0 14px;line-height:1.55">Louvor, fotografia, limpeza, plantão… o que a equipe precisar. Cada escala pertence a um tipo.</p>
      <div class="tiles">${ts.map((t) => `<button class="tile" data-ty="${t.id}" style="--c:${h(t.color)}">
        <span class="ic">${typeGlyph(t, 22)}</span><b>${h(t.name)}</b>
        <small>${uso(t)} ${uso(t) === 1 ? "escala" : "escalas"}${byId(DB.groups, t.groupId) ? " · " + h(byId(DB.groups, t.groupId).name) : ""}</small></button>`).join("")}
      ${canEdit ? `<button class="tile" id="addt" style="--c:var(--muted);border-style:dashed"><span class="ic" style="background:var(--surface-3);color:var(--ink-2)">${svg("plus")}</span><b>Novo tipo</b><small>Adicionar categoria</small></button>` : ""}</div>`,
    onMount(el, close) {
      el.querySelectorAll("[data-ty]").forEach((b) => b.onclick = () => { close(); editType(b.dataset.ty); });
      el.querySelector("#addt") && (el.querySelector("#addt").onclick = () => { close(); editType(null); });
    },
  });
}
const TYPE_ICONS = ["tag", "users", "image", "bolt", "home", "clock", "pin", "check", "cog", "people"];
function editType(id) {
  const u = S.unit, t = id ? byId(DB.types, id) : null;
  const ro = !S.isMaster || u.shared;
  let color = t?.color || GLASS[typesOf(u.id).length % GLASS.length], icon = t?.icon || "tag";
  const lugares = placesOf(u.id);
  const grupos = groupsOf(u.id).sort((a, b) => a.name.localeCompare(b.name, "pt"));
  sheet({
    title: t ? "Editar tipo" : "Novo tipo de escala",
    body: `<label class="field"><span class="lb">Nome</span><input class="inp" id="n" value="${h(t?.name || "")}" placeholder="Ex.: Fotografia" ${ro ? "disabled" : ""}></label>
      <div class="row">
      <label class="field"><span class="lb">Lugar padrão</span><select class="inp" id="lp" ${ro ? "disabled" : ""}>
        <option value="">Nenhum</option>
        ${lugares.map((l) => `<option value="${l.id}" ${l.id === t?.placeId ? "selected" : ""}>${h(l.name)}</option>`).join("")}</select></label>
      <label class="field"><span class="lb">Duração padrão (min)</span><input class="inp tnum" id="d" type="number" min="15" step="15" value="${t?.dur || 120}" ${ro ? "disabled" : ""}></label></div>
      <label class="field"><span class="lb">Grupo</span><select class="inp" id="gp" ${ro ? "disabled" : ""}>
        <option value="">Todos (sem grupo)</option>
        ${grupos.map((g) => `<option value="${g.id}" ${g.id === t?.groupId ? "selected" : ""}>${h(g.name)}</option>`).join("")}</select>
        <div class="hint">Nos horários das escalas deste tipo, só aparecem pessoas desse grupo.</div></label>
      <div class="field"><span class="lb">Cor</span><div class="swatches">${GLASS.map((g) => `<button class="sw" style="background:${g}" data-c="${g}" aria-pressed="${g === color}" aria-label="Cor" ${ro ? "disabled" : ""}></button>`).join("")}</div></div>
      <div class="field"><span class="lb">Símbolo</span>
        <div style="display:flex;gap:12px;align-items:center;margin-bottom:10px">
          <div id="gprev" style="width:52px;height:52px;border-radius:14px;background:${h(color)};color:#fff;display:grid;place-items:center;flex:none">${typeGlyph(t, 26)}</div>
          <div style="flex:1;min-width:0">
            <div class="hint" style="margin:0 0 6px">Um ícone pronto, um emoji, ou uma imagem sua.</div>
            <div style="display:flex;gap:8px">
              <input class="inp" id="emo" maxlength="4" placeholder="Emoji" value="${h(t?.emoji || "")}" style="width:88px;text-align:center;font-size:20px;height:40px" ${ro ? "disabled" : ""}>
              <label class="btn sm" style="flex:1;cursor:pointer">${svg("image", "ico s")} Imagem
                <input type="file" accept="image/*" id="gimg" hidden ${ro ? "disabled" : ""}></label>
              ${t?.img || t?.emoji ? `<button class="btn sm" id="gclr" ${ro ? "disabled" : ""} title="Voltar ao ícone">${svg("x", "ico s")}</button>` : ""}
            </div>
          </div>
        </div>
        <div class="swatches">${TYPE_ICONS.map((i) => `<button class="sw" data-i="${i}" aria-pressed="${i === icon}" style="background:var(--surface-2);display:grid;place-items:center;color:var(--ink-2)" ${ro ? "disabled" : ""}>${svg(i, "ico s")}</button>`).join("")}</div>
        <div class="hint">Imagem quadrada com fundo transparente fica melhor. É reduzida para 96 px.</div></div>`,
    foot: ro ? `<button class="btn block" data-close>Fechar</button>`
      : `${t ? `<button class="btn dang" id="del">${svg("trash", "ico s")}</button>` : ""}<button class="btn" data-close>Cancelar</button><button class="btn pri" id="ok">${t ? "Salvar" : "Criar"}</button>`,
    onMount(el, close) {
      if (ro) return;
      let img = t?.img || "", emoji = t?.emoji || "";
      const prev = () => { const g = el.querySelector("#gprev"); g.innerHTML = typeGlyph({ img, emoji, icon }, 26); g.style.background = color; };
      el.querySelectorAll("[data-c]").forEach((b) => b.onclick = () => { color = b.dataset.c; el.querySelectorAll("[data-c]").forEach((x) => x.setAttribute("aria-pressed", x === b)); prev(); });
      el.querySelectorAll("[data-i]").forEach((b) => b.onclick = () => {
        icon = b.dataset.i; img = ""; emoji = ""; el.querySelector("#emo").value = "";
        el.querySelectorAll("[data-i]").forEach((x) => x.setAttribute("aria-pressed", x === b)); prev();
      });
      el.querySelector("#emo").oninput = (e) => { emoji = e.target.value.trim(); if (emoji) img = ""; prev(); };
      el.querySelector("#gimg").onchange = async (e) => {
        const f = e.target.files[0]; if (!f) return;
        try { img = await shrink(f, 96, "image/png"); emoji = ""; el.querySelector("#emo").value = ""; prev(); toast("Imagem pronta."); }
        catch (x) { toast("Não consegui ler essa imagem.", "bad"); }
      };
      el.querySelector("#gclr") && (el.querySelector("#gclr").onclick = () => { img = ""; emoji = ""; el.querySelector("#emo").value = ""; prev(); });
      el.querySelector("#del") && (el.querySelector("#del").onclick = async () => {
        const n = escalasOf(u.id).filter((e) => e.typeId === t.id).length;
        if (!(await confirmSheet("Apagar o tipo " + t.name + "?", n ? `${n} ${n === 1 ? "escala usa" : "escalas usam"} esse tipo e ${n === 1 ? "ficará" : "ficarão"} sem categoria.` : "Nenhuma escala usa esse tipo.", "Apagar", true))) return;
        DB.types = DB.types.filter((x) => x.id !== t.id); save(); syncUnit(u); close(); render(); toast("Tipo apagado.");
      });
      el.querySelector("#ok").onclick = () => {
        const name = el.querySelector("#n").value.trim();
        if (!name) return toast("Dê um nome ao tipo.", "bad");
        const data = { name, placeId: el.querySelector("#lp").value, groupId: el.querySelector("#gp").value, dur: +el.querySelector("#d").value || 120, color, icon, img, emoji };
        if (t) Object.assign(t, data); else DB.types.push({ id: uid("t_"), unitId: u.id, ...data });
        save(); syncUnit(u); close(); render(); toast(t ? "Tipo atualizado." : "Tipo criado.", "good");
      };
    },
  });
}

/* ---------- Escala (container) ---------- */
function editEscala(id) {
  const u = S.unit;
  if (!S.isMaster || u.shared) return toast("Só o organizador edita escalas.", "bad");
  const e = id ? byId(DB.escalas, id) : null;
  const ts = typesOf(u.id);
  if (!ts.length) { toast("Crie um tipo de escala primeiro.", "bad"); return typesSheet(); }
  const [Y, M] = today().slice(0, 7).split("-").map(Number);
  const primeiro = `${today().slice(0, 7)}-01`, ultimo = `${today().slice(0, 7)}-${pad(new Date(Y, M, 0).getDate())}`;
  const d = {
    typeId: e?.typeId || ts[0].id, name: e?.name || "", from: e?.from || primeiro, to: e?.to || ultimo,
    image: e?.image || "", notes: e?.notes || "",
  };
  sheet({
    title: e ? "Editar escala" : "Nova escala", wide: true,
    body: `<p style="color:var(--ink-2);margin:0 0 16px;line-height:1.55">Uma escala reúne os horários de um tipo dentro de um período. Os dias e as pessoas você adiciona depois, um a um.</p>
      <label class="field"><span class="lb">Tipo</span><select class="inp" id="ty">${ts.map((t) => `<option value="${t.id}" ${t.id === d.typeId ? "selected" : ""}>${h(t.name)}</option>`).join("")}</select></label>
      <label class="field"><span class="lb">Nome da escala</span><input class="inp" id="nm" value="${h(d.name)}" placeholder="Ex.: Fotografia · ${h(MO[M - 1])}"><div class="hint">Deixe em branco para usar o tipo e o mês.</div></label>
      <div class="row"><label class="field"><span class="lb">De</span>${dateInp("f1", d.from)}</label>
        <label class="field"><span class="lb">Até</span>${dateInp("f2", d.to)}</label></div>
      <div class="field"><span class="lb">Imagem de capa</span>
        <div style="display:flex;gap:10px;align-items:center">
          <div id="prev" style="width:60px;height:60px;border-radius:var(--r2);background:var(--surface-3) ${d.image ? `url(${h(d.image)})` : ""};background-size:cover;background-position:center;flex:none;display:grid;place-items:center;color:var(--muted)">${d.image ? "" : svg("image")}</div>
          <input type="file" accept="image/*" id="im" class="inp" style="padding:11px 12px;height:auto">
          ${d.image ? `<button class="btn sm" id="rmimg">Remover</button>` : ""}</div></div>
      <label class="field"><span class="lb">Observações</span><textarea class="inp" id="nt" placeholder="Instruções gerais da escala">${h(d.notes)}</textarea></label>`,
    foot: `${e ? `<button class="btn dang" id="del">${svg("trash", "ico s")}</button>` : ""}<button class="btn" data-close>Cancelar</button><button class="btn pri" id="ok">${e ? "Salvar" : "Criar escala"}</button>`,
    onMount(el, close) {
      const g = (s) => el.querySelector(s);
      let image = d.image;
      g("#im").onchange = async (ev) => { const f = ev.target.files[0]; if (!f) return; image = await shrink(f, 700); g("#prev").style.backgroundImage = `url(${image})`; g("#prev").innerHTML = ""; };
      g("#rmimg") && (g("#rmimg").onclick = () => { image = ""; g("#prev").style.backgroundImage = "none"; g("#prev").innerHTML = svg("image"); });
      g("#del") && (g("#del").onclick = async () => {
        const n = turnosDe(e.id).length;
        if (!(await confirmSheet("Apagar " + e.name + "?", n ? `Os ${n} horários dentro dela também somem.` : "Ela não tem horários.", "Apagar", true))) return;
        const mortos = turnosDe(e.id);
        DB.turnos = DB.turnos.filter((t) => t.escalaId !== e.id);
        DB.escalas = DB.escalas.filter((x) => x.id !== e.id);
        save(); dropEscalaCloud(e, mortos); close(); Router.go("/app/escalas"); toast("Escala apagada.");
      });
      g("#ok").onclick = () => {
        const typeId = g("#ty").value, tipo = byId(DB.types, typeId);
        const from = g("#f1").value, to = g("#f2").value;
        if (from && to && to < from) return toast("A data final não pode ser antes da inicial.", "bad");
        const mes = from ? MO[parseYmd(from).getMonth()] : "";
        const name = g("#nm").value.trim() || `${tipo ? tipo.name : "Escala"}${mes ? " · " + mes : ""}`;
        const data = { typeId, name, from, to, image, notes: g("#nt").value.trim() };
        let alvo = e;
        if (e) Object.assign(e, data);
        else { alvo = { id: uid("s_"), unitId: u.id, createdAt: Date.now(), ...data }; DB.escalas.push(alvo); }
        save(); syncEscalas([alvo]); close();
        if (e) render(); else Router.go("/app/escala/" + alvo.id);
        toast(e ? "Escala salva." : "Escala criada. Agora adicione os horários.", "good");
      };
    },
  });
}

/* ---------- Horário (turno dentro de uma escala) ---------- */
function editTurno(escalaId, id, preset) {
  const u = S.unit;
  if (!S.isMaster || u.shared) return toast("Só o organizador edita horários.", "bad");
  const esc = byId(DB.escalas, escalaId);
  if (!esc) return toast("Escala não encontrada.", "bad");
  const t = id ? byId(DB.turnos, id) : null;
  const tipo = byId(DB.types, esc.typeId);
  const anteriores = turnosDe(escalaId);
  const ultimo = anteriores[anteriores.length - 1];
  const d = {
    id: t?.id || null,
    date: t?.date || preset?.date || (esc.from && esc.from > today() ? esc.from : today()),
    start: t?.start || preset?.start || ultimo?.start || "19:00",
    end: t?.end || (preset?.start ? hhmm(mins(preset.start) + (tipo?.dur || 120)) : ultimo?.end || hhmm(mins(ultimo?.start || "19:00") + (tipo?.dur || 120))),
    placeId: t?.placeId || ultimo?.placeId || tipo?.placeId || "",
    peopleIds: [...(t?.peopleIds || [])],
    notes: t?.notes || "", status: t?.status || "confirmed",
  };
  /* o grupo do tipo restringe quem pode servir; quem já está no horário continua visível para poder ser removido */
  const grupo = tipo?.groupId ? byId(DB.groups, tipo.groupId) : null;
  const ppl = peopleOf(u.id)
    .filter((p) => !grupo || noGrupo(p, grupo.id) || d.peopleIds.includes(p.id))
    .sort((a, b) => a.name.localeCompare(b.name, "pt"));
  const lugares = placesOf(u.id);

  sheet({
    title: t ? "Editar horário" : "Novo horário", wide: true,
    body: `<div class="notice" style="margin-bottom:14px">${typeGlyph(tipo, 18)}<span>Em <b>${h(esc.name)}</b>${esc.from ? ` · ${h(periodoTexto(esc))}` : ""}</span></div>
      <div id="cwrap"></div>
      <label class="field"><span class="lb">Dia</span>${dateInp("dt", d.date)}</label>
      <div class="row"><label class="field"><span class="lb">Início</span><input class="inp tnum" id="s1" type="time" value="${d.start}"></label>
        <label class="field"><span class="lb">Término</span><input class="inp tnum" id="s2" type="time" value="${d.end}"></label></div>
      <div class="field"><span class="lb">Lugar</span>
        <div style="display:flex;gap:8px">
          <select class="inp" id="lg" style="flex:1"><option value="">Sem lugar definido</option>
            ${lugares.map((l) => `<option value="${l.id}" ${l.id === d.placeId ? "selected" : ""}>${h(l.name)}</option>`).join("")}</select>
          <button class="btn sm" id="novolugar" title="Novo lugar">${svg("plus", "ico s")}</button></div></div>
      <div class="field"><span class="lb">Quem serve <span id="pc" style="text-transform:none;letter-spacing:0;color:var(--muted);font-weight:500"></span></span>
        <div class="picker" id="pk">${ppl.length ? ppl.map((p) => `<button class="pchip" data-p="${p.id}" aria-pressed="${d.peopleIds.includes(p.id)}">
          <span class="av" style="background:${h(p.color)}${p.photo ? `;background-image:url(${h(p.photo)})` : ""}">${p.photo ? "" : h(initials(p.name))}</span>${h(p.name)}</button>`).join("")
          : `<span class="hint">${grupo ? `Nenhuma pessoa no grupo ${h(grupo.name)}. Ajuste o grupo das pessoas em Pessoas.` : "Nenhuma pessoa cadastrada. Cadastre em Pessoas."}</span>`}</div>
        <div class="hint">${grupo ? `Mostrando só o grupo <b>${h(grupo.name)}</b>. ` : ""}Nomes em vermelho já estão ocupados nesse dia e horário, em qualquer escala da unidade.</div></div>
      <label class="field"><span class="lb">Situação</span><select class="inp" id="st"><option value="confirmed" ${d.status === "confirmed" ? "selected" : ""}>Confirmado</option><option value="tentative" ${d.status === "tentative" ? "selected" : ""}>A confirmar</option></select></label>
      <label class="field"><span class="lb">Observações</span><textarea class="inp" id="nt" placeholder="O que levar, ponto de encontro…">${h(d.notes)}</textarea></label>
      ${!t ? `<label class="field" style="display:flex;align-items:center;gap:10px;cursor:pointer">
        <input type="checkbox" id="rpt" style="width:22px;height:22px;accent-color:var(--brand)"><span class="lb" style="margin:0">Repetir este horário</span></label>
      <div id="rpf" style="display:none"><div class="row"><label class="field"><span class="lb">Frequência</span><select class="inp" id="rp"><option value="weekly">Toda semana</option><option value="biweekly">A cada 15 dias</option><option value="monthly">Todo mês</option></select></label>
        <label class="field"><span class="lb">Quantas vezes</span><input class="inp tnum" id="rc" type="number" min="1" max="52" value="4"></label></div>
        <div class="hint" style="margin-top:-6px">A repetição para no fim do período da escala.</div></div>` : ""}`,
    foot: `${t ? `<button class="btn dang" id="del">${svg("trash", "ico s")}</button>` : ""}<button class="btn" data-close>Cancelar</button><button class="btn pri" id="ok">${t ? "Salvar" : "Adicionar"}</button>`,
    onMount(el, close) {
      const g = (s) => el.querySelector(s);
      const read = () => {
        d.date = g("#dt").value; d.start = g("#s1").value; d.end = g("#s2").value;
        d.placeId = g("#lg").value; d.status = g("#st").value; d.notes = g("#nt").value.trim();
      };
      const refresh = () => {
        read();
        const busy = busySet(u.id, d);
        el.querySelectorAll("[data-p]").forEach((b) => {
          b.setAttribute("aria-pressed", d.peopleIds.includes(b.dataset.p));
          b.classList.toggle("busy", busy.has(b.dataset.p));
          const o = busy.get(b.dataset.p);
          b.title = o ? `Já está em “${escalaDe(o)?.name || "outra escala"}” (${o.start}–${o.end})` : "";
        });
        g("#pc").textContent = d.peopleIds.length ? `· ${d.peopleIds.length} ${d.peopleIds.length > 1 ? "escolhidas" : "escolhida"}` : "";
        const cf = findConflicts(u.id, d);
        g("#cwrap").innerHTML = cf.length ? `<div class="conflict stripes"><b>${svg("alert", "ico s")} Conflito de agenda</b><ul>${cf.map((c) => `<li><b style="color:var(--ink)">${h(byId(DB.people, c.personId)?.name)}</b> já está em <b style="color:var(--ink)">${h(escalaDe(c.turno)?.name || "outra escala")}</b>, das ${h(c.turno.start)} às ${h(c.turno.end)}.</li>`).join("")}</ul>
          ${u.allowOverlap ? `<div class="hint" style="color:var(--danger)">A unidade permite sobreposição — dá para salvar assim mesmo.</div>` : `<div class="hint" style="color:var(--danger)">Tire essas pessoas ou mude o horário para salvar.</div>`}</div>` : "";
        g("#ok").disabled = cf.length > 0 && !u.allowOverlap;
      };
      el.querySelectorAll("[data-p]").forEach((b) => b.onclick = () => {
        const pid = b.dataset.p;
        d.peopleIds = d.peopleIds.includes(pid) ? d.peopleIds.filter((x) => x !== pid) : [...d.peopleIds, pid];
        refresh();
      });
      ["#dt", "#s1", "#s2", "#lg"].forEach((s) => g(s).addEventListener("change", refresh));
      g("#rpt") && (g("#rpt").onchange = () => { g("#rpf").style.display = g("#rpt").checked ? "" : "none"; });
      g("#s1").addEventListener("change", () => { if (mins(g("#s2").value) <= mins(g("#s1").value)) g("#s2").value = hhmm(mins(g("#s1").value) + (tipo?.dur || 120)); refresh(); });
      g("#novolugar").onclick = () => {
        const atual = { ...d };
        close();
        editPlace(null, (novo) => { editTurno(escalaId, id); setTimeout(() => { const sel = $("#lg"); if (sel) { sel.value = novo.id; sel.dispatchEvent(new Event("change")); } }, 420); });
      };
      g("#del") && (g("#del").onclick = async () => {
        if (!(await confirmSheet("Apagar este horário?", "Ele some da agenda de todo mundo.", "Apagar", true))) return;
        DB.turnos = DB.turnos.filter((x) => x.id !== t.id); save(); dropTurno(t); close(); render(); toast("Horário apagado.");
      });
      g("#ok").onclick = () => {
        read();
        if (mins(d.end) <= mins(d.start)) return toast("O término precisa ser depois do início.", "bad");
        const rule = g("#rpt")?.checked ? g("#rp").value : "none", cnt = clamp(+(g("#rc")?.value || 1), 1, 52);
        const datas = occurrences(d.date, rule, cnt, esc.to || null);
        const pulados = [], escritos = [];
        const gid = rule === "none" ? null : uid("g_");
        for (const date of datas) {
          const draft = { ...d, date };
          if (!u.allowOverlap && findConflicts(u.id, draft).length) { pulados.push(date); continue; }
          if (t) { Object.assign(t, draft); escritos.push(t); }
          else {
            const novo = { ...draft, id: uid("h_"), unitId: u.id, escalaId, groupId: gid, createdAt: Date.now() };
            DB.turnos.push(novo); escritos.push(novo);
          }
        }
        /* o período da escala acompanha os horários */
        if (escritos.length) {
          const todas = turnosDe(escalaId).map((x) => x.date).sort();
          if (todas.length) {
            if (!esc.from || todas[0] < esc.from) esc.from = todas[0];
            if (!esc.to || todas[todas.length - 1] > esc.to) esc.to = todas[todas.length - 1];
            syncEscalas([esc]);
          }
        }
        save(); syncTurnos(escritos); close(); render();
        if (pulados.length) toast(`${escritos.length} adicionado(s). ${pulados.length} data(s) puladas por conflito: ${pulados.map((s) => s.slice(8) + "/" + s.slice(5, 7)).join(", ")}`, "bad", 6000);
        else toast(t ? "Horário salvo." : escritos.length > 1 ? `${escritos.length} horários adicionados.` : "Horário adicionado.", "good");
      };
      refresh();
    },
  });
}

/* ---------- Novo horário a partir do calendário ---------- */
function novoTurnoNoDia(date, start) {
  const u = S.unit;
  if (!S.isMaster || u.shared) return toast("Só o organizador edita horários.", "bad");
  const todas = escalasOf(u.id).filter((e) => !(e.to && e.to < today()));
  if (!todas.length) {
    if (escalasOf(u.id).length) return toast("Todas as escalas já terminaram. Crie uma nova escala.", "bad", 5000);
    toast("Crie uma escala primeiro.", "bad"); return editEscala(null);
  }
  const preset = { date, start };
  if (todas.length === 1) return editTurno(todas[0].id, null, preset);
  const cobre = (e) => (!e.from || e.from <= date) && (!e.to || e.to >= date);
  const ord = [...todas].sort((a, b) => cobre(b) - cobre(a) || (b.from || "").localeCompare(a.from || ""));
  sheet({
    title: "Horário em " + fmtDay(date),
    body: `<p style="color:var(--ink-2);margin:0 0 14px;line-height:1.55">Escolha em qual escala este horário entra.${start ? ` Ele começa às <b class="tnum">${h(start)}</b> — dá para ajustar depois.` : ""}</p>
      <div class="list">${ord.map((e) => {
        const tp = byId(DB.types, e.typeId);
        return `<button class="li" data-es="${e.id}">
          <span class="av" style="background:${h(tp?.color || "var(--brand)")}">${typeGlyph(tp, 18)}</span>
          <span class="t"><b>${h(e.name)}</b><small>${h(periodoTexto(e))}${cobre(e) ? "" : " · fora do período"}</small></span>
          ${svg("right", "ico s")}</button>`;
      }).join("")}</div>`,
    onMount(el, close) {
      el.querySelectorAll("[data-es]").forEach((b) => b.onclick = () => { close(); editTurno(b.dataset.es, null, preset); });
    },
  });
}

/* ---------- Detalhe de um horário ---------- */
function showTurno(id) {
  const t = byId(DB.turnos, id); if (!t) return;
  const u = S.unit, esc = escalaDe(t), tipo = byId(DB.types, esc?.typeId);
  const ppl = (t.peopleIds || []).map((p) => byId(DB.people, p)).filter(Boolean);
  const me = S.person, lugar = lugarDe(t);
  const canEdit = S.isMaster && !u.shared;
  sheet({
    title: esc?.name || "Horário",
    body: `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">
        ${tipo ? `<span class="chip" style="--c:${h(tipo.color)};height:26px">${h(tipo.name)}</span>` : ""}
        ${t.status === "tentative" ? `<span class="chip" style="--c:var(--warn);height:26px">A confirmar</span>` : ""}</div>
      <div class="list" style="margin-bottom:14px">
        <div class="li">${svg("calendar")}<span class="t"><b style="font-weight:500">${h(fmtDay(t.date))}</b></span></div>
        <div class="li">${svg("clock")}<span class="t"><b style="font-weight:500" class="tnum">${h(t.start)} às ${h(t.end)}</b></span></div>
        ${lugar ? `<div class="li">${svg("pin")}<span class="t"><b style="font-weight:500">${h(lugar.name)}</b><small>${h(lugar.detail || "")}</small></span></div>` : ""}
      </div>
      <div class="lb" style="font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);font-weight:700;margin-bottom:8px">Equipe (${ppl.length})</div>
      ${ppl.length ? `<div class="picker" style="margin-bottom:14px">${ppl.map((p) => `<span class="pchip" style="${me && p.id === me.id ? "background:var(--brand);color:var(--on-brand);border-color:transparent" : ""}">
        <span class="av" style="background:${h(p.color)}${p.photo ? `;background-image:url(${h(p.photo)})` : ""}">${p.photo ? "" : h(initials(p.name))}</span>${h(p.name)}</span>`).join("")}</div>`
      : `<p style="color:var(--muted);font-size:14px">Ninguém escalado ainda.</p>`}
      ${t.notes ? `<div class="notice" style="margin-bottom:6px">${svg("info")}<span style="white-space:pre-wrap">${h(t.notes)}</span></div>` : ""}`,
    foot: canEdit
      ? `<button class="btn sm" id="ics" title="Baixar .ics">${svg("download", "ico s")}<span class="deskonly">Calendário</span></button><button class="btn sm" id="wa" title="Compartilhar">${svg("share", "ico s")}<span class="deskonly">Compartilhar</span></button><button class="btn pri" id="ed" style="flex:2">Editar</button>`
      : S.isMaster ? `<button class="btn" id="ics">${svg("download", "ico s")} Calendário</button><button class="btn pri" id="wa">${svg("share", "ico s")} Compartilhar</button>`
      : `<button class="btn pri block" id="ics">${svg("download", "ico s")} Adicionar ao meu calendário</button>`,
    onMount(el, close) {
      el.querySelector("#ed") && (el.querySelector("#ed").onclick = () => { close(); editTurno(t.escalaId, t.id); });
      el.querySelector("#ics").onclick = () => download((esc?.name || "horario").replace(/\W+/g, "-").toLowerCase() + ".ics", icsFor([t], u), "text/calendar");
      el.querySelector("#wa") && (el.querySelector("#wa").onclick = async () => {
        const txt = `${esc?.name || "Escala"}\n${fmtDay(t.date)} · ${t.start}–${t.end}${lugar ? "\n" + lugar.name : ""}\nEquipe: ${ppl.map((p) => p.name).join(", ") || "a definir"}`;
        if (navigator.share) { try { await navigator.share({ title: esc?.name || "Escala", text: txt }); return; } catch (x) { } }
        await navigator.clipboard.writeText(txt); toast("Copiado.", "good");
      });
    },
  });
}

/* ---------- Trocar de unidade ---------- */
function unitSwitcher() {
  const m = S.master;
  const list = m ? unitsOf(m.id) : DB.units.filter((u) => u.shared);
  sheet({
    title: "Unidades",
    body: `<div class="list">${list.map((u) => `<button class="li" data-u="${u.id}">
        <span class="av" style="background:${h(u.color)}">${h(initials(u.name))}</span>
        <span class="t"><b>${h(u.name)}</b><small class="tnum">${h(u.code)} · ${escalasOf(u.id).length} escalas</small></span>
        ${u.id === S.unit?.id ? svg("check") : ""}</button>`).join("")}</div>
      ${m ? `<button class="btn block" id="nu" style="margin-top:12px">${svg("plus")} Nova unidade</button>` : ""}`,
    onMount(el, close) {
      el.querySelectorAll("[data-u]").forEach((b) => b.onclick = () => { S.set({ unitId: b.dataset.u }); close(); Router.go("/app/escalas"); });
      el.querySelector("#nu") && (el.querySelector("#nu").onclick = () => { close(); newUnit(); });
    },
  });
}
function newUnit() {
  sheet({
    title: "Nova unidade",
    body: `<p style="color:var(--ink-2);margin:0 0 14px;line-height:1.55">Cada unidade tem o próprio código, as próprias pessoas, lugares e escalas.</p>
      <label class="field"><span class="lb">Nome</span><input class="inp" id="n" placeholder="Ex.: Congregação Centro"></label>
      <label class="field"><span class="lb">Endereço</span><input class="inp" id="p" placeholder="opcional"></label>`,
    foot: `<button class="btn" data-close>Cancelar</button><button class="btn pri" id="ok">Criar</button>`,
    onMount(el, close) {
      el.querySelector("#ok").onclick = () => {
        const n = el.querySelector("#n").value.trim(); if (!n) return toast("Dê um nome à unidade.", "bad");
        const u = { id: uid("u_"), masterId: S.master.id, code: newCode(), name: n, place: el.querySelector("#p").value.trim(), color: "#0F5A50", allowOverlap: false, crossCheck: true, cloud: Cloud.on, createdAt: Date.now() };
        DB.units.push(u);
        DB.types.push({ id: uid("t_"), unitId: u.id, name: "Geral", color: GLASS[0], placeId: "", dur: 120, icon: "tag", img: "", emoji: "" });
        S.set({ unitId: u.id }); save(); close(); Router.go("/app/escalas");
        if (Cloud.on) Cloud.createUnit(u).then(() => { Cloud.watch(u.id); render(); }).catch((err) => toast("O servidor recusou a criação: " + authError(err), "bad", 6000));
        toast("Unidade criada.", "good");
      };
    },
  });
}

/* ---------- Busca ---------- */
function searchSheet() {
  sheet({
    title: "Buscar",
    body: `<label class="field"><input class="inp" id="q" value="${h(UI.q)}" placeholder="Escala, lugar ou pessoa" autofocus></label><div id="res"></div>`,
    onMount(el, close) {
      const q = el.querySelector("#q"), res = el.querySelector("#res");
      const run = () => {
        const term = q.value.trim().toLowerCase();
        if (!term) { res.innerHTML = `<p class="hint">Digite para buscar nesta unidade.</p>`; return; }
        const escs = escalasOf(S.unit.id).filter((e) => e.name.toLowerCase().includes(term)).slice(0, 6);
        const list = turnosOf(S.unit.id).filter((t) =>
          ((escalaDe(t)?.name || "") + " " + nomeLugar(t) + " " + (t.peopleIds || []).map((p) => byId(DB.people, p)?.name).join(" ")).toLowerCase().includes(term)).slice(0, 25);
        res.innerHTML = (escs.length ? `<div class="lb" style="font-size:12px;text-transform:uppercase;color:var(--muted);font-weight:700;margin:6px 2px 8px">Escalas</div>
            <div class="cards" style="gap:8px">${escs.map(escalaCard).join("")}</div>` : "")
          + (list.length ? `<div class="lb" style="font-size:12px;text-transform:uppercase;color:var(--muted);font-weight:700;margin:14px 2px 8px">Horários</div>
            <div class="cards" style="gap:8px">${list.map((t) => turnoCard(t)).join("")}</div>` : "")
          + (!escs.length && !list.length ? `<p class="hint">Nada encontrado.</p>` : "");
        res.querySelectorAll("[data-tu]").forEach((b) => b.onclick = () => { close(); showTurno(b.dataset.tu); });
        res.querySelectorAll("[data-es]").forEach((b) => b.onclick = () => { close(); Router.go("/app/escala/" + b.dataset.es); });
      };
      q.addEventListener("input", run); run(); q.focus();
    },
  });
}
