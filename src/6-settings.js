/* ============================================================
   Ajustes · Convite · Backup · PWA
   ============================================================ */
let deferredPrompt = null;
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredPrompt = e; const b = $("#install"); if (b) b.hidden = false; });

function pageSettings(u) {
  const isM = S.isMaster && !u.shared;
  const own = isM && isUnitOwner(u);
  const th = DB.prefs?.theme || "auto";
  return `<div class="pagehead"><div><h2>Ajustes</h2><div class="sub">${h(u.name)}</div></div></div>

  ${isM && !own ? `<div class="notice" style="margin-bottom:16px">${svg("users")}<span>Você é <b>mantenedor</b> desta unidade${u.masterName ? ` — o organizador é <b>${h(u.masterName)}</b>` : ""}. Você edita tudo, menos os códigos e a exclusão da unidade.</span></div>` : ""}

  ${isM ? `<div class="lb" style="font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);font-weight:700;margin:0 2px 8px">Código de convite</div>
  <div class="codebox"><span class="k tnum">${h(u.code)}</span>
    <button class="btn sm" id="cpc">${svg("copy", "ico s")} Copiar</button></div>
  <p class="hint" style="margin:8px 2px 14px">${u.cloud
      ? "Quem digitar este código em qualquer celular vê a escala atualizada, em modo leitura. Não precisa criar conta."
      : "Quem digitar este código vê a escala em modo leitura, de qualquer celular. Não precisa criar conta."}</p>
  <button class="btn pri block" id="inv">${svg("share")} Enviar convite da unidade</button>
  <div class="divider"></div>` : `<div class="notice" style="margin-bottom:18px">${svg("info")}<span>Você está vendo <b>${h(u.name)}</b> em modo leitura, pelo código ${h(u.code)}.${S.person ? ` Identificado como <b>${h(S.person.name)}</b>.` : ""}</span></div>
  <button class="btn block" id="who" style="margin-bottom:10px">${svg("users")} ${S.person ? "Trocar quem sou eu" : "Dizer quem eu sou"}</button>
`}

  ${u.cloud && !EMBED && !DB.session?.demo ? `<div class="lb" style="font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);font-weight:700;margin:0 2px 8px">Avisos</div>
  <div class="list" style="margin-bottom:18px">
    <label class="li" style="cursor:pointer">${svg("bell")}<span class="t"><b>Receber avisos neste aparelho</b><small>${Push.suportado() ? "Lembrete no dia em que você serve e recados da equipe" : Push.faltaInstalar() ? "No iPhone, primeiro toque em Compartilhar › Adicionar à Tela de Início" : "Este navegador não tem notificações"}</small></span>
      <input type="checkbox" id="pushon" ${Push.ligado(u) ? "checked" : ""} ${Push.suportado() ? "" : "disabled"} style="width:22px;height:22px;accent-color:var(--brand)"></label>
    ${S.isMaster && Push.ligado(u) && peopleOf(u.id).length ? `<button class="li" id="who">${svg("users")}<span class="t"><b>${Push.pessoa(u) ? "Lembretes de " + h(Push.pessoa(u).name) : "Dizer quem eu sou na equipe"}</b><small>${Push.pessoa(u) ? "Toque para trocar" : "Sem isso, os lembretes do dia não chegam para você"}</small></span>${svg("right")}</button>` : ""}
    ${isM ? `<button class="li" id="aviso">${svg("share")}<span class="t"><b>Enviar aviso</b><small>Para todos ou só para quem serve em uma escala</small></span>${svg("right")}</button>` : ""}
  </div>` : ""}

  ${S.isMaster ? `<div class="lb" style="font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);font-weight:700;margin:0 2px 8px">Cadastros</div>
  <div class="list" style="margin-bottom:18px">
    <button class="li" id="gtipos">${svg("tag")}<span class="t"><b>Tipos de escala</b><small>${typesOf(u.id).length} ${typesOf(u.id).length === 1 ? "tipo" : "tipos"} · louvor, fotografia…</small></span>${svg("right")}</button>
    <button class="li" id="glugares">${svg("pin")}<span class="t"><b>Lugares</b><small>${placesOf(u.id).length} ${placesOf(u.id).length === 1 ? "lugar" : "lugares"} · onde as escalas acontecem</small></span>${svg("right")}</button>
    <button class="li" id="ggrupos">${svg("users")}<span class="t"><b>Grupos</b><small>${groupsOf(u.id).length} ${groupsOf(u.id).length === 1 ? "grupo" : "grupos"} · FJU, suporte, EVG…</small></span>${svg("right")}</button>
    <button class="li" id="gpessoas">${svg("people")}<span class="t"><b>Pessoas</b><small>${peopleOf(u.id).length} cadastradas</small></span>${svg("right")}</button>
  </div>` : ""}

  ${isM ? `<div class="lb" style="font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);font-weight:700;margin:0 2px 8px">Unidade</div>
  <div class="list" style="margin-bottom:18px">
    <button class="li" id="uedit"><span class="t"><b>Nome e endereço</b><small>${h(u.place || "sem endereço")}</small></span>${svg("right")}</button>
    <label class="li" style="cursor:pointer"><span class="t"><b>Permitir sobreposição</b><small>Deixa escalar a mesma pessoa em dois lugares no mesmo horário</small></span>
      <input type="checkbox" id="ov" ${u.allowOverlap ? "checked" : ""} style="width:22px;height:22px;accent-color:var(--brand)"></label>
    <label class="li" style="cursor:pointer"><span class="t"><b>Checar conflitos entre unidades</b><small>Considera também as suas outras unidades</small></span>
      <input type="checkbox" id="cc" ${u.crossCheck !== false ? "checked" : ""} style="width:22px;height:22px;accent-color:var(--brand)"></label>
    ${own ? `<button class="li" id="rot">${svg("key")}<span class="t"><b>Trocar o código de convite</b><small>Invalida os convites antigos</small></span>${svg("right")}</button>` : ""}
    ${Cloud.on && !u.cloud ? `<button class="li" id="pub">${svg("share")}<span class="t"><b>Enviar esta unidade ao servidor</b><small>Ela foi criada antes da conexão e ainda não subiu</small></span>${svg("right")}</button>` : ""}
  </div>` : ""}

  ${own && u.cloud && Cloud.on ? `<div class="lb" style="font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);font-weight:700;margin:0 2px 8px">Mantenedores</div>
  <div class="list" style="margin-bottom:18px">
    ${(u.editors || []).map((id) => {
    const nome = (u.editorNames || {})[id] || "Mantenedor";
    return `<div class="li"><span class="av" style="width:32px;height:32px;font-size:12px;background:${h(colorFor(id))}">${h(initials(nome))}</span>
      <span class="t"><b>${h(nome)}</b><small>edita tudo nesta unidade</small></span>
      <button class="btn sm" data-rme="${h(id)}" data-rmn="${h(nome)}" title="Remover">${svg("trash", "ico s")}</button></div>`;
  }).join("")}
    <button class="li" id="addm">${svg("plus")}<span class="t"><b>Convidar mantenedor</b><small>Outra pessoa com conta própria que edita junto</small></span>${svg("right")}</button>
  </div>` : ""}

  ${S.isMaster && S.master ? `<div class="lb" style="font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);font-weight:700;margin:0 2px 8px">Conta</div>
  <div class="list" style="margin-bottom:18px">
    <div class="li"><span class="av" style="width:32px;height:32px;font-size:12px;background:var(--ink)">${h(initials(S.master.name))}</span>
      <span class="t"><b>${h(S.master.name)}</b><small>${h(S.master.email)}</small></span></div>
    <button class="li" id="chpw">${svg("key")}<span class="t"><b>Trocar minha senha</b><small>Pede a senha atual</small></span>${svg("right")}</button>
    ${Cloud.on && !DB.session?.demo && Cloud.user && !Cloud.user.isAnonymous ? `<button class="li" id="joinm">${svg("key")}<span class="t"><b>Tenho um código de mantenedor</b><small>Entrar como mantenedor na unidade de outra pessoa</small></span>${svg("right")}</button>` : ""}
  </div>` : ""}

  <div class="lb" style="font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);font-weight:700;margin:0 2px 8px">Aparência</div>
  <div class="segs" style="margin-bottom:18px">
    ${[["auto", "Automático"], ["light", "Claro"], ["dark", "Escuro"]].map(([k, l]) => `<button data-th="${k}" aria-pressed="${th === k}">${l}</button>`).join("")}
  </div>

  <div class="lb" style="font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);font-weight:700;margin:0 2px 8px">App e dados</div>
  <div class="list" style="margin-bottom:18px">
    <button class="li" id="install" ${matchMedia("(display-mode: standalone)").matches || EMBED ? "hidden" : ""}>${svg("install")}<span class="t"><b>Instalar no aparelho</b><small>Abre em tela cheia, funciona offline</small></span></button>
    <button class="li" id="expics">${svg("calendar")}<span class="t"><b>Exportar para calendário</b><small>Arquivo .ics desta unidade</small></span></button>
    ${S.isMaster ? `<button class="li" id="expall">${svg("download")}<span class="t"><b>Exportar backup</b><small>Arquivo .json com tudo</small></span></button>
    <button class="li" id="impall">${svg("share")}<span class="t"><b>Restaurar backup</b><small>Substitui os dados deste aparelho</small></span></button>
    <button class="li" id="prt">${svg("agenda")}<span class="t"><b>Imprimir a agenda</b><small>Versão limpa em papel ou PDF</small></span></button>` : ""}
    ${isM ? `<button class="li" id="embed">${svg("copy")}<span class="t"><b>Incorporar em outro site</b><small>Código do iframe</small></span></button>` : ""}
  </div>

  <button class="btn dang block" id="out">${svg("logout")} ${S.isMaster ? "Sair da conta" : "Sair desta unidade"}</button>
  <p class="hint" style="text-align:center;margin-top:16px;line-height:1.6">Escala v${APP_VERSION} · ${DB.session?.demo
      ? "modo demonstração — nada aqui é salvo"
      : Cloud.on
        ? "sincronizado" + (Cloud.cfg?.projectId ? " · " + h(Cloud.cfg.projectId) : "")
        : "sem conexão com o servidor agora — mostrando a última versão salva"}</p>`;
}

function bindSettings(u) {
  $("#cpc") && ($("#cpc").onclick = async () => { await navigator.clipboard.writeText(u.code); toast("Código copiado.", "good"); });
  $("#aviso") && ($("#aviso").onclick = () => avisoSheet(u));
  $("#pushon") && ($("#pushon").onchange = async (e) => {
    const c = e.target, liga = c.checked; c.disabled = true;
    try { await (liga ? Push.ligar(u) : Push.desligar(u)); render(); toast(!liga ? "Avisos desligados." : Push.pessoa(u) ? "Avisos ligados neste aparelho." : "Avisos ligados. Agora diga quem você é, para receber o lembrete no seu dia.", "good", 5000); }
    catch (x) { c.checked = !liga; toast(x.message, "bad", 6000); }
    c.disabled = false;
  });
  $("#rot") && ($("#rot").onclick = () => trocarCodigo(u));
  $("#chpw") && ($("#chpw").onclick = trocarSenha);
  $("#gtipos") && ($("#gtipos").onclick = typesSheet);
  $("#glugares") && ($("#glugares").onclick = placesSheet);
  $("#ggrupos") && ($("#ggrupos").onclick = groupsSheet);
  $("#gpessoas") && ($("#gpessoas").onclick = () => Router.go("/app/people"));
  $("#pub") && ($("#pub").onclick = async () => {
    if (!(await confirmSheet("Publicar " + u.name + "?", "Pessoas, tipos e escalas vão para o Firestore. A partir daí o código funciona em qualquer celular.", "Publicar"))) return;
    try {
      u.masterId = Cloud.user.uid; u.cloud = true; u.shared = false;
      await Cloud.createUnit(u);
      await Cloud.pushEscalas(escalasOf(u.id));
      await Cloud.pushTurnos(turnosOf(u.id));
      Cloud.watch(u.id); save(); render();
      toast("Unidade publicada. Código: " + u.code, "good", 6000);
    } catch (e) { toast(authError(e), "bad", 6000); }
  });
  $("#inv") && ($("#inv").onclick = () => inviteSheet(u));
  $("#addm") && ($("#addm").onclick = () => inviteEditorSheet(u));
  $("#joinm") && ($("#joinm").onclick = joinEditorSheet);
  $$("[data-rme]").forEach((b) => b.onclick = async () => {
    const uid = b.dataset.rme, nome = b.dataset.rmn || "esta pessoa";
    if (!(await confirmSheet(`Remover ${nome}?`, "Ela volta a poder apenas ler pelo código de convite comum.", "Remover", true))) return;
    try {
      await Cloud.removeEditor(u, uid);
      u.editors = (u.editors || []).filter((x) => x !== uid);
      if (u.editorNames) delete u.editorNames[uid];
      save(); render(); toast("Mantenedor removido.", "good");
    } catch (e) { toast(authError(e), "bad", 6000); }
  });
  $("#who") && ($("#who").onclick = () => Router.go("/who"));
  $("#uedit") && ($("#uedit").onclick = () => editUnit(u));
  $("#ov") && ($("#ov").onchange = (e) => { u.allowOverlap = e.target.checked; save(); syncUnit(u); toast(u.allowOverlap ? "Sobreposição liberada." : "Conflitos voltam a bloquear."); });
  $("#cc") && ($("#cc").onchange = (e) => { u.crossCheck = e.target.checked; save(); syncUnit(u); });
  $$("[data-th]").forEach((b) => b.onclick = () => { DB.prefs.theme = b.dataset.th; save(); applyTheme(); render(); });
  $("#install") && ($("#install").onclick = async () => { if (!deferredPrompt) return toast("No iPhone: toque em Compartilhar › Adicionar à Tela de Início."); deferredPrompt.prompt(); deferredPrompt = null; });
  $("#expall") && ($("#expall").onclick = () => download(`escala-backup-${today()}.json`, JSON.stringify(DB), "application/json"));
  $("#impall") && ($("#impall").onclick = () => {
    const i = document.createElement("input"); i.type = "file"; i.accept = ".json,application/json";
    i.onchange = async () => {
      const f = i.files[0]; if (!f) return;
      if (!(await confirmSheet("Restaurar backup?", "Os dados atuais deste aparelho serão substituídos.", "Restaurar", true))) return;
      try { DB = JSON.parse(await f.text()); await saveNow(); toast("Backup restaurado.", "good"); Router.go("/", true); }
      catch (e) { toast("Arquivo inválido.", "bad"); }
    };
    i.click();
  });
  $("#expics") && ($("#expics").onclick = () => download(`${u.name.replace(/\W+/g, "-").toLowerCase()}.ics`, icsFor(turnosOf(u.id), u), "text/calendar"));
  $("#prt") && ($("#prt").onclick = () => { Router.go("/app/agenda"); setTimeout(() => print(), 300); });
  $("#embed") && ($("#embed").onclick = () => embedSheet(u));
  $("#out") && ($("#out").onclick = async () => {
    if (!(await confirmSheet("Sair?", S.isMaster ? "Você volta para a tela inicial. Os dados continuam guardados aqui." : "Você volta para a tela do código.", "Sair"))) return;
    for (const x of DB.units) if (Push.ligado(x)) await Push.desligar(x).catch(() => { });
    S.end();
  });
}

function editUnit(u) {
  sheet({
    title: "Unidade",
    body: `<label class="field"><span class="lb">Nome</span><input class="inp" id="n" value="${h(u.name)}"></label>
      <label class="field"><span class="lb">Endereço</span><input class="inp" id="p" value="${h(u.place || "")}"></label>
      <div class="field"><span class="lb">Cor</span><div class="swatches">${["#0F5A50", ...GLASS].map((g) => `<button class="sw" style="background:${g}" data-c="${g}" aria-pressed="${g === u.color}"></button>`).join("")}</div></div>`,
    foot: `${isUnitOwner(u) ? `<button class="btn dang" id="del">${svg("trash", "ico s")}</button>` : ""}<button class="btn" data-close>Cancelar</button><button class="btn pri" id="ok">Salvar</button>`,
    onMount(el, close) {
      let color = u.color;
      el.querySelectorAll("[data-c]").forEach((b) => b.onclick = () => { color = b.dataset.c; el.querySelectorAll("[data-c]").forEach((x) => x.setAttribute("aria-pressed", x === b)); });
      el.querySelector("#ok").onclick = () => { u.name = el.querySelector("#n").value.trim() || u.name; u.place = el.querySelector("#p").value.trim(); u.color = color; save(); syncUnit(u); close(); render(); toast("Unidade salva.", "good"); };
      el.querySelector("#del") && (el.querySelector("#del").onclick = async () => {
        if (!(await confirmSheet("Apagar " + u.name + "?", "Apaga pessoas, tipos e escalas desta unidade" + (u.cloud ? ", inclusive na nuvem" : "") + ". Não dá para desfazer.", "Apagar tudo", true))) return;
        if (u.cloud) { try { await Cloud.dropUnit(u); } catch (e) { } }
        DB.units = DB.units.filter((x) => x.id !== u.id);
        DB.people = DB.people.filter((x) => x.unitId !== u.id);
        DB.types = DB.types.filter((x) => x.unitId !== u.id);
        DB.groups = DB.groups.filter((x) => x.unitId !== u.id);
        DB.places = DB.places.filter((x) => x.unitId !== u.id);
        DB.escalas = DB.escalas.filter((x) => x.unitId !== u.id);
        DB.turnos = DB.turnos.filter((x) => x.unitId !== u.id);
        const other = S.master ? unitsOf(S.master.id)[0] : null;
        S.set({ unitId: other?.id || null }); save(); close();
        other ? render() : Router.go("/", true);
      });
    },
  });
}

/* ---------- Convite ---------- */
function inviteSheet(u) {
  const base = baseUrl();
  const link = base ? `${base}#/join?c=${u.code}` : "";
  const texto = `Você foi convidado para a escala de ${u.name}.\n\nCódigo: ${u.code}` +
    (link ? `\n\nAbra: ${link}` : "");
  sheet({
    title: "Convidar a equipe",
    body: `<p style="color:var(--ink-2);margin:0 0 16px;line-height:1.55">Quem receber o código vê a escala em qualquer celular, sempre atualizada. Não precisa criar conta nem senha.</p>
      <div class="codebox" style="margin-bottom:16px"><div style="flex:1">
        <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--brand);opacity:.75">Código</div>
        <div class="k tnum">${h(u.code)}</div></div></div>
      ${link ? `<label class="field"><span class="lb">Link direto</span>
        <textarea class="inp" id="lk" rows="2" readonly style="font-size:12.5px;font-family:ui-monospace,monospace">${h(link)}</textarea>
        <div class="hint">Abre o app já com o código preenchido.</div></label>`
      : `<div class="notice">${svg("info")}<span>O link direto aparece quando o app estiver publicado num endereço. Por enquanto, passe o código.</span></div>`}`,
    foot: `<button class="btn" id="cp">${svg("copy", "ico s")} Copiar</button><button class="btn pri" id="sh">${svg("share", "ico s")} Enviar</button>`,
    onMount(el) {
      el.querySelector("#cp").onclick = async () => { await navigator.clipboard.writeText(texto); toast("Convite copiado.", "good"); };
      el.querySelector("#sh").onclick = async () => {
        if (navigator.share) { try { await navigator.share({ title: "Escala · " + u.name, text: texto }); return; } catch (e) { } }
        await navigator.clipboard.writeText(texto); toast("Convite copiado.", "good");
      };
    },
  });
}

/* ---------- convite de mantenedor ---------- */
function inviteEditorSheet(u) {
  sheet({
    title: "Convidar mantenedor",
    body: `<p style="color:var(--ink-2);margin:0 0 16px;line-height:1.55">Mantenedor edita tudo nesta unidade: pessoas, tipos, lugares, escalas e horários. Só não mexe nos códigos nem apaga a unidade.</p>
      <div class="codebox" style="margin-bottom:16px"><div style="flex:1">
        <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--brand);opacity:.75">Código de mantenedor</div>
        <div class="k tnum" id="mk">…</div></div></div>
      <div class="notice" style="margin-bottom:6px">${svg("info")}<span>A pessoa precisa de uma <b>conta de organizador</b> (grátis, no próprio app). Depois: Ajustes › Conta › <b>Tenho um código de mantenedor</b>.</span></div>
      <div class="hint">Este código é diferente do código de leitura da equipe. Trate como senha: quem tem ele edita a escala.</div>
      <div class="err" id="merr" hidden></div>`,
    foot: `<button class="btn" id="rotm">${svg("key", "ico s")} Trocar código</button><button class="btn pri" id="cpm">${svg("copy", "ico s")} Copiar</button>`,
    onMount(el, close) {
      const mk = el.querySelector("#mk"), err = el.querySelector("#merr");
      let code = "";
      const carregar = (p) => p.then((c) => { code = c; mk.textContent = c; })
        .catch((e) => { err.hidden = false; err.textContent = authError(e); mk.textContent = "—"; });
      carregar(Cloud.ensureEditorCode(u));
      el.querySelector("#cpm").onclick = async () => {
        if (!code) return;
        await navigator.clipboard.writeText(`Você foi convidado para manter a escala de ${u.name}.\n\nCódigo de mantenedor: ${code}\n\nCrie uma conta de organizador no app e use Ajustes › Conta › "Tenho um código de mantenedor".`);
        toast("Convite copiado.", "good");
      };
      el.querySelector("#rotm").onclick = async () => {
        if (!(await confirmSheet("Trocar o código de mantenedor?", "O código antigo para de funcionar. Quem já entrou continua como mantenedor.", "Trocar", true))) return;
        mk.textContent = "…"; carregar(Cloud.rotateEditorCode(u));
      };
    },
  });
}

function joinEditorSheet() {
  sheet({
    title: "Entrar como mantenedor",
    body: `<p style="color:var(--ink-2);margin:0 0 16px;line-height:1.55">Digite o código de mantenedor que o organizador te enviou. A unidade passa a aparecer na sua lista e você edita tudo nela.</p>
      <label class="field"><span class="lb">Código de mantenedor</span>
        <input class="codeinp" id="jc" inputmode="text" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABCD-1234" maxlength="9"></label>
      <div class="err" id="jerr" hidden></div>`,
    foot: `<button class="btn" data-close>Cancelar</button><button class="btn pri" id="ok">Entrar</button>`,
    onMount(el, close) {
      const inp = el.querySelector("#jc"), err = el.querySelector("#jerr"), btn = el.querySelector("#ok");
      inp.addEventListener("input", () => {
        let v = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
        inp.value = v.length > 4 ? v.slice(0, 4) + "-" + v.slice(4) : v;
      });
      btn.onclick = async () => {
        const code = inp.value.trim().toUpperCase();
        const falhar = (m) => { err.hidden = false; err.textContent = m; btn.disabled = false; btn.textContent = "Entrar"; };
        err.hidden = true;
        if (code.replace(/[^A-Z0-9]/g, "").length < 8) return falhar("Digite o código completo, com 8 caracteres.");
        btn.disabled = true; btn.textContent = "Entrando…";
        try {
          const unitId = await Cloud.joinAsEditor(code);
          S.set({ unitId });
          await saveNow();
          close(); render();
          toast("Agora você é mantenedor desta unidade.", "good", 5000);
        } catch (e) { falhar(e?.message?.startsWith("Cód") || e?.message?.startsWith("Ess") || e?.message?.startsWith("Entre") ? e.message : authError(e)); }
      };
      inp.onkeydown = (e) => { if (e.key === "Enter") btn.onclick(); };
    },
  });
}

function embedSheet(u) {
  const code = `<iframe src="${baseUrl() || "https://SEU-ENDERECO/"}?embed=1#/app/calendar" style="width:100%;height:760px;border:0;border-radius:20px" title="Escala de ${h(u.name)}" loading="lazy"></iframe>`;
  sheet({
    title: "Incorporar em outro site",
    body: `<p style="color:var(--ink-2);margin:0 0 14px;line-height:1.55">Hospede a pasta do app em qualquer endereço e cole este trecho na sua página. O layout se adapta à largura do quadro.</p>
      <textarea class="inp" rows="4" readonly id="ec" style="font-size:12.5px;font-family:ui-monospace,monospace">${h(code)}</textarea>
      <div class="hint">Dentro do iframe o app não pede instalação e usa o armazenamento do próprio site.</div>`,
    foot: `<button class="btn pri block" id="cp">${svg("copy", "ico s")} Copiar código</button>`,
    onMount(el) { el.querySelector("#cp").onclick = async () => { await navigator.clipboard.writeText(code); toast("Código copiado.", "good"); }; },
  });
}

function exportSheet() {
  const u = S.unit;
  sheet({
    title: "Exportar",
    body: `<div class="list">
      <button class="li" id="a">${svg("calendar")}<span class="t"><b>Arquivo .ics</b><small>Abre no Google Agenda, Apple, Outlook</small></span></button>
      <button class="li" id="b">${svg("agenda")}<span class="t"><b>Imprimir</b><small>Agenda em papel ou PDF</small></span></button>
      <button class="li" id="c">${svg("download")}<span class="t"><b>Backup .json</b><small>Tudo, para restaurar depois</small></span></button></div>`,
    onMount(el, close) {
      el.querySelector("#a").onclick = () => { download(`${u.name.replace(/\W+/g, "-").toLowerCase()}.ics`, icsFor(turnosOf(u.id), u), "text/calendar"); close(); };
      el.querySelector("#b").onclick = () => { close(); setTimeout(() => print(), 250); };
      el.querySelector("#c").onclick = () => { download(`escala-backup-${today()}.json`, JSON.stringify(DB), "application/json"); close(); };
    },
  });
}

/* ---------- tema ---------- */
function applyTheme() {
  const t = DB?.prefs?.theme || "auto";
  const dark = t === "dark" || (t === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if ((DB?.prefs?.theme || "auto") === "auto") applyTheme(); });

/* ---------- tela de falha: melhor uma mensagem do que um retângulo preto ---------- */
let fatalShown = false;
function fatal(err) {
  if (fatalShown) return; fatalShown = true;
  const msg = (err && (err.message || err.toString())) || "erro desconhecido";
  console.error("Escala:", err);
  const el = document.getElementById("app");
  if (!el) return;
  el.innerHTML = `<div style="min-height:100dvh;display:flex;flex-direction:column;justify-content:center;
      gap:14px;padding:32px 24px;max-width:460px;margin:0 auto;font-family:system-ui,sans-serif;
      background:#EDEFEA;color:#101413">
    <div style="font-size:22px;font-weight:600;letter-spacing:-.02em">O app não conseguiu iniciar</div>
    <p style="margin:0;line-height:1.55;color:#3A423F">Isso costuma ser o armazenamento do navegador bloqueado.
      Tente recarregar; se persistir, abra em uma aba normal do navegador em vez de dentro de outro app.</p>
    <code style="font-size:12px;background:#fff;border:1px solid #DCE0D9;border-radius:10px;padding:10px;
      display:block;overflow-wrap:anywhere;color:#3A423F">${h(msg)}</code>
    <div style="display:flex;gap:10px">
      <button onclick="location.reload()" style="flex:1;height:46px;border:0;border-radius:14px;background:#0F5A50;
        color:#F4FBF8;font-weight:600;font-size:15px;cursor:pointer">Recarregar</button>
      <button onclick="try{localStorage.clear()}catch(e){};location.reload()" style="flex:1;height:46px;
        border:1px solid #DCE0D9;border-radius:14px;background:#fff;color:#101413;font-weight:600;
        font-size:15px;cursor:pointer">Limpar e recarregar</button>
    </div></div>`;
}
addEventListener("error", (e) => { const el = document.getElementById("app"); if (el && !el.innerHTML.trim()) fatal(e.error || e.message); });
addEventListener("unhandledrejection", (e) => { const el = document.getElementById("app"); if (el && !el.innerHTML.trim()) fatal(e.reason); });

/* ---------- render ---------- */
let rendering = false;
function render() {
  try { renderInner(); }
  catch (e) { rendering = false; const el = document.getElementById("app"); if (el && !el.innerHTML.trim()) fatal(e); else { console.error(e); toast("Algo falhou ao desenhar a tela.", "bad"); } }
}
function renderInner() {
  if (rendering) return; rendering = true;
  const path = Router.path();
  const app = $("#app");
  applyTheme();
  let html, bind;
  if (path.startsWith("/join")) { handleJoinLink(path); rendering = false; return; }
  else if (path.startsWith("/app/")) {
    const parts = path.split("/");
    const tab = parts[2] || "agenda", param = parts[3] || null;
    if (!S.unit) { html = viewWelcome(); bind = bindWelcome; }
    else { html = viewApp(tab, param); bind = bindApp; }
  }
  else if (path === "/who") { html = S.unit ? viewWho() : viewWelcome(); bind = S.unit ? bindWho : bindWelcome; }
  else if (path === "/login") { html = viewLogin(); bind = bindLogin; }
  else if (path === "/signup") { html = viewSignup(); bind = bindSignup; }
  else { html = viewWelcome(); bind = bindWelcome; }
  app.innerHTML = html;
  bind && bind();
  rendering = false;
  if (EMBED) reportHeight();
}
function reportHeight() {
  try { parent.postMessage({ type: "escala:height", height: document.documentElement.scrollHeight }, "*"); } catch (e) { }
}
addEventListener("resize", () => { if (EMBED) reportHeight(); });

async function handleJoinLink(path) {
  const qs = new URLSearchParams(path.split("?")[1] || "");
  const c = (qs.get("c") || "").toUpperCase();
  $("#app").innerHTML = `<div class="cover"><div class="spacer"></div><div style="text-align:center"><div class="mark" style="justify-content:center"><i>${svg("bolt", "ico s")}</i> Escala</div><p class="lead" style="margin:18px auto 0;text-align:center">Abrindo o convite…</p></div><div class="spacer"></div></div>`;
  if (c) {
    const local = unitByCode(c);
    if (local) { S.set({ role: "viewer", unitId: local.id, personId: null }); return Router.go(peopleOf(local.id).length ? "/who" : "/app/mine", true); }
    if (Cloud.on) {
      try {
        await Cloud.signInAnon();
        const rec = await Cloud.lookupCode(c);
        if (rec) {
          const data = await Cloud.fetchUnitOnce(rec.unitId);
          if (data) {
            mergeUnitFromCloud(rec.unitId, data);
            Cloud.watch(rec.unitId);
            S.set({ role: "viewer", unitId: rec.unitId, personId: null, cloud: true });
            await saveNow();
            return Router.go(peopleOf(rec.unitId).length ? "/who" : "/app/mine", true);
          }
        }
        toast("Código não encontrado. Confira com quem organiza.", "bad", 5200);
      } catch (e) { toast(authError(e), "bad", 6000); }
    }
  }
  Router.go("/", true);
}


/* ---------- nuvem em segundo plano ---------- */
async function startCloud() {
  try { if (!Cloud.loadCfg()) return; } catch (e) { return; }
  const ok = await Cloud.init();
  if (!ok) { toast("Sincronização indisponível agora — usando a cópia deste aparelho.", "", 5000); render(); return; }
  await Cloud.authReady;
  const s = DB.session;
  try {
    if (s?.role === "master") {
      if (Cloud.user && !Cloud.user.isAnonymous) await Cloud.watchMine();
      else { DB.session = null; save(); toast("Sua sessão expirou. Entre outra vez.", "", 4600); return Router.go("/login", true); }
    } else if (s?.role === "viewer" && s.cloud) {
      await Cloud.signInAnon();
      if (s.unitId) Cloud.watch(s.unitId);
    }
  } catch (e) { toast("Não consegui sincronizar agora: " + (e?.message || "sem conexão"), "bad", 5200); }
  Push.atualizar(S.unit);
  render();
}

/* ---------- boot ---------- */
(async function boot() {
  /* rede de segurança: se em 3,5 s nada foi desenhado, desenha assim mesmo */
  setTimeout(() => {
    const el = document.getElementById("app");
    if (!el || el.innerHTML.trim()) return;
    console.warn("Escala: boot demorou demais, seguindo sem dados salvos.");
    DB = DB || blank();
    DB.prefs = DB.prefs || { theme: "auto" };
    try { applyTheme(); render(); } catch (e) { fatal(e); }
  }, 3500);

  try {
    DB = (await Store.get(KEY)) || blank();
  } catch (e) { DB = blank(); }
  DB.prefs = DB.prefs || { theme: "auto" };
  DB.masters = DB.masters || []; DB.units = DB.units || []; DB.people = DB.people || [];
  DB.types = DB.types || []; DB.groups = DB.groups || [];
  const migrou = migrarBanco();
  sanearSessao();
  applyTheme();
  const path = Router.path();
  if (path === "/" && DB.session && (byId(DB.units, DB.session.unitId) || DB.session.masterId)) Router.go("/app/escalas", true);
  else render();
  if (migrou) { save(); toast("Suas escalas antigas foram reorganizadas no formato novo.", "good", 6000); }
  startCloud();
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    try { await navigator.serviceWorker.register("sw.js"); } catch (e) { }
  }
  if (Store.mode === "memory") toast("Prévia sem armazenamento: os dados somem ao recarregar.", "", 5200);
})();

/* atalho de teclado: "/" abre a busca */
addEventListener("keydown", (e) => {
  if (e.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "") && !sheetStack.length && S.unit && S.isMaster) {
    e.preventDefault(); searchSheet();
  }
});
