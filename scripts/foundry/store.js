/**
 * Cofre: um JournalEntry oculto (permissão padrão NENHUMA) que guarda as definições
 * dos puzzles e o progresso das sessões em flags. Só GMs escrevem nele.
 *
 * Tudo é guardado como TEXTO JSON (não como objeto), para que cada gravação substitua
 * o valor inteiro: assim não dependemos de operadores de exclusão que mudam entre
 * versões do Foundry e nunca sobram chaves antigas misturadas.
 */
import { MODULE_ID, MODULE_TITLE, FLAGS, log, compat } from "../constants.js";

const SAVE_DELAY = 800;

class VaultStore {
  constructor() {
    this._defsRaw = null;
    this._defsCache = {};
    this._sessRaw = null;
    this._sessCache = {};
    this._pendingSessions = new Map();
    this._saveTimer = null;
    this._writeChain = Promise.resolve();
    this._creating = null;
  }

  get vault() {
    const all = game.journal?.filter(j => j.getFlag(MODULE_ID, FLAGS.vault) === true) ?? [];
    if (all.length > 1) {
      // Mais de um cofre (ex.: duas sessões de GM criaram ao mesmo tempo): usa o mais antigo.
      all.sort((a, b) => (a._stats?.createdTime ?? 0) - (b._stats?.createdTime ?? 0));
    }
    return all[0] ?? null;
  }

  async ensureVault() {
    if (this.vault) return this.vault;
    if (!game.user.isGM) return null;
    if (!compat.isActiveGM()) return null; // só o GM responsável cria, para evitar duplicatas
    if (this._creating) return this._creating;
    this._creating = (async () => {
      const doc = await JournalEntry.create({
        name: `${MODULE_TITLE} — cofre (não apagar)`,
        ownership: { default: CONST.DOCUMENT_OWNERSHIP_LEVELS.NONE },
        flags: { [MODULE_ID]: { [FLAGS.vault]: true, [FLAGS.defs]: "{}", [FLAGS.sessions]: "{}" } }
      });
      log.info("Cofre criado", doc?.uuid);
      return doc;
    })();
    try { return await this._creating; } finally { this._creating = null; }
  }

  /* ------------------------------ definições ------------------------------ */

  _readDefs() {
    const raw = this.vault?.getFlag(MODULE_ID, FLAGS.defs) ?? "{}";
    if (raw !== this._defsRaw) {
      this._defsRaw = raw;
      try {
        const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
        this._defsCache = parsed && typeof parsed === "object" ? parsed : {};
      } catch (err) {
        log.error("Definições corrompidas no cofre", err);
        this._defsCache = {};
      }
    }
    return this._defsCache;
  }

  /** Devolve uma CÓPIA da definição (quem chamar pode modificar à vontade). */
  getDefinition(id) {
    const d = this._readDefs()[id];
    return d ? foundry.utils.deepClone(d) : null;
  }

  listDefinitions() {
    return Object.values(this._readDefs()).map(d => foundry.utils.deepClone(d)).sort((a, b) => String(a.name).localeCompare(String(b.name), "pt-BR"));
  }

  /** Grava uma ou várias alterações nas definições de forma serializada. */
  async _mutateDefs(mutator) {
    if (!game.user.isGM) throw new Error("Só o Mestre pode alterar puzzles.");
    const run = async () => {
      const vault = await this.ensureVault() ?? this.vault;
      if (!vault) throw new Error("O cofre ainda não existe. Aguarde o GM principal entrar no mundo.");
      const current = foundry.utils.deepClone(this._readDefs());
      const next = (await mutator(current)) ?? current;
      await vault.setFlag(MODULE_ID, FLAGS.defs, JSON.stringify(next));
    };
    const p = this._writeChain.then(run, run);
    this._writeChain = p.catch(() => {});
    return p;
  }

  saveDefinition(def) {
    return this._mutateDefs(defs => { defs[def.id] = def; return defs; });
  }

  deleteDefinition(id) {
    return this._mutateDefs(defs => { delete defs[id]; return defs; });
  }

  /* -------------------------------- sessões -------------------------------- */

  _readSessions() {
    const raw = this.vault?.getFlag(MODULE_ID, FLAGS.sessions) ?? "{}";
    if (raw !== this._sessRaw) {
      this._sessRaw = raw;
      try {
        const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
        this._sessCache = parsed && typeof parsed === "object" ? parsed : {};
      } catch (err) {
        log.error("Sessões corrompidas no cofre", err);
        this._sessCache = {};
      }
    }
    return this._sessCache;
  }

  loadSession(key) {
    if (this._pendingSessions.has(key)) return foundry.utils.deepClone(this._pendingSessions.get(key));
    const s = this._readSessions()[key];
    return s ? foundry.utils.deepClone(s) : null;
  }

  listSessionKeys(puzzleId) {
    const keys = new Set(Object.keys(this._readSessions()).filter(k => k.startsWith(`${puzzleId}:`)));
    for (const k of this._pendingSessions.keys()) if (k.startsWith(`${puzzleId}:`)) keys.add(k);
    return [...keys];
  }

  /** Agenda a gravação (agrupa várias mudanças numa só atualização do documento). */
  saveSession(key, session) {
    if (!game.user.isGM) return;
    this._pendingSessions.set(key, session === null ? null : foundry.utils.deepClone(session));
    if (this._saveTimer) clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => { this._saveTimer = null; this.flushSessions(); }, SAVE_DELAY);
  }

  deleteSession(key) { this.saveSession(key, null); }

  deleteSessionsOf(puzzleId) {
    for (const k of this.listSessionKeys(puzzleId)) this.saveSession(k, null);
  }

  async flushSessions() {
    if (!this._pendingSessions.size) return;
    const pending = new Map(this._pendingSessions);
    this._pendingSessions.clear();
    const run = async () => {
      const vault = this.vault;
      if (!vault) return;
      const all = foundry.utils.deepClone(this._readSessions());
      for (const [k, v] of pending) {
        if (v === null) delete all[k];
        else all[k] = v;
      }
      // Remove sessões de puzzles que não existem mais.
      const defs = this._readDefs();
      for (const k of Object.keys(all)) {
        const pid = k.split(":")[0];
        if (!defs[pid]) delete all[k];
      }
      await vault.setFlag(MODULE_ID, FLAGS.sessions, JSON.stringify(all));
    };
    const p = this._writeChain.then(run, run);
    this._writeChain = p.catch(err => log.error("Falha ao salvar progresso", err));
    return p;
  }
}

export const store = new VaultStore();
