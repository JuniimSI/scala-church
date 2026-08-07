/* ============================================================
   Nuvem (Firebase / Firestore)
   Sem configuração, o app segue 100% local. Com configuração,
   o organizador escreve no Firestore e os convidados leem de
   qualquer aparelho usando só o código.
   ------------------------------------------------------------
   Modelo de dados
     codes/{CODIGO}                  { unitId, masterId, role? }  role "editor" = código de mantenedor
     units/{unitId}                  { code, name, place, color,
                                       allowOverlap, crossCheck,
                                       masterId, masterName,
                                       editors[], editorNames{},
                                       people[], types[], updatedAt }
     units/{unitId}/escalas/{escalaId} { typeId, name, from, to, placeId, image… }
     units/{unitId}/turnos/{turnoId}   { escalaId, date, start, end, peopleIds[]… }
     units/{unitId}/editors/{uid}      prova de entrada do mantenedor (guarda o código usado)
     units/{unitId}/private/meta       { editorCode } — só o dono lê
   ============================================================ */
const FB_VERSION = "12.17.1";

/* traduz os códigos de erro do Firebase para algo acionável */
function authError(e) {
  const c = (e?.code || "") + " " + (e?.message || "");
  if (/api-key-not-valid|invalid-api-key/.test(c)) return "A apiKey da configuração não é válida. Cole o bloco firebaseConfig outra vez.";
  if (/configuration-not-found/.test(c)) return "O projeto existe, mas o Authentication não foi ativado. No console: Build › Authentication › Get started.";
  if (/operation-not-allowed/.test(c)) return "Ative E-mail/senha e Anônimo em Authentication › Sign-in method.";
  if (/unauthorized-domain/.test(c)) return "Este endereço não está autorizado. Adicione o domínio em Authentication › Settings › Authorized domains.";
  if (/email-already-in-use/.test(c)) return "Já existe uma conta com esse e-mail. Use “Entrar”.";
  if (/invalid-email/.test(c)) return "E-mail inválido.";
  if (/weak-password/.test(c)) return "Senha fraca: use 6 caracteres ou mais.";
  if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return "E-mail ou senha não conferem.";
  if (/too-many-requests/.test(c)) return "Muitas tentativas seguidas. Espere alguns minutos.";
  if (/permission-denied|insufficient/.test(c)) return "O Firestore recusou o acesso. Publique as regras do arquivo FIREBASE.md.";
  if (/network-request-failed|unavailable/.test(c)) return "Sem conexão com o Firebase agora.";
  return e?.message || "Erro inesperado.";
}

const Cloud = {
  cfg: null, on: false, fb: null, app: null, auth: null, db: null,
  user: null, status: "missing", unsubs: new Map(), err: null,

  loadCfg() {
    const b = (typeof window !== "undefined" && window.ESCALA_FIREBASE) || null;
    this.cfg = (b && b.apiKey && b.projectId)
      ? { ...b, authDomain: b.authDomain || b.projectId + ".firebaseapp.com" }
      : null;
    return this.cfg;
  },

  async init() {
    if (!this.loadCfg()) { this.status = "missing"; return false; }
    if (this.on) return true;
    this.status = "loading";
    try {
      const base = `https://www.gstatic.com/firebasejs/${FB_VERSION}/`;
      const [A, U, F] = await Promise.all([
        import(base + "firebase-app.js"),
        import(base + "firebase-auth.js"),
        import(base + "firebase-firestore.js"),
      ]);
      this.fb = { ...A, ...U, ...F };
      this.app = A.initializeApp(this.cfg);
      this.auth = U.getAuth(this.app);
      try {
        this.db = F.initializeFirestore(this.app, {
          localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }),
        });
      } catch (e) { this.db = F.getFirestore(this.app); }
      this.on = true; this.status = "ready";
      let settle;
      this.authReady = new Promise((r) => { settle = r; });
      U.onAuthStateChanged(this.auth, (u) => { this.user = u; if (settle) { settle(u); settle = null; } });
      return true;
    } catch (e) {
      this.on = false; this.status = "error"; this.err = e?.message || String(e);
      return false;
    }
  },

  /* ---------- autenticação ---------- */
  async signUp(email, pw, name) {
    const { createUserWithEmailAndPassword, updateProfile } = this.fb;
    const cred = await createUserWithEmailAndPassword(this.auth, email, pw);
    if (name) { try { await updateProfile(cred.user, { displayName: name }); } catch (e) { } }
    this.user = cred.user; return cred.user;
  },
  async signIn(email, pw) {
    const cred = await this.fb.signInWithEmailAndPassword(this.auth, email, pw);
    this.user = cred.user; return cred.user;
  },
  async signInAnon() {
    if (this.auth.currentUser) return this.auth.currentUser;
    const cred = await this.fb.signInAnonymously(this.auth);
    this.user = cred.user; return cred.user;
  },
  async resetPassword(email) {
    await this.fb.sendPasswordResetEmail(this.auth, email);
  },
  async changePassword(atual, nova) {
    const u = this.auth.currentUser;
    if (!u) throw new Error("Ninguém está logado.");
    const cred = this.fb.EmailAuthProvider.credential(u.email, atual);
    await this.fb.reauthenticateWithCredential(u, cred);
    await this.fb.updatePassword(u, nova);
  },
  async signOutAll() {
    this.stopAll();
    try { await this.fb.signOut(this.auth); } catch (e) { }
    this.user = null;
  },

  /* ---------- serialização ---------- */
  unitDoc(u) {
    return {
      code: u.code, name: u.name, place: u.place || "", color: u.color || "#0F5A50",
      allowOverlap: !!u.allowOverlap, crossCheck: u.crossCheck !== false,
      masterId: u.masterId,
      masterName: (this.user && u.masterId === this.user.uid) ? (this.user.displayName || "") : (u.masterName || ""),
      people: peopleOf(u.id).map((p) => ({ id: p.id, name: p.name, role: p.role || "", groupIds: p.groupIds || [], phone: p.phone || "", email: p.email || "", color: p.color, photo: p.photo || "" })),
      types: typesOf(u.id).map((t) => ({ id: t.id, name: t.name, color: t.color, placeId: t.placeId || "", groupId: t.groupId || "", dur: t.dur || 120, icon: t.icon || "tag", img: t.img || "", emoji: t.emoji || "" })),
      groups: groupsOf(u.id).map((g) => ({ id: g.id, name: g.name })),
      places: placesOf(u.id).map((p) => ({ id: p.id, name: p.name, detail: p.detail || "" })),
      updatedAt: Date.now(),
    };
  },
  escalaDoc(e) {
    return {
      typeId: e.typeId || "", name: e.name, from: e.from || "", to: e.to || "",
      image: e.image || "", notes: e.notes || "", updatedAt: Date.now(),
    };
  },
  turnoDoc(t) {
    return {
      escalaId: t.escalaId, date: t.date, start: t.start, end: t.end,
      placeId: t.placeId || "", peopleIds: t.peopleIds || [],
      notes: t.notes || "", status: t.status || "confirmed", groupId: t.groupId || null, updatedAt: Date.now(),
    };
  },

  /* ---------- escrita ---------- */
  async pushUnit(u) {
    if (!this.on || !this.user || !this._meu(u.id)) return;
    const { doc, setDoc } = this.fb;
    await setDoc(doc(this.db, "units", u.id), this.unitDoc(u), { merge: true });
  },
  async createUnit(u) {
    if (!this.on || !this.user) return;
    const { doc, setDoc, getDoc } = this.fb;
    /* garante que o código não colide */
    for (let i = 0; i < 6; i++) {
      const ref = doc(this.db, "codes", u.code);
      const snap = await getDoc(ref);
      if (!snap.exists()) { await setDoc(ref, { unitId: u.id, masterId: this.user.uid }); break; }
      if (snap.data().unitId === u.id) break;
      u.code = newCode();
    }
    await this.pushUnit(u);
  },
  async dropUnit(u) {
    if (!this.on || !this.user || u.masterId !== this.user.uid) return;
    const { doc, deleteDoc, collection, getDocs, getDoc } = this.fb;
    /* apaga também o código de mantenedor, se existir */
    try {
      const meta = await getDoc(doc(this.db, "units", u.id, "private", "meta"));
      const ec = meta.exists() ? meta.data().editorCode : null;
      if (ec) await deleteDoc(doc(this.db, "codes", ec));
    } catch (e) { }
    for (const col of ["escalas", "turnos", "editors", "private"]) {
      try {
        const qs = await getDocs(collection(this.db, "units", u.id, col));
        await Promise.all(qs.docs.map((d) => deleteDoc(d.ref)));
      } catch (e) { }
    }
    try { await deleteDoc(doc(this.db, "codes", u.code)); } catch (e) { }
    try { await deleteDoc(doc(this.db, "units", u.id)); } catch (e) { }
    this.stop(u.id);
  },
  _meu(unitId) { const u = byId(DB.units, unitId); return !!(u && this.user && (u.masterId === this.user.uid || (u.editors || []).includes(this.user.uid))); },
  async pushEscalas(list) {
    if (!this.on || !this.user || !list?.length) return;
    const { doc, setDoc } = this.fb;
    await Promise.all(list.filter((e) => this._meu(e.unitId))
      .map((e) => setDoc(doc(this.db, "units", e.unitId, "escalas", e.id), this.escalaDoc(e), { merge: true })));
  },
  async pushTurnos(list) {
    if (!this.on || !this.user || !list?.length) return;
    const { doc, setDoc } = this.fb;
    await Promise.all(list.filter((t) => this._meu(t.unitId))
      .map((t) => setDoc(doc(this.db, "units", t.unitId, "turnos", t.id), this.turnoDoc(t), { merge: true })));
  },
  async dropTurno(t) {
    if (!this.on || !this.user || !this._meu(t.unitId)) return;
    await this.fb.deleteDoc(this.fb.doc(this.db, "units", t.unitId, "turnos", t.id));
  },
  async dropEscala(e, turnos) {
    if (!this.on || !this.user || !this._meu(e.unitId)) return;
    const { doc, deleteDoc } = this.fb;
    await Promise.all((turnos || []).map((t) => deleteDoc(doc(this.db, "units", t.unitId, "turnos", t.id)).catch(() => { })));
    await deleteDoc(doc(this.db, "units", e.unitId, "escalas", e.id)).catch(() => { });
  },

  /* ---------- leitura ---------- */
  async lookupCode(code) {
    const { doc, getDoc } = this.fb;
    const snap = await getDoc(doc(this.db, "codes", String(code).toUpperCase()));
    return snap.exists() ? snap.data() : null;
  },
  async fetchUnitOnce(unitId) {
    const { doc, getDoc } = this.fb;
    const snap = await getDoc(doc(this.db, "units", unitId));
    return snap.exists() ? snap.data() : null;
  },

  /* ---------- mantenedores (co-organizadores) ---------- */
  /* código de mantenedor: separado do código de leitura, guardado onde só o dono lê */
  async ensureEditorCode(u) {
    const { doc, getDoc, setDoc } = this.fb;
    const metaRef = doc(this.db, "units", u.id, "private", "meta");
    const meta = await getDoc(metaRef);
    let code = meta.exists() ? meta.data().editorCode : null;
    if (code) return code;
    for (let i = 0; i < 6; i++) {
      code = newCode();
      const ref = doc(this.db, "codes", code);
      const snap = await getDoc(ref);
      if (!snap.exists()) { await setDoc(ref, { unitId: u.id, masterId: this.user.uid, role: "editor" }); break; }
    }
    await setDoc(metaRef, { editorCode: code }, { merge: true });
    return code;
  },
  async rotateEditorCode(u) {
    const { doc, getDoc, deleteDoc } = this.fb;
    const metaRef = doc(this.db, "units", u.id, "private", "meta");
    const meta = await getDoc(metaRef);
    const antigo = meta.exists() ? meta.data().editorCode : null;
    if (antigo) { try { await deleteDoc(doc(this.db, "codes", antigo)); } catch (e) { } }
    try { await deleteDoc(metaRef); } catch (e) { }
    return this.ensureEditorCode(u);
  },
  /* quem tem conta + código de mantenedor entra como co-organizador */
  async joinAsEditor(code) {
    const { doc, getDoc, setDoc, updateDoc, arrayUnion } = this.fb;
    const me = this.user;
    if (!me || me.isAnonymous) throw new Error("Entre com a sua conta de organizador primeiro.");
    const rec = await this.lookupCode(code);
    if (!rec) throw new Error("Código não encontrado.");
    if (rec.role !== "editor") throw new Error("Esse é o código de leitura da equipe. Peça ao organizador o código de mantenedor.");
    if (rec.masterId === me.uid) throw new Error("Essa unidade já é sua.");
    /* 1) prova de entrada: as regras validam o código no servidor */
    await setDoc(doc(this.db, "units", rec.unitId, "editors", me.uid), {
      uid: me.uid, code: String(code).toUpperCase(), name: me.displayName || "", email: me.email || "", createdAt: Date.now(),
    });
    /* 2) entra na lista de mantenedores da unidade */
    await updateDoc(doc(this.db, "units", rec.unitId), {
      editors: arrayUnion(me.uid),
      ["editorNames." + me.uid]: me.displayName || me.email || "Mantenedor",
    });
    const data = await this.fetchUnitOnce(rec.unitId);
    if (data) { mergeUnitFromCloud(rec.unitId, data); this.watch(rec.unitId); }
    return rec.unitId;
  },
  async removeEditor(u, uid) {
    const { doc, updateDoc, deleteDoc, arrayRemove, deleteField } = this.fb;
    await updateDoc(doc(this.db, "units", u.id), {
      editors: arrayRemove(uid),
      ["editorNames." + uid]: deleteField(),
    });
    try { await deleteDoc(doc(this.db, "units", u.id, "editors", uid)); } catch (e) { }
  },

  /* escuta uma unidade e as escalas dela */
  watch(unitId) {
    if (!this.on || this.unsubs.has(unitId)) return;
    const { doc, onSnapshot, collection } = this.fb;
    const a = onSnapshot(doc(this.db, "units", unitId), (snap) => {
      if (!snap.exists()) return;
      mergeUnitFromCloud(unitId, snap.data());
      save(); renderSoft();
    }, () => { });
    const b = onSnapshot(collection(this.db, "units", unitId, "escalas"), (qs) => {
      DB.escalas = DB.escalas.filter((e) => e.unitId !== unitId)
        .concat(qs.docs.map((d) => ({ id: d.id, unitId, ...d.data() })));
      save(); renderSoft();
    }, () => { });
    const c = onSnapshot(collection(this.db, "units", unitId, "turnos"), (qs) => {
      DB.turnos = DB.turnos.filter((t) => t.unitId !== unitId)
        .concat(qs.docs.map((d) => ({ id: d.id, unitId, ...d.data() })));
      save(); renderSoft();
    }, () => { });
    this.unsubs.set(unitId, () => { a(); b(); c(); });
  },
  /* escuta todas as unidades do organizador (para checar conflito entre unidades) */
  async watchMine() {
    if (!this.on || !this.user) return;
    const { collection, query, where, onSnapshot } = this.fb;
    const limpar = (u) => {
      DB.units = DB.units.filter((x) => x.id !== u.id);
      DB.people = DB.people.filter((x) => x.unitId !== u.id);
      DB.types = DB.types.filter((x) => x.unitId !== u.id);
      DB.groups = DB.groups.filter((x) => x.unitId !== u.id);
      DB.places = DB.places.filter((x) => x.unitId !== u.id);
      DB.escalas = DB.escalas.filter((x) => x.unitId !== u.id);
      DB.turnos = DB.turnos.filter((x) => x.unitId !== u.id);
    };
    const q = query(collection(this.db, "units"), where("masterId", "==", this.user.uid));
    const un = onSnapshot(q, (qs) => {
      const ids = [];
      qs.forEach((d) => { ids.push(d.id); mergeUnitFromCloud(d.id, d.data()); this.watch(d.id); });
      /* remove do cache unidades apagadas em outro aparelho */
      for (const u of [...DB.units]) {
        if (u.masterId === this.user.uid && !ids.includes(u.id)) limpar(u);
      }
      save(); renderSoft();
    }, () => { });
    this.unsubs.set("__mine", un);
    /* unidades onde sou mantenedor convidado */
    const q2 = query(collection(this.db, "units"), where("editors", "array-contains", this.user.uid));
    const un2 = onSnapshot(q2, (qs) => {
      const ids = [];
      qs.forEach((d) => { ids.push(d.id); mergeUnitFromCloud(d.id, d.data()); this.watch(d.id); });
      /* fui removido (ou a unidade sumiu): tira do cache */
      for (const u of [...DB.units]) {
        if (u.masterId !== this.user.uid && (u.editors || []).includes(this.user.uid) && !ids.includes(u.id)) { this.stop(u.id); limpar(u); }
      }
      save(); renderSoft();
    }, () => { });
    this.unsubs.set("__editor", un2);
  },
  stop(id) { const f = this.unsubs.get(id); if (f) { f(); this.unsubs.delete(id); } },
  stopAll() { for (const f of this.unsubs.values()) { try { f(); } catch (e) { } } this.unsubs.clear(); },
};

/* ---------- mescla nuvem → cache local ---------- */
function mergeUnitFromCloud(unitId, d) {
  const mine = Cloud.user && (d.masterId === Cloud.user.uid || (d.editors || []).includes(Cloud.user.uid));
  const existing = byId(DB.units, unitId);
  const u = {
    id: unitId, code: d.code, name: d.name, place: d.place || "", color: d.color || "#0F5A50",
    masterId: d.masterId, masterName: d.masterName || "", allowOverlap: !!d.allowOverlap,
    editors: d.editors || [], editorNames: d.editorNames || {},
    crossCheck: d.crossCheck !== false, cloud: true, shared: !mine, syncedAt: Date.now(),
  };
  if (existing) Object.assign(existing, u); else DB.units.push(u);
  DB.people = DB.people.filter((p) => p.unitId !== unitId).concat((d.people || []).map((p) => {
    const m = { ...p, unitId };
    /* docs escritos por versões antigas ainda trazem groupId único */
    if (m.groupId !== undefined) { if (m.groupId && !(m.groupIds || []).includes(m.groupId)) m.groupIds = [...(m.groupIds || []), m.groupId]; delete m.groupId; }
    return m;
  }));
  DB.types = DB.types.filter((t) => t.unitId !== unitId).concat((d.types || []).map((t) => ({ ...t, unitId })));
  DB.groups = DB.groups.filter((g) => g.unitId !== unitId).concat((d.groups || []).map((g) => ({ ...g, unitId })));
  DB.places = DB.places.filter((p) => p.unitId !== unitId).concat((d.places || []).map((p) => ({ ...p, unitId })));
}

/* ---------- pontes usadas pelas telas ---------- */
const isCloudUnit = (u) => !!(u && u.cloud);
function syncUnit(u) { if (u && Cloud.on) Cloud.pushUnit(u).catch(() => toast("Não consegui salvar na nuvem. Vai tentar de novo quando a conexão voltar.", "bad")); }
function syncEscalas(list) { if (Cloud.on && list?.length) Cloud.pushEscalas(list).catch(() => toast("Salvo no aparelho; a nuvem sincroniza quando der.", "bad")); }
function syncTurnos(list) { if (Cloud.on && list?.length) Cloud.pushTurnos(list).catch(() => toast("Salvo no aparelho; a nuvem sincroniza quando der.", "bad")); }
function dropTurno(t) { if (Cloud.on) Cloud.dropTurno(t).catch(() => { }); }
function dropEscalaCloud(e, turnos) { if (Cloud.on) Cloud.dropEscala(e, turnos).catch(() => { }); }

/* redesenha sem perder um sheet aberto */
function renderSoft() {
  if (sheetStack.length) return;
  if (Router.path().startsWith("/app/")) render();
}
