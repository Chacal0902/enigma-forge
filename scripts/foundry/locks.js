/**
 * Fechaduras: prende um puzzle a uma porta, item, actor, token, journal ou página.
 * O jogador só passa quando o GM responsável confirma a solução.
 */
import { MODULE_ID, FLAGS, log, notify, compat } from "../constants.js";
import { store } from "./store.js";
import { t as tr } from "../i18n.js";

export const LOCKABLE = ["Wall", "Item", "Actor", "Token", "JournalEntry", "JournalEntryPage"];

export function getSetting(key) {
  try { return game.settings.get(MODULE_ID, key); } catch { return undefined; }
}

/** Lê a fechadura de um documento (ou do token/entrada pai quando faz sentido). */
export function getLock(doc) {
  if (!doc) return null;
  const own = doc.getFlag?.(MODULE_ID, FLAGS.lock);
  if (own?.puzzleId) return { doc, lock: own };
  if (doc.documentName === "Actor" && doc.isToken && doc.token) {
    const t = doc.token.getFlag?.(MODULE_ID, FLAGS.lock);
    if (t?.puzzleId) return { doc: doc.token, lock: t };
  }
  if (doc.documentName === "JournalEntryPage" && doc.parent) {
    const p = doc.parent.getFlag?.(MODULE_ID, FLAGS.lock);
    if (p?.puzzleId) return { doc: doc.parent, lock: p };
  }
  return null;
}

export function isLockedFor(doc, user = game.user) {
  const found = getLock(doc);
  if (!found) return false;
  const { lock } = found;
  if (user.isGM && getSetting("gmBypass") !== false) return false;
  if (lock.unlocked) return false;
  if (Array.isArray(lock.users) && lock.users.includes(user.id)) return false;
  return true;
}

async function resolveDoc(uuid) {
  const doc = await fromUuid(uuid);
  if (!doc) throw new Error(`Documento não encontrado: ${uuid}`);
  if (!LOCKABLE.includes(doc.documentName)) throw new Error(`Não é possível trancar um ${doc.documentName}. Use porta, item, actor, token, journal ou página.`);
  return doc;
}

/** GM: tranca um documento com um puzzle. */
export async function lockDocument(uuid, puzzleId) {
  if (!game.user.isGM) throw new Error("Só o Mestre pode trancar documentos.");
  const def = store.getDefinition(puzzleId);
  if (!def) throw new Error("Puzzle não encontrado.");
  const doc = await resolveDoc(uuid);
  if (doc.documentName === "Wall" && !(doc.door > 0)) throw new Error("Essa parede não é uma porta.");
  const lock = { puzzleId, unlocked: false, users: [] };
  const update = { [`flags.${MODULE_ID}.${FLAGS.lock}`]: lock };
  if (doc.documentName === "Wall") update.ds = CONST.WALL_DOOR_STATES.LOCKED;
  await doc.update(update);
  if (!def.targets.includes(doc.uuid)) {
    await store._mutateDefs(defs => {
      const d = defs[puzzleId];
      if (d && !d.targets.includes(doc.uuid)) d.targets.push(doc.uuid);
      return defs;
    });
  }
  return doc;
}

/** GM: destranca (para todos ou para um usuário). */
export async function unlockDocument(uuid, { userId = null, openDoor = false } = {}) {
  if (!game.user.isGM) throw new Error("Só o Mestre pode destrancar documentos.");
  const doc = await fromUuid(uuid);
  if (!doc) { log.warn("Alvo da fechadura não existe mais", uuid); return; }
  const found = getLock(doc);
  const target = found?.doc ?? doc;
  const lock = foundry.utils.deepClone(found?.lock ?? { puzzleId: null, unlocked: false, users: [] });
  const update = {};
  if (target.documentName === "Wall") {
    lock.unlocked = true;
    const S = CONST.WALL_DOOR_STATES;
    if (target.ds === S.LOCKED || openDoor) update.ds = openDoor ? S.OPEN : S.CLOSED;
  } else if (userId) {
    lock.users = [...new Set([...(lock.users ?? []), userId])];
  } else {
    lock.unlocked = true;
  }
  if (found) update[`flags.${MODULE_ID}.${FLAGS.lock}`] = lock;
  if (Object.keys(update).length) await target.update(update);
}

/** GM: tranca de novo (zera quem já tinha aberto). */
export async function relockDocument(uuid) {
  if (!game.user.isGM) throw new Error("Só o Mestre pode trancar documentos.");
  const doc = await fromUuid(uuid);
  const found = getLock(doc);
  if (!found) throw new Error("Esse documento não tem fechadura.");
  const update = { [`flags.${MODULE_ID}.${FLAGS.lock}`]: { ...found.lock, unlocked: false, users: [] } };
  if (found.doc.documentName === "Wall") update.ds = CONST.WALL_DOOR_STATES.LOCKED;
  await found.doc.update(update);
}

/** GM: remove a fechadura por completo. */
export async function removeLock(uuid) {
  if (!game.user.isGM) throw new Error("Só o Mestre pode remover fechaduras.");
  const doc = await fromUuid(uuid);
  if (doc) {
    const found = getLock(doc);
    const target = found?.doc ?? doc;
    // Sobrescreve com null em vez de apagar a chave: funciona igual em todas as versões.
    await target.update({ [`flags.${MODULE_ID}.${FLAGS.lock}`]: null });
  }
  await store._mutateDefs(defs => {
    for (const d of Object.values(defs)) d.targets = (d.targets ?? []).filter(t => t !== uuid);
    return defs;
  });
}

/** Chamado pelo motor quando o puzzle é resolvido. */
export async function unlockTargets(def, ctx) {
  const userId = def.rules.scope === "user" ? ctx.userId : null;
  for (const uuid of def.targets ?? []) {
    try {
      await unlockDocument(uuid, { userId, openDoor: def.rules.openDoor });
    } catch (err) {
      log.error("Falha ao destrancar", uuid, err);
      notify("warn", tr("Não consegui destrancar {0}: {1}", { 0: uuid, 1: err.message }));
    }
  }
}

/* ------------------------------------------------------------------ */
/* Ganchos de interface (rodam em todos os clientes)                   */
/* ------------------------------------------------------------------ */

let openPuzzle = null; // injetado pelo main.js para evitar import circular

export function registerLockHooks(openFn) {
  openPuzzle = openFn;
  wrapDoorControl();

  // Itens: impede usar atividades de item trancado (cobre MidiQOL, que usa o mesmo fluxo).
  Hooks.on("dnd5e.preUseActivity", activity => {
    try {
      const item = activity?.item;
      if (item && isLockedFor(item)) {
        const { lock } = getLock(item);
        notify("info", "Este item está trancado por um enigma.");
        openPuzzle?.(lock.puzzleId, { source: item.uuid });
        return false;
      }
    } catch (err) { log.error("preUseActivity", err); }
    return undefined;
  });

  // Item Piles: uma pilha (baú, cadáver, loja) trancada por enigma só abre depois de resolver.
  const pileGate = (...docs) => {
    try {
      for (const d of docs) {
        if (!d || typeof d !== "object") continue;
        const candidates = [d, d.actor, d.token, d.document].filter(Boolean);
        for (const c of candidates) {
          if (c.getFlag && isLockedFor(c)) {
            const { lock } = getLock(c);
            openPuzzle?.(lock.puzzleId, { source: c.uuid });
            return false;
          }
        }
      }
    } catch (err) { log.error("Item Piles", err); }
    return undefined;
  };
  Hooks.on("item-piles-preClickItemPile", (pile, interactor) => pileGate(pile));
  Hooks.on("item-piles-preRenderInterface", (target, inspecting) => pileGate(target));

  // Fichas: cobre o conteúdo com o painel de fechadura.
  const onRender = (app, element) => {
    try { decorateSheet(app, element); } catch (err) { log.error("Falha ao decorar ficha", err); }
  };
  Hooks.on("renderDocumentSheetV2", onRender);
  Hooks.on("renderDocumentSheet", onRender); // fichas antigas (Application v1), se houver

  // Atualiza fichas abertas quando a fechadura muda.
  for (const name of ["Item", "Actor", "Token", "JournalEntry", "JournalEntryPage"]) {
    Hooks.on(`update${name}`, (doc, changes) => {
      if (!foundry.utils.hasProperty(changes, `flags.${MODULE_ID}`)) return;
      rerenderSheetsOf(doc);
    });
  }
}

function rerenderSheetsOf(doc) {
  const docs = new Set([doc]);
  if (doc.documentName === "Token" && doc.actor) docs.add(doc.actor);
  if (doc.documentName === "JournalEntry") for (const p of doc.pages ?? []) docs.add(p);
  for (const d of docs) {
    try { if (d.sheet?.rendered) d.sheet.render(); } catch { /* ignora */ }
  }
}

function decorateSheet(app, element) {
  const doc = app.document;
  if (!doc) return;
  const html = element instanceof HTMLElement ? element : element?.[0];
  if (!html) return;
  html.querySelectorAll(":scope .ef-lock-overlay").forEach(e => e.remove());

  // Páginas de journal trancadas individualmente dentro da janela do journal.
  if (doc.documentName === "JournalEntry" && !isLockedFor(doc)) {
    for (const page of doc.pages ?? []) {
      if (!page.getFlag(MODULE_ID, FLAGS.lock)?.puzzleId || !isLockedFor(page)) continue;
      const article = html.querySelector(`[data-page-id="${page.id}"]`);
      if (article) addOverlay(article, page);
    }
  }
  if (!isLockedFor(doc)) return;
  const content = html.querySelector(".window-content") ?? html;
  addOverlay(content, doc);
}

function addOverlay(container, doc) {
  const { lock } = getLock(doc);
  container.classList.add("ef-locked-host");
  const overlay = document.createElement("div");
  overlay.className = "ef-lock-overlay";
  overlay.innerHTML = `
    <div class="ef-lock-card">
      <i class="fa-solid fa-lock ef-lock-icon"></i>
      <p class="ef-lock-title">${tr("Trancado por um enigma")}</p>
      <button type="button" class="ef-btn ef-btn-primary"><i class="fa-solid fa-puzzle-piece"></i> ${tr("Tentar resolver")}</button>
    </div>`;
  overlay.querySelector("button").addEventListener("click", ev => {
    ev.preventDefault();
    ev.stopPropagation();
    openPuzzle?.(lock.puzzleId, { source: doc.uuid });
  });
  // Bloqueia cliques e teclas no conteúdo por baixo.
  for (const type of ["click", "dblclick", "contextmenu", "dragstart", "drop", "keydown"]) {
    overlay.addEventListener(type, ev => { if (!ev.target.closest("button")) { ev.stopPropagation(); if (type !== "keydown") ev.preventDefault(); } });
  }
  container.appendChild(overlay);
}

/* ---------------------- portas: clique na porta trancada ---------------------- */

function wrapDoorControl() {
  const cls = foundry.canvas?.containers?.DoorControl ?? globalThis.DoorControl;
  const target = foundry.canvas?.containers?.DoorControl
    ? "foundry.canvas.containers.DoorControl.prototype._onMouseDown"
    : "DoorControl.prototype._onMouseDown";
  if (typeof cls?.prototype?._onMouseDown !== "function") {
    log.warn("DoorControl._onMouseDown não encontrado: clique em portas trancadas não abrirá o puzzle. Use o atalho de teclado ou a API.");
    return;
  }
  const handler = function (wrapped, event, ...rest) {
    try {
      if (handleDoorClick(this.wall?.document, event)) return false;
    } catch (err) { log.error("Clique em porta", err); }
    return wrapped(event, ...rest);
  };
  if (game.modules.get("lib-wrapper")?.active && globalThis.libWrapper) {
    try {
      libWrapper.register(MODULE_ID, target, handler, "MIXED");
      return;
    } catch (err) {
      log.warn("libWrapper falhou, usando substituição direta", err);
    }
  }
  const original = cls.prototype._onMouseDown;
  cls.prototype._onMouseDown = function (...args) { return handler.call(this, original.bind(this), ...args); };
}

/** Devolve true se o clique foi consumido (não segue para o comportamento padrão). */
function handleDoorClick(wallDoc, event) {
  if (!wallDoc) return false;
  const lock = wallDoc.getFlag(MODULE_ID, FLAGS.lock);
  if (!lock?.puzzleId || lock.unlocked) return false;
  const button = event?.button ?? event?.data?.button ?? 0;
  if (button !== 0) return false;
  const locked = wallDoc.ds === CONST.WALL_DOOR_STATES.LOCKED;
  if (game.user.isGM) {
    const shift = event?.shiftKey ?? event?.data?.originalEvent?.shiftKey ?? false;
    if (shift) { openPuzzle?.(lock.puzzleId, { source: wallDoc.uuid }); return true; }
    return false;
  }
  if (!locked) return false;
  openPuzzle?.(lock.puzzleId, { source: wallDoc.uuid });
  return false; // deixa o Foundry tocar o som de porta trancada
}

/** Atalho: encontra a porta trancada por enigma mais próxima do token controlado. */
export function nearestLockedDoor(maxGridUnits = 2) {
  const token = canvas?.tokens?.controlled?.[0] ?? game.user.character?.getActiveTokens?.()[0];
  if (!token || !canvas?.walls) return null;
  const center = token.center;
  const size = canvas.grid?.size ?? 100;
  let best = null, bestDist = Infinity;
  for (const wall of canvas.walls.placeables) {
    const d = wall.document;
    const lock = d.getFlag(MODULE_ID, FLAGS.lock);
    if (!lock?.puzzleId || lock.unlocked || !(d.door > 0)) continue;
    const [x0, y0, x1, y1] = d.c;
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const dist = Math.hypot(mx - center.x, my - center.y);
    if (dist < bestDist) { best = d; bestDist = dist; }
  }
  if (!best || bestDist > maxGridUnits * size + size / 2) return null;
  return best;
}

export { compat };
