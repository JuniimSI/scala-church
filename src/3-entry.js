/* ============================================================
   Telas de entrada
   ============================================================ */

const EMBED = new URLSearchParams(location.search).get("embed") === "1" || (() => { try { return window.self !== window.top; } catch (e) { return true; } })();

function coverRail() {
  /* elemento assinatura: trilha de horários em vidro, decorativa */
  const panes = [
    { t: 8, d: 22, c: "#2F5DE0", x: 4, w: 44 }, { t: 14, d: 26, c: "#C68A00", x: 52, w: 40 },
    { t: 44, d: 30, c: "#12876B", x: 4, w: 56 }, { t: 52, d: 20, c: "#6B4FD8", x: 64, w: 30 },
    { t: 82, d: 24, c: "#C63A57", x: 20, w: 50 },
  ];
  return `<svg class="cover-rail" viewBox="0 0 100 130" preserveAspectRatio="none" aria-hidden="true">
    ${[0, 26, 52, 78, 104].map((y) => `<line x1="0" y1="${y}" x2="100" y2="${y}" stroke="var(--line)" stroke-width=".4" stroke-dasharray="1.6 2.2"/>`).join("")}
    ${panes.map((p) => `<rect x="${p.x}" y="${p.t}" width="${p.w}" height="${p.d}" rx="3" fill="${p.c}" opacity=".10"/><rect x="${p.x}" y="${p.t}" width="1.2" height="${p.d}" rx=".6" fill="${p.c}" opacity=".5"/>`).join("")}
  </svg>`;
}

function viewWelcome() {
  const semServidor = Cloud.status === "missing" || Cloud.status === "error";
  return `<div class="cover">
    ${coverRail()}
    <div class="mark"><i>${svg("bolt", "ico s")}</i> Escala <span class="tnum" style="font-size:11px;font-weight:600;color:var(--muted);align-self:flex-end;margin-bottom:2px">v${APP_VERSION}</span></div>
    <h1>Quem serve,<br><em>quando serve</em>.</h1>
    <p class="lead">Monte escalas de qualquer tipo e compartilhe com a equipe por um código. Ninguém fica em dois lugares ao mesmo tempo.</p>

    <label class="field" style="margin-bottom:10px">
      <span class="lb">Código da unidade</span>
      <input class="codeinp" id="code" inputmode="text" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="ABCD-1234" maxlength="9" aria-label="Código da unidade">
      <div class="hint">Peça o código a quem organiza a escala. Não precisa criar conta.</div>
    </label>
    <button class="btn pri lg block" id="enter">Entrar com o código ${svg("right")}</button>

    ${semServidor ? "" : `<ol class="steps">
      <li><span>O organizador cria a unidade e cadastra a equipe.</span></li>
      <li><span>Ele envia um código como <b class="tnum">ABCD-1234</b> pelo grupo.</span></li>
      <li><span>Cada pessoa abre o app, digita o código e vê a agenda dela.</span></li>
    </ol>`}
    <div class="spacer"></div>
    <div class="altline">ou</div>
    ${semServidor
      ? `<div class="notice" style="margin-bottom:12px">${svg("alert")}<span>Este app ainda não foi conectado ao servidor. Quem instalou precisa preencher a configuração do Firebase — o passo a passo está no arquivo <b>FIREBASE.md</b>.</span></div>
         <button class="btn block" id="demo">${svg("bolt")} Ver uma demonstração</button>`
      : `<button class="btn block" id="login">${svg("key")} Entrar como organizador</button>
         <button class="btn ghost block sm" id="signup" style="margin-top:8px">Criar conta de organizador</button>
         <button class="btn ghost block sm" id="demo" style="margin-top:6px;color:var(--muted);font-weight:500">Ver uma demonstração</button>`}
  </div>`;
}

function bindWelcome() {
  const code = $("#code");
  code?.addEventListener("input", () => {
    let v = code.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
    code.value = v.length > 4 ? v.slice(0, 4) + "-" + v.slice(4) : v;
  });
  code?.addEventListener("keydown", (e) => { if (e.key === "Enter") tryEnter(); });
  $("#enter") && ($("#enter").onclick = tryEnter);
  $("#login") && ($("#login").onclick = () => Router.go("/login"));
  $("#signup") && ($("#signup").onclick = () => Router.go("/signup"));
  $("#demo") && ($("#demo").onclick = async () => {
    const u = seedDemo(); S.set({ role: "master", masterId: u.masterId, unitId: u.id, personId: null, demo: true });
    await saveNow(); Router.go("/app/escalas");
  });

  async function tryEnter() {
    const raw = code.value.trim().toUpperCase();
    if (raw.replace(/[^A-Z0-9]/g, "").length < 8) { toast("Digite o código completo, com 8 caracteres.", "bad"); return; }
    const btn = $("#enter"); btn.disabled = true; const label = btn.innerHTML;
    btn.innerHTML = "Procurando…";
    try {
      if (Cloud.on) {
        await Cloud.signInAnon();
        const rec = await Cloud.lookupCode(raw);
        if (rec) {
          const data = await Cloud.fetchUnitOnce(rec.unitId);
          if (data) {
            mergeUnitFromCloud(rec.unitId, data);
            Cloud.watch(rec.unitId);
            S.set({ role: "viewer", unitId: rec.unitId, personId: null, cloud: true });
            await saveNow();
            return Router.go(peopleOf(rec.unitId).length ? "/who" : "/app/mine");
          }
        }
      }
      const u = unitByCode(raw);
      if (!u) { toast("Código não encontrado. Confira com quem organiza a escala.", "bad", 5200); code.focus(); return; }
      S.set({ role: "viewer", unitId: u.id, personId: null });
      Router.go(peopleOf(u.id).length ? "/who" : "/app/mine");
    } catch (e) {
      toast(authError(e), "bad", 6000);
    } finally { btn.disabled = false; btn.innerHTML = label; }
  }
}

/* quem é você — personaliza a visão do convidado */
function viewWho() {
  const u = S.unit; if (!u) return viewWelcome();
  const ppl = peopleOf(u.id);
  return `<div class="cover">
    <div class="mark"><i>${svg("bolt", "ico s")}</i> ${h(u.name)}</div>
    <h1 style="font-size:32px;margin-top:22px">Quem é você?</h1>
    <p class="lead">Assim o app destaca as suas escalas. Dá para mudar depois.</p>
    <div class="list" style="max-height:52vh;overflow:auto">
      ${ppl.map((p) => `<button class="li" data-p="${p.id}"><span class="av" style="background:${h(p.color)}${p.photo ? `;background-image:url(${h(p.photo)})` : ""}">${p.photo ? "" : h(initials(p.name))}</span><span class="t"><b>${h(p.name)}</b><small>${h(p.role || "")}</small></span>${svg("right")}</button>`).join("")}
    </div>
    <div class="spacer"></div>
    <button class="btn block" id="skip">Só quero ver a escala inteira</button>
  </div>`;
}
function bindWho() {
  $$("[data-p]").forEach((b) => b.onclick = () => { S.set({ personId: b.dataset.p }); Push.atualizar(S.unit); Router.go(S.isMaster ? "/app/settings" : "/app/mine"); });
  $("#skip").onclick = () => { S.set({ personId: null }); Push.atualizar(S.unit, ""); Router.go(S.isMaster ? "/app/settings" : "/app/mine"); };
}

/* ---------- organizador ---------- */
function viewSignup() {
  return `<div class="cover">
    <button class="btn ghost sm" style="align-self:flex-start;margin-left:-8px" onclick="Router.go('/')">${svg("left")} Voltar</button>
    <h1 style="font-size:32px;margin-top:18px">Criar conta de organizador</h1>
    <p class="lead">Só você precisa de conta. A equipe entra pelo código.</p>
    <label class="field"><span class="lb">Seu nome</span><input class="inp" id="n" autocomplete="name" placeholder="Como a equipe te chama"></label>
    <label class="field"><span class="lb">E-mail</span><input class="inp" id="e" type="email" autocomplete="username" placeholder="voce@email.com"></label>
    <label class="field"><span class="lb">Senha</span><input class="inp" id="p" type="password" autocomplete="new-password" placeholder="Mínimo de 6 caracteres"></label>
    <label class="field"><span class="lb">Nome da primeira unidade</span><input class="inp" id="u" placeholder="Ex.: Comunidade Vila Nova"></label>
    <div class="err" id="err" hidden></div>
    <div class="notice" style="margin-top:6px">${svg("check")}<span>Sua conta vale em qualquer aparelho: o que você criar aqui aparece para a equipe na hora.</span></div>
    <div class="spacer"></div>
    <button class="btn pri lg block" id="go">Criar conta</button>
  </div>`;
}
function bindSignup() {
  const btn = $("#go");
  btn.onclick = async () => {
    const name = $("#n").value.trim(), email = $("#e").value.trim().toLowerCase(), pw = $("#p").value, un = $("#u").value.trim();
    const err = $("#err"); const fail = (m) => { err.hidden = false; err.textContent = m; btn.disabled = false; btn.textContent = "Criar conta"; };
    err.hidden = true;
    if (!name) return fail("Escreva seu nome.");
    if (!/^\S+@\S+\.\S+$/.test(email)) return fail("Confira o e-mail.");
    if (pw.length < 6) return fail("A senha precisa de pelo menos 6 caracteres.");
    if (!un) return fail("Dê um nome à unidade.");
    btn.disabled = true; btn.textContent = "Criando…";

    if (!Cloud.on) return fail("O app não está conectado ao servidor. Veja FIREBASE.md.");
    let masterId;
    try { const user = await Cloud.signUp(email, pw, name); masterId = user.uid; }
    catch (e) { return fail(authError(e)); }
    DB.masters = DB.masters.filter((m) => m.id !== masterId);
    DB.masters.push({ id: masterId, name, email, cloud: true, createdAt: Date.now() });
    const u = { id: uid("u_"), masterId, code: newCode(), name: un, place: "", color: "#0F5A50", allowOverlap: false, crossCheck: true, cloud: true, createdAt: Date.now() };
    DB.units.push(u);
    ["Louvor", "Recepção", "Mídia"].forEach((n, i) => DB.types.push({ id: uid("t_"), unitId: u.id, name: n, color: GLASS[i], place: "", dur: 120, icon: "tag" }));
    S.set({ role: "master", masterId, unitId: u.id, personId: null, cloud: true });
    await saveNow();
    try { await Cloud.createUnit(u); Cloud.watchMine(); }
    catch (e) { toast("Conta criada, mas o servidor recusou a escrita. Confira as regras do Firestore.", "bad", 6000); }
    toast("Conta criada. Comece cadastrando as pessoas.", "good");
    Router.go("/app/people");
  };
}

function viewLogin() {
  const semConta = !Cloud.on;
  const topo = `<div class="cover">
    <button class="btn ghost sm" style="align-self:flex-start;margin-left:-8px" onclick="Router.go('/')">${svg("left")} Voltar</button>
    <h1 style="font-size:32px;margin-top:18px">Entrar</h1>
    <p class="lead">Sua conta de organizador, a mesma em qualquer aparelho.</p>`;

  if (semConta) {
    return topo + `
      <div class="notice" style="margin-bottom:16px">${svg("alert")}<span>O app não está conectado ao servidor, então não há onde entrar. Quem instalou precisa preencher a configuração do Firebase (veja <b>FIREBASE.md</b>).</span></div>
      <button class="btn block" id="volta">Voltar para o código</button>
      <div class="spacer"></div>
    </div>`;
  }

  return topo + `
    <label class="field"><span class="lb">E-mail</span><input class="inp" id="e" type="email" autocomplete="username" list="mm"></label>
    <datalist id="mm">${DB.masters.filter((m) => !m.demo).map((m) => `<option value="${h(m.email)}">`).join("")}</datalist>
    <label class="field"><span class="lb">Senha</span><input class="inp" id="p" type="password" autocomplete="current-password"></label>
    <div class="err" id="err" hidden></div>
    <button class="btn ghost sm" id="esq" style="align-self:flex-start;margin:-4px 0 0 -8px;color:var(--muted);font-weight:500">Esqueci minha senha</button>
    <div class="spacer"></div>
    <button class="btn pri lg block" id="go">Entrar</button>
    <button class="btn ghost block sm" id="su" style="margin-top:8px">Criar uma conta</button>
  </div>`;
}
function bindLogin() {
  $("#su2") && ($("#su2").onclick = () => Router.go("/signup"));
  $("#volta") && ($("#volta").onclick = () => Router.go("/"));
  if (!$("#su")) return;
  $("#su").onclick = () => Router.go("/signup");
  $("#esq").onclick = () => esqueciSenha($("#e").value.trim());
  const submit = async () => {
    const email = $("#e").value.trim().toLowerCase(), pw = $("#p").value;
    const err = $("#err"); err.hidden = true;
    const btn = $("#go"); btn.disabled = true; btn.textContent = "Entrando…";
    const fail = (m) => { err.hidden = false; err.textContent = m; btn.disabled = false; btn.textContent = "Entrar"; };

    if (!Cloud.on) return fail("O app não está conectado ao servidor. Veja FIREBASE.md.");
    {
      let user;
      try { user = await Cloud.signIn(email, pw); }
      catch (e) { return fail(authError(e)); }
      DB.masters = DB.masters.filter((m) => m.id !== user.uid);
      DB.masters.push({ id: user.uid, name: user.displayName || email, email, cloud: true, createdAt: Date.now() });
      try {
        const { collection, query, where, getDocs } = Cloud.fb;
        const qs = await getDocs(query(collection(Cloud.db, "units"), where("masterId", "==", user.uid)));
        qs.forEach((d) => mergeUnitFromCloud(d.id, d.data()));
        const qs2 = await getDocs(query(collection(Cloud.db, "units"), where("editors", "array-contains", user.uid)));
        qs2.forEach((d) => mergeUnitFromCloud(d.id, d.data()));
      } catch (e) { toast("Entrei, mas não consegui listar suas unidades. Confira as regras do Firestore.", "bad", 6000); }
      const u = unitsOf(user.uid)[0];
      S.set({ role: "master", masterId: user.uid, unitId: u?.id || null, personId: null, cloud: true });
      await saveNow();
      Cloud.watchMine();
      return Router.go(u ? "/app/escalas" : "/app/settings");
    }
  };
  $("#go").onclick = submit;
  $("#p").onkeydown = (e) => { if (e.key === "Enter") submit(); };
}


/* ---------- recuperação de senha ---------- */
function esqueciSenha(emailInicial = "") {
  sheet({
    title: "Esqueci minha senha",
    body: `<p style="color:var(--ink-2);margin:0 0 16px;line-height:1.55">O Firebase envia um link de redefinição para o seu e-mail. Ele vale por uma hora.</p>
      <label class="field"><span class="lb">E-mail da conta</span>
        <input class="inp" id="em" type="email" autocomplete="username" value="${h(emailInicial)}" placeholder="voce@email.com"></label>
      <div class="err" id="rerr" hidden></div>
      <div class="notice">${svg("info")}<span>Se não chegar em alguns minutos, olhe o spam. O remetente é o próprio Firebase, com o nome do seu projeto.</span></div>`,
    foot: `<button class="btn" data-close>Cancelar</button><button class="btn pri" id="ok">Enviar link</button>`,
    onMount(el, close) {
      const btn = el.querySelector("#ok"), err = el.querySelector("#rerr");
      btn.onclick = async () => {
        const email = el.querySelector("#em").value.trim().toLowerCase();
        if (!/^\S+@\S+\.\S+$/.test(email)) { err.hidden = false; err.textContent = "Confira o e-mail."; return; }
        btn.disabled = true; btn.textContent = "Enviando…";
        try {
          await Cloud.resetPassword(email);
          close();
          toast("Se existir uma conta com esse e-mail, o link acabou de sair.", "good", 6500);
        } catch (e) {
          /* o Firebase esconde de propósito se o e-mail existe ou não */
          if (/user-not-found/.test(e?.code || "")) {
            close();
            toast("Se existir uma conta com esse e-mail, o link acabou de sair.", "good", 6500);
            return;
          }
          err.hidden = false; err.textContent = authError(e);
          btn.disabled = false; btn.textContent = "Enviar link";
        }
      };
    },
  });
}

/* ---------- trocar a própria senha, já logado ---------- */
function trocarSenha() {
  const m = S.master;
  if (!m) return;
  sheet({
    title: "Trocar minha senha",
    body: `<div class="notice" style="margin-bottom:14px">${svg("users")}<span><b>${h(m.name)}</b> · ${h(m.email)}</span></div>
      <label class="field"><span class="lb">Senha atual</span><input class="inp" id="p0" type="password" autocomplete="current-password"></label>
      <label class="field"><span class="lb">Nova senha</span><input class="inp" id="p1" type="password" autocomplete="new-password" placeholder="Mínimo de 6 caracteres"></label>
      <label class="field"><span class="lb">Repita a nova senha</span><input class="inp" id="p2" type="password" autocomplete="new-password"></label>
      <div class="err" id="terr" hidden></div>`,
    foot: `<button class="btn" data-close>Cancelar</button><button class="btn pri" id="ok">Trocar</button>`,
    onMount(el, close) {
      const err = el.querySelector("#terr"), btn = el.querySelector("#ok");
      btn.onclick = async () => {
        const p0 = el.querySelector("#p0").value, p1 = el.querySelector("#p1").value, p2 = el.querySelector("#p2").value;
        const falhar = (t) => { err.hidden = false; err.textContent = t; btn.disabled = false; btn.textContent = "Trocar"; };
        err.hidden = true;
        if (p1.length < 6) return falhar("A nova senha precisa de pelo menos 6 caracteres.");
        if (p1 !== p2) return falhar("As duas senhas não são iguais.");
        btn.disabled = true; btn.textContent = "Trocando…";
        try { await Cloud.changePassword(p0, p1); }
        catch (e) { return falhar(/wrong-password|invalid-credential/.test(e?.code || "") ? "A senha atual não confere." : authError(e)); }
        close(); toast("Senha trocada.", "good");
      };
    },
  });
}
