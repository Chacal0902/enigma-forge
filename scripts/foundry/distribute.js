/**
 * Distribuição de enigmas (v1.4): como item no inventário dos personagens ou como objeto
 * interativo na cena (um tile que os jogadores clicam). A permissão de quem pode abrir
 * (todos ou jogadores escolhidos) fica na definição e é conferida pelo motor no Mestre.
 */
import { MODULE_ID, log, notify } from "../constants.js";
import { t as tr } from "../i18n.js";
import { resolveActor } from "./dnd5e.js";

export const ITEM_FLAG = "puzzleItem";
export const OBJECT_FLAG = "puzzleObject";
export const DEFAULT_ITEM_IMG = "icons/svg/item-bag.svg";
export const DEFAULT_OBJECT_IMG = "icons/svg/chest.svg";

let openPuzzle = null; // injetado pelo main.js

const safeImg = v => (typeof v === "string" && v.trim() && !/^\s*javascript:/i.test(v) ? v.trim().slice(0, 500) : null);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ------------------------------------------------------------------ */
/* Itens no inventário                                                 */
/* ------------------------------------------------------------------ */

/** Dados do item (tipo "loot" do dnd5e) que carrega o enigma. */
export function puzzleItemData(def, { name, img, consumeOnSolve = false, text = "" } = {}) {
  const title = String(name || def.title || def.name || tr("Enigma")).slice(0, 120);
  const body = text ? `<p>${esc(text)}</p>` : "";
  return {
    name: title,
    type: "loot",
    img: safeImg(img) ?? DEFAULT_ITEM_IMG,
    system: { description: { value: `${body}<p>@Enigma[${def.id}]{${esc(tr("Examinar"))}}</p>` } },
    flags: { [MODULE_ID]: { [ITEM_FLAG]: { puzzleId: def.id, consumeOnSolve: !!consumeOnSolve } } }
  };
}

export function itemPuzzleId(item) {
  try { return item?.getFlag?.(MODULE_ID, ITEM_FLAG)?.puzzleId ?? null; } catch { return null; }
}

/** Entrega o item do enigma a cada actor. Devolve quantos itens foram criados. */
export async function givePuzzleItem(def, actorUuids, opts = {}) {
  if (!game.user.isGM) throw new Error(tr("Só o Mestre pode fazer isso."));
  const data = puzzleItemData(def, opts);
  let n = 0;
  for (const uuid of [...new Set(actorUuids ?? [])]) {
    const actor = await fromUuid(uuid);
    if (!actor || actor.documentName !== "Actor") { notify("warn", tr("Personagem não encontrado: {0}", { 0: uuid })); continue; }
    const created = await actor.createEmbeddedDocuments("Item", [foundry.utils.deepClone(data)]);
    n += created?.length ?? 0;
  }
  return n;
}

/** Itens do enigma nos actors do mundo (fichas de personagens e NPCs). */
export function listPuzzleItems(puzzleId) {
  const out = [];
  for (const actor of game.actors ?? []) {
    for (const item of actor.items ?? []) {
      if (itemPuzzleId(item) === puzzleId) out.push({ uuid: item.uuid, item, actor, name: item.name, actorName: actor.name });
    }
  }
  return out;
}

export async function removePuzzleItem(uuid) {
  const item = await fromUuid(uuid);
  if (item?.documentName === "Item") await item.delete();
}

/* ------------------------------------------------------------------ */
/* Objetos na cena (tiles)                                             */
/* ------------------------------------------------------------------ */

export function objectFlag(tileDoc) {
  try { return tileDoc?.getFlag?.(MODULE_ID, OBJECT_FLAG) ?? null; } catch { return null; }
}

/** Cria um tile clicável no centro da tela (ou na posição pedida). */
export async function placePuzzleObject(def, { img, size = 1, range = 2, hideOnSolve = false, hidden = false, x = null, y = null, scene = null } = {}) {
  if (!game.user.isGM) throw new Error(tr("Só o Mestre pode fazer isso."));
  const sc = scene ?? canvas?.scene;
  if (!sc) throw new Error(tr("Abra uma cena antes de colocar o objeto."));
  const grid = sc.grid?.size ?? canvas?.grid?.size ?? 100;
  const side = Math.round(Math.max(0.25, Math.min(10, Number(size) || 1)) * grid);
  let cx = x, cy = y;
  if (cx === null || cy === null) {
    const pivot = canvas?.stage?.pivot;
    cx = pivot?.x ?? (sc.width ?? side * 4) / 2;
    cy = pivot?.y ?? (sc.height ?? side * 4) / 2;
  }
  const data = {
    texture: { src: safeImg(img) ?? DEFAULT_OBJECT_IMG },
    x: Math.round(cx - side / 2), y: Math.round(cy - side / 2), width: side, height: side,
    hidden: !!hidden,
    flags: { [MODULE_ID]: { [OBJECT_FLAG]: { puzzleId: def.id, range: Math.max(0, Math.min(99, Number(range) || 0)), hideOnSolve: !!hideOnSolve } } }
  };
  const [tile] = await sc.createEmbeddedDocuments("Tile", [data]);
  return tile;
}

export function listPuzzleObjects(puzzleId) {
  const out = [];
  for (const scene of game.scenes ?? []) {
    for (const tile of scene.tiles ?? []) {
      if (objectFlag(tile)?.puzzleId === puzzleId) out.push({ uuid: tile.uuid, tile, scene, sceneName: scene.name });
    }
  }
  return out;
}

export async function removePuzzleObject(uuid) {
  const tile = await fromUuid(uuid);
  if (tile?.documentName === "Tile") await tile.delete();
}

/* ------------------------------------------------------------------ */
/* Ao resolver (roda no Mestre)                                        */
/* ------------------------------------------------------------------ */

export async function onPuzzleSolved(def, ctx = {}) {
  // Itens "de uso único": somem do inventário de quem resolveu (ou de todos, se o progresso é compartilhado).
  try {
    const items = listPuzzleItems(def.id).filter(x => x.item.getFlag(MODULE_ID, ITEM_FLAG)?.consumeOnSolve);
    let only = null;
    if (def.rules?.scope === "user" && ctx.userId) {
      const user = game.users?.get(ctx.userId);
      only = user ? resolveActor(user, ctx.actorUuid)?.uuid ?? null : null;
    }
    for (const x of items) if (!only || x.actor.uuid === only) await x.item.delete();
  } catch (err) { log.error("Itens de enigma", err); }
  // Objetos na cena que somem ao resolver (só com progresso compartilhado).
  try {
    if (def.rules?.scope !== "user") {
      for (const x of listPuzzleObjects(def.id)) {
        if (objectFlag(x.tile)?.hideOnSolve && !x.tile.hidden) await x.tile.update({ hidden: true });
      }
    }
  } catch (err) { log.error("Objetos de enigma", err); }
}

/* ------------------------------------------------------------------ */
/* Interação (roda em todos os clientes)                               */
/* ------------------------------------------------------------------ */

function controlledToken() {
  return canvas?.tokens?.controlled?.[0] ?? game.user?.character?.getActiveTokens?.()[0] ?? null;
}

/** Distância em quadrados entre o token do usuário e o tile (borda a borda, aproximada). */
export function tileDistance(tileDoc, token) {
  const grid = canvas?.grid?.size ?? 100;
  const c = token.center ?? { x: token.x, y: token.y };
  const dx = Math.max(tileDoc.x - c.x, 0, c.x - (tileDoc.x + tileDoc.width));
  const dy = Math.max(tileDoc.y - c.y, 0, c.y - (tileDoc.y + tileDoc.height));
  return Math.hypot(dx, dy) / grid;
}

/** Tenta abrir o enigma de um objeto da cena, conferindo o alcance. */
export function interactWithObject(tileDoc) {
  const flag = objectFlag(tileDoc);
  if (!flag?.puzzleId) return false;
  if (!game.user.isGM && flag.range > 0) {
    const token = controlledToken();
    if (!token) { notify("info", "Selecione o seu token para interagir com o objeto."); return true; }
    if (tileDistance(tileDoc, token) > flag.range + 0.01) { notify("info", "Chegue mais perto para interagir."); return true; }
  }
  openPuzzle?.(flag.puzzleId, { source: tileDoc.uuid });
  return true;
}

function pointToCanvas(ev) {
  try {
    if (typeof canvas.canvasCoordinatesFromClient === "function") return canvas.canvasCoordinatesFromClient({ x: ev.clientX, y: ev.clientY });
  } catch { /* segue para o cálculo manual */ }
  const rect = canvasView().getBoundingClientRect();
  const pt = { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
  return canvas.stage.worldTransform.applyInverse(pt);
}

/** Objeto de enigma sob o ponto (o de cima, se houver vários). */
export function objectAt(point) {
  const tiles = canvas?.tiles?.placeables ?? [];
  for (let i = tiles.length - 1; i >= 0; i--) {
    const d = tiles[i].document;
    if (!objectFlag(d)?.puzzleId) continue;
    if (d.hidden && !game.user.isGM) continue;
    if (point.x >= d.x && point.x <= d.x + d.width && point.y >= d.y && point.y <= d.y + d.height) return d;
  }
  return null;
}

function tokenAt(point) {
  for (const tk of canvas?.tokens?.placeables ?? []) {
    if (!tk.visible) continue;
    const d = tk.document;
    const w = tk.w ?? d.width * (canvas.grid?.size ?? 100), hh = tk.h ?? d.height * (canvas.grid?.size ?? 100);
    if (point.x >= d.x && point.x <= d.x + w && point.y >= d.y && point.y <= d.y + hh) return tk;
  }
  return null;
}

// PIXI 7 usa app.view; PIXI 8 renomeou para app.canvas. O Foundry também dá id "board" ao elemento.
const canvasView = () => canvas?.app?.view ?? canvas?.app?.canvas ?? document.getElementById("board");

let detach = null;
function attachCanvasListeners() {
  detach?.();
  const view = canvasView();
  if (!view) return;
  let down = null;
  const onDown = ev => {
    if (ev.button !== 0) { down = null; return; }
    down = { x: ev.clientX, y: ev.clientY, t: Date.now() };
  };
  const onUp = ev => {
    const start = down;
    down = null;
    if (!start || ev.button !== 0) return;
    if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) > 6 || Date.now() - start.t > 600) return; // arrastou
    try {
      const layer = canvas.activeLayer?.options?.name ?? canvas.activeLayer?.name ?? "";
      if (/tiles/i.test(layer)) return; // o Mestre editando tiles
      const p = pointToCanvas(ev);
      if (tokenAt(p)) return; // clique num token tem prioridade
      const tile = objectAt(p);
      if (tile) interactWithObject(tile);
    } catch (err) { log.error("Clique em objeto de enigma", err); }
  };
  let lastMove = 0;
  const onMove = ev => {
    const now = Date.now();
    if (now - lastMove < 80) return;
    lastMove = now;
    try {
      const over = !!objectAt(pointToCanvas(ev));
      view.classList.toggle("ef-over-object", over);
    } catch { /* ignora */ }
  };
  view.addEventListener("pointerdown", onDown);
  view.addEventListener("pointerup", onUp);
  view.addEventListener("pointermove", onMove);
  detach = () => {
    view.removeEventListener("pointerdown", onDown);
    view.removeEventListener("pointerup", onUp);
    view.removeEventListener("pointermove", onMove);
    view.classList.remove("ef-over-object");
    detach = null;
  };
}

/** Objeto de enigma mais próximo do token (para o atalho de teclado). */
export function nearestPuzzleObject() {
  const token = controlledToken();
  if (!token) return null;
  let best = null, bestDist = Infinity;
  for (const tile of canvas?.tiles?.placeables ?? []) {
    const d = tile.document;
    const flag = objectFlag(d);
    if (!flag?.puzzleId || (d.hidden && !game.user.isGM)) continue;
    const dist = tileDistance(d, token);
    if (flag.range > 0 && dist > flag.range + 0.01) continue;
    if (dist < bestDist) { best = d; bestDist = dist; }
  }
  return best;
}

export function registerDistributeHooks(openFn) {
  openPuzzle = openFn;

  // Usar o item (atividade ou cartão no chat) abre o enigma em vez disso.
  const gate = item => {
    const id = itemPuzzleId(item);
    if (!id) return undefined;
    openPuzzle?.(id, { source: item.uuid });
    return false;
  };
  Hooks.on("dnd5e.preUseActivity", activity => { try { return gate(activity?.item); } catch (err) { log.error(err); return undefined; } });
  Hooks.on("dnd5e.preUseItem", item => { try { return gate(item); } catch (err) { log.error(err); return undefined; } });
  Hooks.on("dnd5e.preDisplayCard", item => { try { return gate(item); } catch (err) { log.error(err); return undefined; } });
  Hooks.on("dnd5e.preDisplayCardV2", (item) => { try { return gate(item); } catch (err) { log.error(err); return undefined; } });

  // Ficha do item: faixa com botão "Interagir com o enigma".
  const decorate = (app, element) => {
    try {
      const doc = app?.document;
      if (doc?.documentName !== "Item") return;
      const id = itemPuzzleId(doc);
      const html = element instanceof HTMLElement ? element : element?.[0];
      if (!html) return;
      html.querySelectorAll(".ef-item-banner").forEach(e => e.remove());
      if (!id) return;
      const content = html.querySelector(".window-content") ?? html;
      const banner = document.createElement("div");
      banner.className = "ef-item-banner enigma-forge";
      const label = document.createElement("span");
      label.textContent = tr("Este item guarda um enigma.");
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ef-btn ef-btn-primary";
      b.innerHTML = '<i class="fa-solid fa-puzzle-piece"></i> ';
      b.append(document.createTextNode(tr("Interagir")));
      b.addEventListener("click", ev => { ev.preventDefault(); ev.stopPropagation(); openPuzzle?.(id, { source: doc.uuid }); });
      banner.append(label, b);
      content.prepend(banner);
    } catch (err) { log.error("Faixa do item de enigma", err); }
  };
  Hooks.on("renderDocumentSheetV2", decorate);
  Hooks.on("renderItemSheet", decorate);

  // Objetos na cena.
  Hooks.on("canvasReady", () => attachCanvasListeners());
  Hooks.on("canvasTearDown", () => detach?.());
  if (canvas?.ready) attachCanvasListeners();
}
