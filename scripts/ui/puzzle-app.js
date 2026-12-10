/**
 * Janela do puzzle (jogadores e GM). Mostra o estado que o GM envia e manda ações.
 */
import { MODULE_ID, log, notify, compat } from "../constants.js";
import { rpc } from "../foundry/socket.js";
import { RENDERERS } from "./renderers.js";
import { h, icon } from "./dom.js";
import { FAMILIES } from "../logic/registry.js";
import { prefs, applyThemeTo, effectiveTheme, themeKit, shouldNotify } from "./interface.js";
import { playSfx, soundForOp } from "./sfx.js";
import { t as tr } from "../i18n.js";

const { ApplicationV2 } = foundry.applications.api;

const OPEN_APPS = new Map();

export function pickActorUuid() {
  const controlled = canvas?.tokens?.controlled?.find(t => t.actor?.isOwner);
  return controlled?.actor?.uuid ?? game.user.character?.uuid ?? null;
}

const CHECK_LABEL = { skill: "Teste de perícia", tool: "Teste de ferramenta", ability: "Teste de atributo", language: "Requer idioma" };

function checkName(kind, key) {
  const C = CONFIG.DND5E ?? {};
  const loc = v => { try { return game.i18n.localize(v); } catch { return v; } };
  if (kind === "skill") return loc(C.skills?.[key]?.label ?? key);
  if (kind === "ability") return loc(C.abilities?.[key]?.label ?? key);
  if (kind === "language") {
    const find = obj => {
      for (const [k, v] of Object.entries(obj ?? {})) {
        if (k === key) return typeof v === "string" ? v : v?.label;
        const inner = v?.children ? find(v.children) : null;
        if (inner) return inner;
      }
      return null;
    };
    return loc(find(C.languages) ?? key);
  }
  return key;
}

export class PuzzleApp extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    classes: ["enigma-forge", "ef-puzzle-app"],
    window: { icon: "fa-solid fa-puzzle-piece", resizable: true },
    position: { width: 540, height: "auto" }
  };

  constructor(data, options = {}) {
    super({ id: `${MODULE_ID}-puzzle-${data.definition.id}`, position: { width: prefs().puzzleWidth, height: "auto" }, ...options });
    this.data = data;
    this.board = null;
    this._ticker = null;
    this._receivedAt = Date.now();
    this._result = null;
  }

  get puzzleId() { return this.data.definition.id; }

  /** Toca um som com o kit deste enigma (ou o do tema). */
  sfx(event, opts = {}) {
    const d = this.data.definition;
    playSfx(event, { kit: d.sfxKit || undefined, themeKit: themeKit(effectiveTheme(d.theme)), ...opts });
  }
  get title() { return this.data.definition.title || tr("Enigma"); }

  setData(data) {
    this.data = data;
    this._receivedAt = Date.now();
  }

  async _renderHTML() {
    const d = this.data.definition;
    const root = h("div", { class: ["ef-root", `ef-family-${d.family}`, `ef-type-${d.type}`] });
    if (d.image) root.append(h("img", { class: "ef-header-img", src: d.image, alt: "" }));
    if (d.prompt) {
      let html = "";
      try {
        html = await compat.TextEditor.enrichHTML(d.prompt, { secrets: game.user.isGM, async: true });
      } catch (err) { log.warn("Falha ao enriquecer o texto", err); }
      const p = h("div", { class: "ef-prompt" });
      if (html) p.innerHTML = html; else p.textContent = d.prompt;
      root.append(p);
    }
    const ins = this.data.perUser?.inscriptions ?? [];
    if (ins.length) {
      root.append(h("div", { class: "ef-inscriptions" }, ins.map(i => h("div", { class: ["ef-inscription", !i.text && "unknown"] },
        h("span", { class: "ef-ins-label" }, icon("fa-solid fa-language"), " ", i.label),
        i.text ? h("span", { class: "ef-ins-text" }, i.text) : h("span", { class: "ef-ins-text ef-muted" }, "Uma escrita que ninguém do seu grupo consegue ler.")))));
    }
    root.append(h("div", { class: "ef-board" }));
    root.append(h("div", { class: "ef-status" }));
    root.append(h("div", { class: "ef-hints" }));
    root.append(h("div", { class: "ef-reward" }));
    if (game.user.isGM) root.append(this._gmBar());
    return root;
  }

  _replaceHTML(result, content) {
    content.replaceChildren(result);
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    applyThemeTo(this.element, this.data.definition.theme);
    this.board?.destroy?.();
    this.board = null;
    const el = this.element?.querySelector(".ef-board");
    // Embriaguez (Alcohol system): a visão balança e embaça.
    const drunk = this.data.perUser?.drunk ?? 0;
    let drunkOn = true;
    try { drunkOn = game.settings.get(MODULE_ID, "alcoholEffects") !== false; } catch { /* sem a opção */ }
    for (let i = 1; i <= 3; i++) el?.classList.toggle(`ef-drunk-${i}`, drunkOn && drunk === i);
    const render = RENDERERS[this.data.definition.type];
    if (el && render) {
      try {
        this.board = render(el, {
          view: this.data.definition.view,
          perUser: this.data.perUser ?? {},
          session: this.data.session,
          isGM: game.user.isGM,
          send: (action, opts) => this.send(action, opts),
          sfx: ev => this.sfx(ev)
        });
      } catch (err) {
        log.error("Falha ao desenhar o puzzle", err);
        el.replaceChildren(h("p", { class: "ef-error" }, "Não foi possível desenhar este puzzle. Veja o console (F12)."));
      }
    }
    this._refreshChrome();
    if (!this._ticker) this._ticker = setInterval(() => this._tick(), 250);
    this.element?.querySelectorAll(".ef-board input[type=text]").forEach(inp => inp.addEventListener("keydown", ev => {
      if (ev.key.length === 1 || ev.key === "Backspace") { if (prefs().sfxTyping) this.sfx("type"); }
    }));
  }

  async _preClose(options) {
    await super._preClose?.(options);
    this.board?.destroy?.();
    this.board = null;
    if (this._ticker) clearInterval(this._ticker);
    this._ticker = null;
    if (OPEN_APPS.get(this.puzzleId) === this) this.sfx("close");
    OPEN_APPS.delete(this.puzzleId);
  }

  async send(action, { quiet = false, rethrow = false } = {}) {
    const s = this.data.session;
    if (s.solved || s.lockedOut) return null;
    if (action?.op && !(action.op === "submit" && action.text !== undefined)) this.sfx(soundForOp(action.op));
    try {
      const res = await rpc.request("act", { puzzleId: this.puzzleId, action, actorUuid: pickActorUuid() });
      if (res?.notice && shouldNotify("info")) notify("info", res.notice);
      return res;
    } catch (err) {
      if (!quiet) { this.sfx("locked"); notify("warn", err.message); }
      else if (rethrow) this.sfx("error");
      if (rethrow) throw err;
      return null;
    }
  }

  updateSession(session) {
    if (!session || typeof session.rev !== "number") return;
    if (session.rev < (this.data.session?.rev ?? -1)) return; // mensagem atrasada
    const before = this.data.session?.hints?.length ?? 0;
    if ((session.hints?.length ?? 0) > before) this.sfx("hint");
    this.data.session = session;
    this._receivedAt = Date.now();
    try { this.board?.update?.(session); } catch (err) { log.error("Falha ao atualizar o puzzle", err); }
    this._refreshChrome();
  }

  showResult(outcome) {
    this._result = { outcome, at: Date.now() };
    const el = this.element;
    if (!el) return;
    el.classList.remove("ef-flash-solved", "ef-flash-failed");
    void el.offsetWidth; // reinicia a animação
    const p = prefs();
    if (outcome === "solved" ? p.flashOnSolve : p.shakeOnFail) el.classList.add(outcome === "solved" ? "ef-flash-solved" : "ef-flash-failed");
    this.sfx(outcome === "solved" ? "success" : outcome === "lockout" ? "lockout" : "error");
    this._refreshChrome();
  }

  _remaining(ms) {
    if (ms === null || ms === undefined) return null;
    return Math.max(0, ms - (Date.now() - this._receivedAt));
  }

  _tick() {
    const st = this.element?.querySelector(".ef-timer");
    const s = this.data.session;
    const rem = this._remaining(s.remainingMs);
    if (st && rem !== null) {
      const sec = Math.ceil(rem / 1000);
      st.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
      st.classList.toggle("urgent", sec <= 15);
      if (sec > 0 && sec <= 10 && sec !== this._lastTick && !s.solved && !s.lockedOut && prefs().sfxTimer) this.sfx("tick");
      this._lastTick = sec;
    }
    const cd = this._remaining(s.cooldownMs);
    const cdEl = this.element?.querySelector(".ef-cooldown");
    if (cdEl) {
      if (cd > 0) cdEl.textContent = tr("Aguarde {0} s", { 0: Math.ceil(cd / 1000) });
      else cdEl.remove();
    }
    this.element?.querySelector(".ef-board")?.classList.toggle("ef-disabled", !!(s.solved || s.lockedOut || cd > 0));
  }

  _refreshChrome() {
    const el = this.element;
    if (!el) return;
    const d = this.data.definition;
    const s = this.data.session;
    const board = el.querySelector(".ef-board");
    board?.classList.toggle("ef-disabled", !!(s.solved || s.lockedOut || this._remaining(s.cooldownMs) > 0));

    const status = el.querySelector(".ef-status");
    if (status) {
      const parts = [];
      if (s.solved) parts.push(h("span", { class: "ef-badge ok" }, icon("fa-solid fa-lock-open"), " Resolvido"));
      else if (s.lockedOut) parts.push(h("span", { class: "ef-badge bad" }, icon("fa-solid fa-ban"), " Bloqueado"));
      if (s.maxAttempts > 0) parts.push(h("span", { class: "ef-badge ef-attempts" }, `Tentativas: ${s.attempts}/${s.maxAttempts}`));
      else if (s.attempts > 0) parts.push(h("span", { class: "ef-badge ef-attempts" }, `Erros: ${s.attempts}`));
      if (s.remainingMs !== null && !s.solved && !s.lockedOut) parts.push(h("span", { class: "ef-badge" }, icon("fa-solid fa-hourglass-half"), " ", h("span", { class: "ef-timer" }, "")));
      if (this._remaining(s.cooldownMs) > 0) parts.push(h("span", { class: "ef-badge ef-cooldown" }, ""));
      const needsSubmit = !d.rules.autoCheck && ["dials", "switches", "sliding", "arrange", "lasers", "scales", "pipes", "latin", "signal", "nodes"].includes(d.type);
      if (needsSubmit && !s.solved && !s.lockedOut) {
        parts.push(h("button", { type: "button", class: "ef-btn ef-btn-primary", onclick: ev => { ev.preventDefault(); this.send({ op: "submit" }); } }, icon("fa-solid fa-check"), " Verificar"));
      }
      const drunk = this.data.perUser?.drunk ?? 0;
      if (drunk > 0 && el.querySelector(".ef-board")?.className.includes("ef-drunk")) parts.push(h("span", { class: "ef-badge ef-drunk-badge", title: "Alcohol system: a embriaguez atrapalha os enigmas" }, icon("fa-solid fa-beer-mug-empty"), ` ${["", "Alegrinho", "Bêbado", "Muito bêbado"][drunk]}`));
      parts.push(h("span", { class: "ef-family" }, FAMILIES[d.family] ?? ""));
      status.replaceChildren(...parts);
    }

    const hints = el.querySelector(".ef-hints");
    if (hints) {
      const revealed = new Map((s.hints ?? []).map(x => [x.i, x.text]));
      const rows = d.hints.map((hint, i) => {
        if (revealed.has(i)) return h("li", { class: "ef-hint revealed", notr: true }, icon("fa-solid fa-lightbulb"), " ", revealed.get(i));
        if (s.solved) return null;
        const auto = hint.afterFails > 0 ? ` · ${tr("libera sozinha após {0} erro(s)", { 0: hint.afterFails })}` : "";
        const label = (hint.check === "none" ? tr("Pedir uma pista")
          : hint.check === "language" ? `${tr(CHECK_LABEL.language)}: ${tr(checkName("language", hint.key))}`
          : tr("{0}: {1} (CD {2})", { 0: tr(CHECK_LABEL[hint.check]), 1: tr(checkName(hint.check, hint.key)), 2: hint.dc })) + auto;
        const row = h("li", { class: "ef-hint" },
          h("button", { type: "button", class: "ef-btn ef-btn-small", onclick: ev => { ev.preventDefault(); this.requestHint(i); } }, icon("fa-solid fa-magnifying-glass"), " ", label));
        if (game.user.isGM) row.append(h("button", { type: "button", class: "ef-btn ef-btn-small", title: "Revelar para todos sem teste", onclick: ev => { ev.preventDefault(); this.gm("gm.revealHint", { index: i }); } }, icon("fa-solid fa-eye")));
        return row;
      }).filter(Boolean);
      hints.replaceChildren(...(rows.length ? [h("h4", {}, "Pistas"), h("ul", {}, rows)] : []));
    }

    const reward = el.querySelector(".ef-reward");
    if (reward) {
      const r = s.reward;
      if (s.solved && r) {
        reward.replaceChildren(h("div", { class: "ef-reward-card" },
          r.image ? h("img", { src: r.image, alt: "" }) : null,
          r.title ? h("h3", { notr: true }, r.title) : null,
          r.text ? h("p", { notr: true }, r.text) : null));
      } else reward.replaceChildren();
    }
    this._tick();
  }

  async requestHint(index) {
    try {
      const res = await rpc.request("hint", { puzzleId: this.puzzleId, index, actorUuid: pickActorUuid() });
      if (res?.notice) notify("info", res.notice);
      else if (res && !res.revealed && shouldNotify("info")) notify("info", tr("O teste não foi suficiente{0}", { 0: `${res.total !== null && res.total !== undefined ? ` (${res.total})` : ""}.` }));
    } catch (err) {
      notify("warn", err.message);
    }
  }

  async gm(op, data = {}) {
    try {
      return await rpc.request(op, { puzzleId: this.puzzleId, ...data });
    } catch (err) {
      notify("error", err.message);
      return null;
    }
  }

  _gmBar() {
    const b = (ic, label, fn) => h("button", { type: "button", class: "ef-btn ef-btn-small", onclick: ev => { ev.preventDefault(); fn(); } }, icon(ic), " ", label);
    return h("div", { class: "ef-gm-bar" },
      h("span", { class: "ef-muted" }, icon("fa-solid fa-crown"), " Mestre:"),
      b("fa-solid fa-users", "Mostrar aos jogadores", () => this.gm("gm.show")),
      b("fa-solid fa-arrow-rotate-left", "Reiniciar", () => this.gm("gm.reset")),
      b("fa-solid fa-wand-magic-sparkles", "Resolver", () => this.gm("gm.solve")),
      b("fa-solid fa-pen", "Editar", () => globalThis.EnigmaForge?.edit?.(this.puzzleId)));
  }
}

/* ------------------------------ controlador ------------------------------ */

export async function openPuzzle(puzzleId, { source = null } = {}) {
  try {
    if (typeof puzzleId !== "string" || !puzzleId) throw new Error("Puzzle inválido.");
    const data = await rpc.request("open", { puzzleId, actorUuid: pickActorUuid(), source });
    let app = OPEN_APPS.get(puzzleId);
    if (app?.rendered) {
      app.setData(data);
      await app.render({ force: true });
      app.bringToFront?.();
    } else {
      app = new PuzzleApp(data);
      OPEN_APPS.set(puzzleId, app);
      await app.render({ force: true });
      app.sfx("open");
    }
    return app;
  } catch (err) {
    notify("warn", err.message);
    return null;
  }
}

export function registerClientEvents() {
  rpc.on("state", data => {
    const app = OPEN_APPS.get(data?.puzzleId);
    if (app && app.data.session?.key === data.key) app.updateSession(data.session);
  });
  rpc.on("result", data => {
    const app = OPEN_APPS.get(data?.puzzleId);
    const mine = app && app.data.session?.key === data.key;
    if (mine) app.showResult(data.outcome);
    if (!mine && !(data.userId && data.userId === game.user.id)) return;
    const msg = {
      solved: data.forced ? "O Mestre abriu o enigma." : "Enigma resolvido!",
      failed: "Não foi dessa vez…",
      lockout: data.reason === "timeout" ? "O tempo acabou. O enigma se fechou." : "O enigma se fechou. Não há mais tentativas."
    }[data.outcome];
    if (msg && shouldNotify(data.outcome === "failed" ? "info" : "important")) notify(data.outcome === "solved" ? "info" : "warn", msg);
    if (data.outcome === "solved" && app?.data) {
      const closeLater = app.data.definition?.rules?.closeOnSolve;
      if (closeLater) setTimeout(() => app.close(), Math.max(500, (Number(prefs().autoCloseDelay) || 2.5) * 1000));
    }
  });
  rpc.on("show", data => { if (data?.puzzleId) openPuzzle(data.puzzleId); });
  rpc.on("refresh", data => {
    const app = OPEN_APPS.get(data?.puzzleId);
    if (app?.rendered) openPuzzle(data.puzzleId);
  });
  rpc.on("close", data => { OPEN_APPS.get(data?.puzzleId)?.close(); });
  rpc.on("openPile", data => {
    try {
      if (data?.userId && data.userId !== game.user.id) return;
      if (!data?.userId && game.user.isGM) return;
      game.itempiles?.API?.renderItemPileInterface?.(data.uuid, { useDefaultCharacter: true });
    } catch (err) { log.warn("Não abri a pilha", err); }
  });
  rpc.on("openDocument", async data => {
    try {
      const doc = await fromUuid(data?.uuid);
      if (doc?.testUserPermission?.(game.user, "OBSERVER")) doc.sheet?.render(true);
    } catch (err) { log.warn("Não abri o documento", err); }
  });
}
