/* ============================================================
   Notificações. O servidor é o Worker da Cloudflare (worker/);
   o app publicado no GitHub Pages usa o mesmo.
   ============================================================ */
const PUSH_API = (location.hostname === "localhost" ? "" : "https://scala-church.jrformatandoti.workers.dev") + "/api/push/";

const Push = {
  suportado: () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window,
  /* no iPhone só existe depois de instalar na Tela de Início */
  faltaInstalar: () => !Push.suportado() && /iPhone|iPad/.test(navigator.userAgent),
  ligado: (u) => Push.suportado() && Notification.permission === "granted" && !!DB.prefs.push?.[u.id],

  async _chamar(rota, dados) {
    const token = dados && await Cloud.user?.getIdToken();
    if (dados && !token) throw new Error("Sem conexão com o servidor agora.");
    const r = await fetch(PUSH_API + rota, dados && { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + token }, body: JSON.stringify(dados) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.erro || "O servidor de avisos não respondeu.");
    return j;
  },
  /* cada unidade guarda quem a pessoa é nela: 1 = avisos ligados, sem nome escolhido */
  pessoa: (u) => S.person?.unitId === u.id ? S.person : byId(peopleOf(u.id), DB.prefs.push?.[u.id]),
  async ligar(u, eu = Push.pessoa(u)?.id) {
    if (await Notification.requestPermission() !== "granted") throw new Error("As notificações estão bloqueadas. Libere nas configurações do navegador para este site.");
    const reg = await navigator.serviceWorker.ready;
    const bin = atob((await Push._chamar("key")).key.replace(/-/g, "+").replace(/_/g, "/"));
    const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(bin, (c) => c.charCodeAt(0)) });
    const { endpoint, keys } = s.toJSON();
    await Push._chamar("subscribe", { unitId: u.id, endpoint, ...keys, personId: eu || "" });
    (DB.prefs.push ||= {})[u.id] = eu || 1; save();
  },
  async desligar(u) {
    const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (s) await Push._chamar("unsubscribe", { unitId: u.id, endpoint: s.endpoint });
    delete DB.prefs.push?.[u.id]; save();
  },
  /* trocou de nome, ou o navegador renovou a inscrição: regrava, sem incomodar se falhar */
  atualizar(u, eu) { if (u && Push.ligado(u)) Push.ligar(u, eu).catch(() => { }); },
  async enviar(u, title, body, personIds) {
    let enviados = 0, cursor = 0;
    do {
      const r = await Push._chamar("send", { unitId: u.id, title, body, personIds, cursor });
      enviados += r.enviados; cursor = r.cursor;
    } while (cursor);
    return enviados;
  },
};

function avisoSheet(u) {
  const escalas = escalasOf(u.id).filter((e) => (!e.to || e.to >= today()) && pessoasDaEscala(e.id).length);
  sheet({
    title: "Enviar aviso",
    body: `<label class="field"><span class="lb">Para</span><select class="inp" id="apara">
        <option value="">Todos da unidade</option>
        ${escalas.map((e) => `<option value="${h(e.id)}">Quem serve em ${h(e.name)}</option>`).join("")}</select></label>
      <label class="field"><span class="lb">Título</span><input class="inp" id="atit" maxlength="80" value="${h(u.name)}"></label>
      <label class="field"><span class="lb">Mensagem</span><textarea class="inp" id="amsg" rows="3" maxlength="300" placeholder="Ex.: O ensaio de sábado mudou para as 18h."></textarea></label>
      <div class="hint">Chega para quem ligou os avisos em Ajustes, mesmo com o app fechado.</div>
      <div class="err" id="aerr" hidden></div>`,
    foot: `<button class="btn" data-close>Cancelar</button><button class="btn pri" id="ok">Enviar</button>`,
    onMount(el, close) {
      const btn = el.querySelector("#ok"), err = el.querySelector("#aerr");
      const falhar = (m) => { err.hidden = false; err.textContent = m; btn.disabled = false; btn.textContent = "Enviar"; };
      btn.onclick = async () => {
        const titulo = el.querySelector("#atit").value.trim(), msg = el.querySelector("#amsg").value.trim(), escala = el.querySelector("#apara").value;
        err.hidden = true;
        if (!titulo || !msg) return falhar("Escreva o título e a mensagem.");
        btn.disabled = true; btn.textContent = "Enviando…";
        try {
          const n = await Push.enviar(u, titulo, msg, escala ? pessoasDaEscala(escala).map((p) => p.id) : null);
          close();
          toast(n ? `Aviso enviado para ${n} ${n === 1 ? "aparelho" : "aparelhos"}.` : "Ninguém desse grupo ligou os avisos ainda.", n ? "good" : "", 5000);
        } catch (e) { falhar(e.message); }
      };
    },
  });
}
