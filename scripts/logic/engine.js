/**
 * Motor autoritativo. Roda SOMENTE no cliente do GM responsável.
 * Os jogadores só enviam intenções (ações); quem decide o resultado é este motor.
 *
 * Não depende do Foundry: tudo que toca o mundo vem pelo objeto `env`.
 */
import { ValidationError, isPlainObject, clone, makeRng, randomSeed } from "./util.js";
import { getType } from "./registry.js";
import { publicDefinition } from "./definition.js";

const CLIENT_OP = /^[a-z][A-Za-z]{0,23}$/;
const MAX_ACTION_BYTES = 4096;
const RATE_WINDOW_MS = 1000;
const RATE_MAX = 25;
const LOG_MAX = 30;

export class PuzzleEngine {
  /**
   * @param {object} env
   *  getDefinition(id) → def|null
   *  loadSession(key) → objeto salvo|null       saveSession(key, obj)       deleteSession(key)
   *  broadcast(msg)  → envia estado novo         notify(msg) → envia resultado
   *  runConsequences(def, event, ctx)            unlockTargets(def, ctx)
   *  actorStats(ctx) → {str, dex, thief}         rollCheck(ctx, hint) → {total}|null
   *  knowsLanguage(ctx, lang) → bool             now() → ms
   *  setTimer(fn, ms) → handle                   clearTimer(handle)
   *  log(level, ...args)
   */
  constructor(env) {
    this.env = env;
    this.sessions = new Map();
    this.queues = new Map();
    this.timers = new Map();
    this.rate = new Map();
  }

  /* ---------------------------- utilidades ---------------------------- */

  now() { return this.env.now ? this.env.now() : Date.now(); }

  key(def, userId) {
    return def.rules.scope === "user" ? `${def.id}:${userId}` : `${def.id}:*`;
  }

  /** Executa fn em fila por chave, para que duas ações nunca se cruzem. */
  async _locked(key, fn) {
    const prev = this.queues.get(key) ?? Promise.resolve();
    let release;
    const gate = new Promise(r => { release = r; });
    const chain = prev.then(() => gate);
    this.queues.set(key, chain);
    await prev.catch(() => {});
    try {
      return await fn();
    } finally {
      release();
      if (this.queues.get(key) === chain) this.queues.delete(key);
    }
  }

  _rateOk(userId) {
    const t = this.now();
    const entry = this.rate.get(userId) ?? { start: t, count: 0 };
    if (t - entry.start > RATE_WINDOW_MS) { entry.start = t; entry.count = 0; }
    entry.count++;
    this.rate.set(userId, entry);
    return entry.count <= RATE_MAX;
  }

  async _def(puzzleId) {
    const def = await this.env.getDefinition(puzzleId);
    if (!def) throw new ValidationError("Puzzle não encontrado. Ele pode ter sido apagado.");
    if (!getType(def.type)) throw new ValidationError(`Tipo de puzzle “${def.type}” não existe nesta versão do módulo.`);
    return def;
  }

  /** Enigmas restritos a alguns jogadores (v1.4): os outros não abrem nem agem. */
  _checkAccess(def, ctx) {
    if (ctx?.isGM || !def.access || def.access.mode !== "users") return;
    if (!def.access.users.includes(ctx?.userId)) throw new ValidationError("Este enigma não está disponível para você.");
  }

  _newSession(def, key, userId) {
    const type = getType(def.type);
    const seed = randomSeed();
    const { state, hidden } = type.init(def, makeRng(seed));
    return {
      key, puzzleId: def.id, userId: def.rules.scope === "user" ? userId : null,
      state, hidden: hidden ?? {},
      attempts: 0, solved: false, solvedBy: [], solvedAt: null,
      lockedOut: false, cooldownUntil: 0, deadline: null,
      hints: [], hintTries: {}, rev: 0, startedAt: this.now(), log: []
    };
  }

  async _session(def, userId) {
    const key = this.key(def, userId);
    let s = this.sessions.get(key);
    if (!s) {
      const saved = await this.env.loadSession(key);
      s = this._isValidSaved(saved, def) ? saved : this._newSession(def, key, userId);
      this.sessions.set(key, s);
      this._armTimer(def, s);
    }
    return s;
  }

  _isValidSaved(saved, def) {
    return isPlainObject(saved) && saved.puzzleId === def.id && isPlainObject(saved.state) && typeof saved.rev === "number";
  }

  _log(s, ctx, event) {
    s.log.push({ t: this.now(), u: ctx?.userId ?? null, e: event });
    if (s.log.length > LOG_MAX) s.log.splice(0, s.log.length - LOG_MAX);
  }

  _commit(def, s) {
    s.rev += 1;
    this.env.saveSession(s.key, s);
    this.env.broadcast({ type: "state", puzzleId: def.id, key: s.key, userId: s.userId, session: this.publicSession(def, s) });
  }

  _armTimer(def, s) {
    const old = this.timers.get(s.key);
    if (old) this.env.clearTimer(old);
    this.timers.delete(s.key);
    if (!s.deadline || s.solved || s.lockedOut) return;
    const ms = Math.max(0, s.deadline - this.now());
    const handle = this.env.setTimer(() => {
      this.timers.delete(s.key);
      this._expire(def.id, s.key).catch(err => this.env.log?.("error", "Falha ao encerrar o tempo", err));
    }, ms + 50);
    this.timers.set(s.key, handle);
  }

  async _expire(puzzleId, key) {
    let post = null;
    await this._locked(key, async () => {
      const def = await this.env.getDefinition(puzzleId);
      const s = this.sessions.get(key);
      if (!def || !s || s.solved || s.lockedOut || !s.deadline || this.now() < s.deadline) return;
      s.lockedOut = true;
      this._log(s, null, "timeout");
      this._commit(def, s);
      this.env.notify({ type: "result", puzzleId, key, userId: s.userId, outcome: "lockout", reason: "timeout" });
      post = () => this.env.runConsequences(def, "lockout", { userId: s.userId, reason: "timeout" });
    });
    if (post) await post();
  }

  publicSession(def, s) {
    const t = this.now();
    return {
      key: s.key,
      rev: s.rev,
      state: clone(s.state),
      attempts: s.attempts,
      maxAttempts: def.rules.maxAttempts,
      solved: s.solved,
      lockedOut: s.lockedOut,
      cooldownMs: Math.max(0, (s.cooldownUntil || 0) - t),
      remainingMs: s.deadline ? Math.max(0, s.deadline - t) : null,
      hints: s.hints.filter(i => def.hints[i]).map(i => ({ i, text: def.hints[i].text })),
      reward: s.solved && (def.reward.title || def.reward.text || def.reward.image) ? clone(def.reward) : null
    };
  }

  /* ----------------------------- API pública ----------------------------- */

  /** Abre o puzzle para um usuário. Devolve tudo que a janela precisa. */
  async open(puzzleId, ctx) {
    const def = await this._def(puzzleId);
    this._checkAccess(def, ctx);
    const probeKey = this.key(def, ctx.userId);
    return this._locked(probeKey, async () => {
      const s = await this._session(def, ctx.userId);
      if (!ctx.isGM && def.rules.timeLimit > 0 && !s.deadline && !s.solved && !s.lockedOut) {
        s.deadline = this.now() + def.rules.timeLimit * 1000;
        this._armTimer(def, s);
        this._commit(def, s);
      }
      const type = getType(def.type);
      const perUser = { inscriptions: [] };
      for (const ins of def.inscriptions) {
        let ok = false;
        try { ok = ctx.isGM || await this.env.knowsLanguage(ctx, ins.language); } catch { ok = false; }
        perUser.inscriptions.push({ label: ins.label || ins.language, language: ins.language, text: ok ? ins.text : null });
      }
      let stats = null;
      try { stats = await this.env.actorStats(ctx); } catch { stats = null; }
      perUser.drunk = Math.max(0, Math.min(3, Number(stats?.drunk) || 0));
      if (typeof type.perUser === "function") Object.assign(perUser, type.perUser(def, stats ?? {}));
      return { definition: publicDefinition(def), session: this.publicSession(def, s), perUser };
    });
  }

  /** Aplica uma ação de jogador (ou interna, se internal=true). */
  async act(puzzleId, action, ctx, { internal = false } = {}) {
    if (!isPlainObject(action) || typeof action.op !== "string") throw new ValidationError("Ação inválida.");
    if (!internal) {
      if (!CLIENT_OP.test(action.op)) throw new ValidationError("Ação inválida.");
      let size = 0;
      try { size = JSON.stringify(action).length; } catch { throw new ValidationError("Ação inválida."); }
      if (size > MAX_ACTION_BYTES) throw new ValidationError("Ação grande demais.");
      if (!this._rateOk(ctx.userId)) throw new ValidationError("Calma! Ações rápidas demais.");
    }
    const def = await this._def(puzzleId);
    if (!internal) this._checkAccess(def, ctx);
    const type = getType(def.type);
    const key = ctx.sessionKey && internal ? ctx.sessionKey : this.key(def, ctx.userId);
    let post = null;
    const result = await this._locked(key, async () => {
      const s = await this._session(def, ctx.userId);
      if (s.solved) throw new ValidationError("Este puzzle já foi resolvido.");
      if (s.lockedOut) throw new ValidationError("Este puzzle está bloqueado. Só o Mestre pode reiniciá-lo.");
      const t = this.now();
      if (!internal && s.cooldownUntil && t < s.cooldownUntil) {
        throw new ValidationError(`Aguarde ${Math.ceil((s.cooldownUntil - t) / 1000)} s antes de tentar de novo.`);
      }
      if (s.deadline && t >= s.deadline) throw new ValidationError("O tempo acabou.");

      let stats = null;
      if (!internal && ["seal", "lockpick"].includes(def.type)) {
        try { stats = await this.env.actorStats(ctx); } catch { stats = null; }
      }
      const work = { state: clone(s.state), hidden: clone(s.hidden) };
      let res;
      try {
        res = type.act(def, work, action, { userId: ctx.userId, stats: stats ?? {} });
      } catch (err) {
        if (err instanceof ValidationError) throw err;
        this.env.log?.("error", `Erro no tipo ${def.type}`, err);
        throw new ValidationError("Erro interno ao aplicar a ação. Veja o console do Mestre.");
      }
      if (!isPlainObject(res) || !isPlainObject(res.state)) throw new ValidationError("Erro interno: o tipo não devolveu estado.");
      s.state = res.state;
      s.hidden = res.hidden ?? s.hidden;

      let outcome = res.outcome ?? null;
      if (!outcome && action.op === "submit" && typeof type.isSolved === "function") {
        outcome = type.isSolved(def, s) ? "solved" : "failed";
      } else if (!outcome && def.rules.autoCheck && typeof type.isSolved === "function" && type.isSolved(def, s)) {
        outcome = "solved";
      }

      if (res.schedule && isPlainObject(res.schedule.action)) {
        const sessionKey = s.key;
        this.env.setTimer(() => {
          this.act(puzzleId, res.schedule.action, { userId: ctx.userId, sessionKey }, { internal: true })
            .catch(err => this.env.log?.("debug", "Ação agendada ignorada", err?.message));
        }, Math.max(50, Math.min(10000, Number(res.schedule.ms) || 1000)));
      }

      if (outcome === "solved") {
        s.solved = true;
        s.solvedAt = t;
        if (ctx.userId && !s.solvedBy.includes(ctx.userId)) s.solvedBy.push(ctx.userId);
        this._log(s, ctx, "solved");
        this._armTimer(def, s);
        this._commit(def, s);
        this.env.notify({ type: "result", puzzleId, key: s.key, userId: s.userId, outcome: "solved", by: ctx.userId });
        post = async () => {
          await this.env.unlockTargets(def, ctx);
          await this.env.runConsequences(def, "success", ctx);
        };
        return { ok: true, outcome };
      }
      if (outcome === "failed") {
        s.attempts += 1;
        if (def.rules.cooldown > 0) s.cooldownUntil = t + def.rules.cooldown * 1000;
        const locked = def.rules.maxAttempts > 0 && s.attempts >= def.rules.maxAttempts;
        if (locked) s.lockedOut = true;
        // Pistas que se liberam sozinhas depois de N erros.
        def.hints.forEach((hint, i) => {
          if (hint.afterFails > 0 && s.attempts >= hint.afterFails && !s.hints.includes(i)) {
            s.hints.push(i);
            this._log(s, ctx, `hint:${i}`);
          }
        });
        if (locked) { /* bloqueado */ }
        else if (def.rules.resetOnFailure) {
          const fresh = type.init(def, makeRng(randomSeed()));
          s.state = fresh.state;
          s.hidden = fresh.hidden ?? {};
        }
        this._log(s, ctx, locked ? "lockout" : "failed");
        if (locked) this._armTimer(def, s);
        this._commit(def, s);
        const ev = locked ? "lockout" : "failed";
        this.env.notify({ type: "result", puzzleId, key: s.key, userId: s.userId, outcome: ev, by: ctx.userId });
        post = () => this.env.runConsequences(def, locked ? "lockout" : "failure", ctx);
        return { ok: true, outcome: ev };
      }
      this._commit(def, s);
      return { ok: true, outcome: null, notice: res.notice ?? null };
    });
    if (post) {
      try { await post(); } catch (err) { this.env.log?.("error", "Falha ao aplicar consequências", err); }
    }
    return result;
  }

  /** Pede uma pista. Testes de perícia são rolados pelo GM na ficha do personagem. */
  async hint(puzzleId, hintIndex, ctx) {
    const def = await this._def(puzzleId);
    this._checkAccess(def, ctx);
    const i = Number(hintIndex);
    const h = def.hints[i];
    if (!Number.isInteger(i) || !h) throw new ValidationError("Pista inexistente.");
    const key = this.key(def, ctx.userId);
    const tryKey = `${i}:${ctx.actorUuid || ctx.userId}`;

    const pre = await this._locked(key, async () => {
      const s = await this._session(def, ctx.userId);
      if (s.hints.includes(i)) return { done: true };
      if (h.check === "none") return { reveal: true };
      if (h.check === "language") {
        let ok = false;
        try { ok = await this.env.knowsLanguage(ctx, h.key); } catch { ok = false; }
        return ok ? { reveal: true } : { fail: "Ninguém do seu grupo reconhece esse idioma." };
      }
      if (!ctx.actorUuid) return { fail: "Escolha um personagem (token selecionado ou personagem do usuário) para fazer o teste." };
      if (s.hintTries[tryKey]) return { fail: "Este personagem já tentou essa pista." };
      s.hintTries[tryKey] = true;
      this.env.saveSession(s.key, s);
      return { roll: true };
    });
    if (pre.done) return { ok: true, revealed: true };
    if (pre.fail) return { ok: false, notice: pre.fail };

    let success = !!pre.reveal;
    let total = null;
    if (pre.roll) {
      const r = await this.env.rollCheck(ctx, h);
      if (!r || typeof r.total !== "number") {
        await this._locked(key, async () => {
          const s = await this._session(def, ctx.userId);
          delete s.hintTries[tryKey];
          this.env.saveSession(s.key, s);
        });
        return { ok: false, notice: "O teste não foi rolado." };
      }
      total = r.total;
      success = total >= h.dc;
    }
    if (!success) return { ok: true, revealed: false, total };
    await this._locked(key, async () => {
      const s = await this._session(def, ctx.userId);
      if (!s.hints.includes(i)) s.hints.push(i);
      this._log(s, ctx, `hint:${i}`);
      this._commit(def, s);
    });
    return { ok: true, revealed: true, total };
  }

  /* ------------------------------ GM ------------------------------ */

  async revealHint(puzzleId, hintIndex, userId = null) {
    const def = await this._def(puzzleId);
    const i = Number(hintIndex);
    if (!def.hints[i]) throw new ValidationError("Pista inexistente.");
    for (const key of this._keysFor(def, userId)) {
      await this._locked(key, async () => {
        const s = await this._sessionByKey(def, key);
        if (!s.hints.includes(i)) s.hints.push(i);
        this._commit(def, s);
      });
    }
  }

  async reset(puzzleId, userId = null) {
    const def = await this._def(puzzleId);
    for (const key of this._keysFor(def, userId)) {
      await this._locked(key, async () => {
        const old = this.sessions.get(key) ?? await this.env.loadSession(key);
        const uid = old?.userId ?? (key.endsWith(":*") ? null : key.slice(def.id.length + 1));
        const s = this._newSession(def, key, uid);
        s.rev = (old?.rev ?? 0) + 1;
        this.sessions.set(key, s);
        this._armTimer(def, s);
        this._commit(def, s);
      });
    }
  }

  async forceSolve(puzzleId, ctx) {
    const def = await this._def(puzzleId);
    let post = null;
    const key = this.key(def, ctx.userId);
    await this._locked(key, async () => {
      const s = await this._session(def, ctx.userId);
      if (s.solved) return;
      s.solved = true;
      s.lockedOut = false;
      s.solvedAt = this.now();
      this._log(s, ctx, "forced");
      this._armTimer(def, s);
      this._commit(def, s);
      this.env.notify({ type: "result", puzzleId, key: s.key, userId: s.userId, outcome: "solved", by: ctx.userId, forced: true });
      post = async () => {
        await this.env.unlockTargets(def, ctx);
        if (ctx.runConsequences !== false) await this.env.runConsequences(def, "success", ctx);
      };
    });
    if (post) await post();
  }

  /** Esquece sessões em memória de um puzzle (ex.: depois de editar a definição). */
  forget(puzzleId) {
    for (const key of [...this.sessions.keys()]) {
      if (key.startsWith(`${puzzleId}:`)) {
        const h = this.timers.get(key);
        if (h) this.env.clearTimer(h);
        this.timers.delete(key);
        this.sessions.delete(key);
      }
    }
  }

  _keysFor(def, userId) {
    if (def.rules.scope !== "user") return [`${def.id}:*`];
    if (userId) return [`${def.id}:${userId}`];
    const keys = [...this.sessions.keys()].filter(k => k.startsWith(`${def.id}:`));
    for (const k of this.env.listSessionKeys?.(def.id) ?? []) if (!keys.includes(k)) keys.push(k);
    return keys;
  }

  async _sessionByKey(def, key) {
    let s = this.sessions.get(key);
    if (!s) {
      const saved = await this.env.loadSession(key);
      const uid = key.endsWith(":*") ? null : key.slice(def.id.length + 1);
      s = this._isValidSaved(saved, def) ? saved : this._newSession(def, key, uid);
      this.sessions.set(key, s);
      this._armTimer(def, s);
    }
    return s;
  }

  /** Resumo para o painel do GM. */
  async summary(puzzleId) {
    const def = await this._def(puzzleId);
    const out = [];
    for (const key of this._keysFor(def, null)) {
      const s = this.sessions.get(key) ?? await this.env.loadSession(key);
      if (s) out.push({ key, userId: s.userId, attempts: s.attempts, solved: s.solved, lockedOut: s.lockedOut, solvedBy: s.solvedBy, log: s.log });
    }
    return out;
  }
}
