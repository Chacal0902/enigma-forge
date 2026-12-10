/**
 * Forja de Enigmas — ponto de entrada.
 * Liga o motor (só no GM responsável), os ganchos de fechadura, a interface e a API.
 */
import { MODULE_ID, MODULE_TITLE, log, notify, compat, safely } from "./constants.js";
import { PuzzleEngine } from "./logic/engine.js";
import { TYPES, getType } from "./logic/registry.js";
import { normalizeDefinition } from "./logic/definition.js";
import { store } from "./foundry/store.js";
import { rpc } from "./foundry/socket.js";
import { resolveActor, actorStats, knowsLanguage, rollCheck } from "./foundry/dnd5e.js";
import { runConsequences, configureConsequences } from "./foundry/consequences.js";
import { registerLockHooks, unlockTargets, lockDocument, unlockDocument, relockDocument, removeLock, isLockedFor, nearestLockedDoor, getLock } from "./foundry/locks.js";
import { openPuzzle, registerClientEvents } from "./ui/puzzle-app.js";
import { ManagerApp, newDraft } from "./ui/manager-app.js";
import { EditorApp } from "./ui/editor-app.js";
import { InterfaceApp, InterfaceMenu } from "./ui/interface-app.js";
import { LibraryApp, importLibrary } from "./ui/library-app.js";
import { DistributeApp } from "./ui/distribute-app.js";
import { registerDistributeHooks, onPuzzleSolved, givePuzzleItem, placePuzzleObject, nearestPuzzleObject, interactWithObject } from "./foundry/distribute.js";
import { LIBRARY } from "./data/library.js";
import { registerInterfaceSettings, applyInterface, prefs } from "./ui/interface.js";
import { playSfx, SFX_EVENTS } from "./ui/sfx.js";
import { t, uiLang, clearI18nCache } from "./i18n.js";

let engine = null;

/** Entrada do menu de configurações: só abre o painel único (evita duas janelas com o mesmo id). */
class ManagerMenu extends foundry.applications.api.ApplicationV2 {
  render() { ManagerApp.show(); return this; }
}

class LibraryMenu extends foundry.applications.api.ApplicationV2 {
  render() { LibraryApp.show(); return this; }
}

function recipients(userId) {
  if (!userId) return null;
  return [...new Set([userId, ...game.users.filter(u => u.isGM).map(u => u.id)])];
}

function buildEngine() {
  return new PuzzleEngine({
    getDefinition: id => store.getDefinition(id),
    loadSession: key => store.loadSession(key),
    saveSession: (key, s) => store.saveSession(key, s),
    deleteSession: key => store.deleteSession(key),
    listSessionKeys: id => store.listSessionKeys(id),
    broadcast: msg => rpc.emit("state", msg, { to: recipients(msg.userId) }),
    notify: msg => rpc.emit("result", msg, { to: recipients(msg.userId) }),
    runConsequences: (def, ev, ctx) => runConsequences(def, ev, ctx),
    unlockTargets: async (def, ctx) => {
      await unlockTargets(def, ctx);
      await onPuzzleSolved(def, ctx);
    },
    actorStats: ctx => actorStats(resolveActor(game.users.get(ctx.userId), ctx.actorUuid)),
    rollCheck: (ctx, hint) => rollCheck(resolveActor(game.users.get(ctx.userId), ctx.actorUuid), hint),
    knowsLanguage: (ctx, lang) => {
      const user = game.users.get(ctx.userId);
      return user ? knowsLanguage(user, ctx.actorUuid, lang) : false;
    },
    now: () => Date.now(),
    setTimer: (fn, ms) => setTimeout(fn, ms),
    clearTimer: h => clearTimeout(h),
    log: (level, ...args) => (log[level] ?? log.info)(...args)
  });
}

function ctxFor(sender, actorUuid) {
  const actor = resolveActor(sender, actorUuid);
  return { userId: sender.id, isGM: sender.isGM, actorUuid: actor?.uuid ?? null };
}

function requireEngine() {
  if (!engine) engine = buildEngine();
  return engine;
}

function str(v) { return typeof v === "string" ? v : ""; }

function registerHandlers() {
  rpc.handle("open", (data, sender) => requireEngine().open(str(data.puzzleId), ctxFor(sender, data.actorUuid)));
  rpc.handle("act", (data, sender) => requireEngine().act(str(data.puzzleId), data.action, ctxFor(sender, data.actorUuid)));
  rpc.handle("hint", (data, sender) => requireEngine().hint(str(data.puzzleId), data.index, ctxFor(sender, data.actorUuid)));

  rpc.handle("gm.reset", async data => { await requireEngine().reset(str(data.puzzleId), data.userId || null); return true; }, { gmOnly: true });
  rpc.handle("gm.solve", async (data, sender) => { await requireEngine().forceSolve(str(data.puzzleId), { ...ctxFor(sender, null), runConsequences: data.runConsequences !== false }); return true; }, { gmOnly: true });
  rpc.handle("gm.revealHint", async data => { await requireEngine().revealHint(str(data.puzzleId), data.index, data.userId || null); return true; }, { gmOnly: true });
  rpc.handle("gm.summary", data => requireEngine().summary(str(data.puzzleId)), { gmOnly: true });
  rpc.handle("gm.show", async data => {
    const id = str(data.puzzleId);
    const def = store.getDefinition(id);
    if (!def) throw new Error("Puzzle não encontrado.");
    let to = Array.isArray(data.userIds) && data.userIds.length ? data.userIds.map(String) : null;
    // Enigma restrito: só quem pode abrir recebe a janela (o Mestre que pediu continua sem ela).
    if (def.access?.mode === "users") {
      const allowed = new Set(def.access.users);
      to = (to ?? game.users.filter(u => !u.isGM).map(u => u.id)).filter(uid => allowed.has(uid));
      if (!to.length) return true;
    }
    rpc.emit("show", { puzzleId: id }, { to });
    return true;
  }, { gmOnly: true });
  rpc.handle("gm.defChanged", async data => {
    const id = str(data.puzzleId);
    const eng = requireEngine();
    eng.forget(id);
    store.deleteSessionsOf(id);
    if (data.deleted) rpc.emit("close", { puzzleId: id });
    else rpc.emit("refresh", { puzzleId: id });
    return true;
  }, { gmOnly: true });
}

/* ------------------------------ configurações ------------------------------ */

function registerSettings() {
  game.settings.register(MODULE_ID, "language", {
    name: t("Idioma da Forja de Enigmas"),
    hint: t("Automático segue o idioma do Foundry (português para pt-BR, inglês para os outros)."),
    scope: "client", config: true, type: String, default: "auto",
    choices: { auto: t("Automático"), "pt-BR": "Português (Brasil)", en: "English" },
    requiresReload: true,
    onChange: () => clearI18nCache()
  });
  game.settings.register(MODULE_ID, "gmBypass", {
    name: t("O Mestre ignora as fechaduras"),
    hint: t("Com isso ligado, o Mestre abre fichas e usa itens trancados normalmente. Shift + clique numa porta trancada abre o enigma para testar."),
    scope: "world", config: true, type: Boolean, default: true
  });
  game.settings.register(MODULE_ID, "doorRange", {
    name: t("Alcance do atalho de porta (em quadrados)"),
    hint: t("Distância máxima para o atalho “Interagir com porta trancada” encontrar uma porta."),
    scope: "world", config: true, type: Number, default: 2, range: { min: 1, max: 10, step: 1 }
  });
  game.settings.register(MODULE_ID, "alcoholEffects", {
    name: t("Embriaguez atrapalha os enigmas (Alcohol system)"),
    hint: t("Com o módulo Alcohol system for DnD 5e ativo, personagens embriagados veem o enigma balançar e embaçar, e têm uma janela menor nas gazuas e nos pacotes."),
    scope: "world", config: true, type: Boolean, default: true
  });
  game.settings.registerMenu(MODULE_ID, "manager", {
    name: t("Painel de enigmas"),
    label: t("Abrir o painel"),
    hint: t("Criar, editar e gerenciar enigmas."),
    icon: "fa-solid fa-dungeon",
    type: ManagerMenu,
    restricted: true
  });
  game.settings.registerMenu(MODULE_ID, "library", {
    name: t("Biblioteca de enigmas"),
    label: t("Abrir a biblioteca"),
    hint: t("Enigmas prontos para usar. Importe um ou vários: eles entram no seu painel e podem ser editados à vontade."),
    icon: "fa-solid fa-book-atlas",
    type: LibraryMenu,
    restricted: true
  });

  game.keybindings.register(MODULE_ID, "nearestDoor", {
    name: t("Interagir com porta trancada ou objeto de enigma próximo"),
    hint: t("Abre o enigma da porta trancada mais próxima do seu token (ou de um objeto de enigma ao alcance)."),
    editable: [],
    onDown: () => {
      const range = game.settings.get(MODULE_ID, "doorRange") ?? 2;
      const door = nearestLockedDoor(range);
      if (!door) {
        const obj = nearestPuzzleObject();
        if (obj) { interactWithObject(obj); return true; }
        notify("info", "Nenhuma porta trancada ou objeto de enigma por perto.");
        return true;
      }
      openPuzzle(door.getFlag(MODULE_ID, "lock").puzzleId, { source: door.uuid });
      return true;
    }
  });
  game.keybindings.register(MODULE_ID, "openInterface", {
    name: t("Personalizar interface da Forja de Enigmas"),
    editable: [],
    onDown: () => { InterfaceApp.show(); return true; }
  });
  game.keybindings.register(MODULE_ID, "openManager", {
    name: t("Abrir o painel de enigmas (Mestre)"),
    editable: [],
    restricted: true,
    onDown: () => { ManagerApp.show(); return true; }
  });
}

/* ------------------------------ enriquecedor ------------------------------ */

function registerEnricher() {
  const pattern = /@Enigma\[([A-Za-z0-9_-]{1,64})\](?:\{([^}]{1,120})\})?/g;
  CONFIG.TextEditor.enrichers.push({
    pattern,
    enricher: async match => {
      const a = document.createElement("a");
      a.className = "ef-inline content-link";
      a.dataset.puzzleId = match[1];
      a.innerHTML = '<i class="fa-solid fa-puzzle-piece"></i> ';
      a.append(document.createTextNode(match[2] ?? t("Enigma")));
      return a;
    }
  });
  document.body.addEventListener("click", ev => {
    const a = ev.target?.closest?.("a.ef-inline[data-puzzle-id]");
    if (!a) return;
    ev.preventDefault();
    ev.stopPropagation();
    openPuzzle(a.dataset.puzzleId);
  }, true);
}

/* ---------------------------- controles de cena ---------------------------- */

function registerSceneControl() {
  Hooks.on("getSceneControlButtons", controls => {
    if (!game.user.isGM) return;
    try {
      const tool = {
        name: "enigma-forge",
        title: t("Forja de Enigmas"),
        icon: "fa-solid fa-dungeon",
        button: true,
        visible: true,
        order: 99,
        onChange: () => ManagerApp.show(),
        onClick: () => ManagerApp.show()
      };
      if (Array.isArray(controls)) {
        controls.find(c => c.name === "token")?.tools?.push(tool);
      } else {
        const tokens = controls.tokens ?? controls.token;
        if (tokens?.tools) tokens.tools["enigma-forge"] = tool;
      }
    } catch (err) {
      log.warn("Não consegui adicionar o botão nos controles de cena", err);
    }
  });
}

/* ------------------------------------ API ------------------------------------ */

function buildApi() {
  const gmOnly = () => { if (!game.user.isGM) throw new Error("Só o Mestre pode fazer isso."); };
  return {
    types: () => [...TYPES.values()].map(t => ({ id: t.id, family: t.family, label: t.label })),
    list: () => { gmOnly(); return store.listDefinitions().map(d => ({ id: d.id, name: d.name, type: d.type, targets: d.targets })); },
    get: id => { gmOnly(); return store.getDefinition(id); },
    open: (id, opts) => openPuzzle(id, opts),
    manager: () => ManagerApp.show(),
    interface: () => InterfaceApp.show(),
    library: () => LibraryApp.show(),
    distribute: id => { gmOnly(); return DistributeApp.open(id); },
    async giveItem(id, actorUuids, opts = {}) { gmOnly(); const d = store.getDefinition(id); if (!d) throw new Error("Puzzle não encontrado."); return givePuzzleItem(d, Array.isArray(actorUuids) ? actorUuids : [actorUuids], opts); },
    async placeObject(id, opts = {}) { gmOnly(); const d = store.getDefinition(id); if (!d) throw new Error("Puzzle não encontrado."); return placePuzzleObject(d, opts); },
    libraryList: () => LIBRARY.map(e => ({ id: e.id, type: e.type, category: e.category, difficulty: e.difficulty, name: e[uiLang()]?.name ?? e.pt.name })),
    importLibrary: (ids, lang) => importLibrary(Array.isArray(ids) ? ids : [ids], lang ? { lang } : undefined),
    language: () => uiLang(),
    prefs: () => prefs(),
    applyInterface: () => applyInterface(),
    sound: (event, opts) => playSfx(event, { force: true, ...opts }),
    sounds: () => ({ ...SFX_EVENTS }),
    edit: id => { gmOnly(); const d = store.getDefinition(id); if (!d) throw new Error("Puzzle não encontrado."); return EditorApp.openFor(d); },
    async create(data) {
      gmOnly();
      if (!getType(data?.type)) throw new Error(`Tipo inválido. Use um de: ${[...TYPES.keys()].join(", ")}`);
      const draft = foundry.utils.mergeObject(newDraft(data.type), data, { inplace: false });
      draft.id = data.id && /^[A-Za-z0-9_-]{1,64}$/.test(data.id) ? data.id : draft.id;
      const { def, warnings } = normalizeDefinition(draft);
      await store.saveDefinition(def);
      for (const w of warnings) log.warn(w);
      return def.id;
    },
    show: (id, userIds = null) => rpc.request("gm.show", { puzzleId: id, userIds }),
    reset: (id, userId = null) => rpc.request("gm.reset", { puzzleId: id, userId }),
    solve: (id, { runConsequences = true } = {}) => rpc.request("gm.solve", { puzzleId: id, runConsequences }),
    lock: (uuid, puzzleId) => lockDocument(uuid, puzzleId),
    unlock: (uuid, opts) => unlockDocument(uuid, opts),
    relock: uuid => relockDocument(uuid),
    removeLock: uuid => removeLock(uuid),
    async isLocked(uuid, user = game.user) {
      const doc = await fromUuid(uuid);
      return doc ? isLockedFor(doc, user) : false;
    },
    getLock: async uuid => getLock(await fromUuid(uuid))?.lock ?? null
  };
}

/* ---------------------------------- ganchos ---------------------------------- */

Hooks.once("init", () => {
  try {
    registerSettings();
    registerInterfaceSettings(InterfaceMenu);
    applyInterface();
    registerEnricher();
    registerSceneControl();
    log.info("Inicializado");
  } catch (err) {
    log.error("Falha na inicialização", err);
  }
});

Hooks.once("ready", async () => {
  rpc.init();
  registerClientEvents();
  registerHandlers();
  registerLockHooks((id, opts) => { playSfx("locked"); return openPuzzle(id, opts); });
  registerDistributeHooks((id, opts) => openPuzzle(id, opts));
  applyInterface();
  configureConsequences({
    emit: (name, data) => rpc.emit(name, data),
    reset: id => requireEngine().reset(id)
  });

  const api = buildApi();
  const mod = game.modules.get(MODULE_ID);
  if (mod) mod.api = api;
  globalThis.EnigmaForge = api;

  if (game.user.isGM) {
    await safely("Criar o cofre", () => store.ensureVault());
    if (compat.isActiveGM()) requireEngine();
  }
  if (game.system?.id !== "dnd5e") notify("warn", "Feito para o sistema dnd5e. Testes de perícia, idiomas e armadilhas não vão funcionar em outros sistemas.");
  Hooks.callAll(`${MODULE_ID}.ready`, api);
});

// Quando o GM responsável muda, o novo GM começa com o motor vazio e lê o cofre.
Hooks.on("userConnected", (user, connected) => {
  if (!game.user.isGM) return;
  if (!connected && user.isGM) {
    setTimeout(() => { if (compat.isActiveGM()) { requireEngine(); safely("Criar o cofre", () => store.ensureVault(), { quiet: true }); } }, 500);
  }
  if (connected) store.flushSessions();
});

// Painel do GM se atualiza quando o cofre muda.
Hooks.on("updateJournalEntry", doc => {
  if (!game.user.isGM || doc.getFlag(MODULE_ID, "vault") !== true) return;
  const app = foundry.applications.instances?.get?.(`${MODULE_ID}-manager`);
  if (app?.rendered) app.render();
});

// Não deixa o cofre ser apagado sem aviso.
Hooks.on("preDeleteJournalEntry", doc => {
  if (doc.getFlag(MODULE_ID, "vault") === true) {
    log.warn(`O cofre de ${MODULE_TITLE} foi apagado: todos os enigmas e o progresso se perdem.`);
  }
});

// Grava o progresso pendente antes de fechar a aba.
window.addEventListener("beforeunload", () => { try { store.flushSessions(); } catch { /* ignora */ } });
