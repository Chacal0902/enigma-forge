/**
 * Consequências automáticas, executadas pelo GM responsável quando o puzzle é
 * resolvido, quando alguém erra ou quando o puzzle bloqueia.
 * Cada consequência é isolada: se uma falhar, as outras continuam.
 */
import { MODULE_ID, log, notify, compat } from "../constants.js";
import { resolveActor } from "./dnd5e.js";
import { unlockDocument, relockDocument } from "./locks.js";
import { escapeHTML } from "../logic/util.js";
import { t as tr } from "../i18n.js";

let hooks = { emit: null, reset: null };
export function configureConsequences(h) { hooks = { ...hooks, ...h }; }

const EVENT_LABEL = { success: "resolvido", failure: "erro", lockout: "bloqueio" };

export async function runConsequences(def, event, ctx = {}) {
  const list = def.consequences?.[event] ?? [];
  for (const c of list) {
    const run = async () => {
      try {
        await HANDLERS[c.kind]?.(c, def, ctx);
      } catch (err) {
        log.error(`Consequência ${c.kind} (${EVENT_LABEL[event]}) falhou`, err);
        notify("warn", tr("A consequência “{0}” do puzzle “{1}” falhou: {2}", { 0: c.kind, 1: def.name, 2: err.message }));
      }
    };
    if (c.delay > 0) setTimeout(run, c.delay);
    else await run();
  }
}

/* ------------------------------ alvos ------------------------------ */

function solverActor(ctx) {
  const user = game.users.get(ctx.userId);
  if (!user) return null;
  return resolveActor(user, ctx.actorUuid);
}

function targetActors(c, ctx) {
  if (c.target === "party") {
    const onScene = canvas?.scene?.tokens?.filter(t => t.actor?.hasPlayerOwner && t.actor.type === "character").map(t => t.actor) ?? [];
    const set = new Set(onScene.length ? onScene : game.users.filter(u => !u.isGM && u.character).map(u => u.character));
    return [...set];
  }
  const a = solverActor(ctx);
  return a ? [a] : [];
}

function tokenDocsFor(actors) {
  const out = [];
  for (const a of actors) {
    const t = a.getActiveTokens?.(false, true)?.[0];
    if (t) out.push(t);
  }
  return out;
}

async function getDoc(uuid, expected) {
  const doc = await fromUuid(uuid);
  if (!doc) throw new Error(`não encontrei ${uuid}`);
  if (expected && !expected.includes(doc.documentName)) throw new Error(`${uuid} é um ${doc.documentName}, esperado ${expected.join("/")}`);
  return doc;
}

/* ---------------------------- tratadores ---------------------------- */

const HANDLERS = {
  async chat(c, def) {
    const gmIds = game.users.filter(u => u.isGM).map(u => u.id);
    await ChatMessage.create({
      content: `<div class="ef-chat">${c.text}</div>`,
      speaker: { alias: def.title || def.name },
      whisper: c.gmOnly ? gmIds : []
    });
  },

  async door(c) {
    const wall = await getDoc(c.uuid, ["Wall"]);
    if (!(wall.door > 0)) throw new Error("a parede não é uma porta");
    const S = CONST.WALL_DOOR_STATES;
    const ds = { open: S.OPEN, closed: S.CLOSED, locked: S.LOCKED }[c.doorState];
    await wall.update({ ds });
  },

  async unlock(c) {
    await unlockDocument(c.uuid, {});
  },

  async lock(c) {
    await relockDocument(c.uuid);
  },

  async tile(c) {
    const tile = await getDoc(c.uuid, ["Tile", "Drawing", "Token", "AmbientLight", "AmbientSound", "Note"]);
    if (["AmbientLight", "AmbientSound"].includes(tile.documentName)) await tile.update({ hidden: !c.visible });
    else await tile.update({ hidden: !c.visible });
  },

  async sound(c) {
    const AH = compat.AudioHelper;
    if (!AH?.play) throw new Error("AudioHelper indisponível");
    await AH.play({ src: c.src, volume: c.volume ?? 0.8, loop: false, autoplay: true }, true);
  },

  async macro(c, def, ctx) {
    const macro = await getDoc(c.uuid, ["Macro"]);
    const actor = solverActor(ctx);
    await macro.execute({ puzzleId: def.id, puzzle: def.name, userId: ctx.userId ?? null, actor, actorUuid: actor?.uuid ?? null });
  },

  async trap(c, def, ctx) {
    const item = await getDoc(c.uuid, ["Item"]);
    if (!item.actor) throw new Error("o item da armadilha precisa estar num actor (ex.: um NPC “Armadilhas”)");
    const activities = item.system?.activities;
    const activity = (c.activity && (activities?.get?.(c.activity) ?? activities?.find?.(a => a.identifier === c.activity || a.name === c.activity)))
      ?? activities?.contents?.[0] ?? null;
    const tokens = tokenDocsFor(targetActors(c, ctx));
    const midi = globalThis.MidiQOL;
    if (game.modules.get("midi-qol")?.active && activity && typeof midi?.completeActivityUse === "function") {
      await midi.completeActivityUse(activity, {
        midiOptions: {
          targetUuids: tokens.map(t => t.uuid),
          ignoreUserTargets: true,
          // Mesmas opções que o próprio MidiQOL usa para efeitos automáticos (overtime).
          autoRollAttack: true, autoRollDamage: "onHit",
          fastForwardAttack: true, fastForwardDamage: true,
          workflowOptions: { targetConfirmation: "none" }
        }
      }, { configure: false }, {});
      return;
    }
    // Sem MidiQOL: mira os tokens pelo GM e usa a atividade pelo fluxo normal do dnd5e.
    try {
      if (canvas?.tokens?.setTargets) canvas.tokens.setTargets(tokens.map(t => t.id));
      else {
        for (const t of game.user.targets) t.setTarget(false, { releaseOthers: false });
        for (const td of tokens) td.object?.setTarget(true, { releaseOthers: false });
      }
    } catch (err) { log.warn("Não consegui mirar os alvos da armadilha", err); }
    if (activity?.use) await activity.use({}, { configure: false }, {});
    else if (item.use) await item.use({}, { configure: false }, {});
    else throw new Error("o item não tem atividade utilizável");
  },

  async damage(c, def, ctx) {
    const actors = targetActors(c, ctx);
    if (!actors.length) throw new Error("nenhum personagem alvo encontrado");
    for (const actor of actors) {
      const roll = await new Roll(c.formula).evaluate();
      await roll.toMessage({ speaker: { alias: def.title || def.name }, flavor: `${escapeHTML(actor.name)} sofre dano (${escapeHTML(c.damageType)})` });
      if (typeof actor.applyDamage === "function") {
        await actor.applyDamage([{ value: roll.total, type: c.damageType, properties: new Set() }]);
      } else {
        const hp = actor.system?.attributes?.hp;
        if (hp) await actor.update({ "system.attributes.hp.value": Math.max(0, hp.value - roll.total) });
      }
    }
  },

  async condition(c, def, ctx) {
    const actors = targetActors(c, ctx);
    if (!actors.length) throw new Error("nenhum personagem alvo encontrado");
    const exists = (CONFIG.statusEffects ?? []).some(s => s.id === c.status);
    if (!exists) throw new Error(`a condição “${c.status}” não existe`);
    for (const actor of actors) await actor.toggleStatusEffect(c.status, { active: !c.remove });
  },

  async grant(c, def, ctx) {
    const item = await getDoc(c.uuid, ["Item"]);
    const actors = targetActors(c, ctx);
    if (!actors.length) throw new Error("nenhum personagem para receber o item");
    const ip = itemPiles();
    for (const actor of actors) {
      if (ip?.addItems) {
        // Com Item Piles, itens iguais se empilham em vez de duplicar.
        await ip.addItems(actor, [{ item: item.toObject(), quantity: c.quantity ?? 1 }]);
        await ChatMessage.create({ content: `<div class="ef-chat"><strong>${escapeHTML(actor.name)}</strong> recebeu <strong>${escapeHTML(item.name)}</strong>${c.quantity > 1 ? ` ×${c.quantity}` : ""}.</div>`, speaker: { alias: def.title || def.name } });
        continue;
      }
      const data = item.toObject();
      delete data._id;
      if (data.system && "quantity" in data.system) data.system.quantity = c.quantity ?? 1;
      foundry.utils.setProperty(data, `flags.${MODULE_ID}.grantedBy`, def.id);
      await actor.createEmbeddedDocuments("Item", [data]);
      await ChatMessage.create({ content: `<div class="ef-chat"><strong>${escapeHTML(actor.name)}</strong> recebeu <strong>${escapeHTML(item.name)}</strong>${c.quantity > 1 ? ` ×${c.quantity}` : ""}.</div>`, speaker: { alias: def.title || def.name } });
    }
  },

  async journal(c) {
    const doc = await getDoc(c.uuid, ["JournalEntry", "JournalEntryPage"]);
    const L = CONST.DOCUMENT_OWNERSHIP_LEVELS;
    if (doc.documentName === "JournalEntryPage") {
      if ((doc.ownership?.default ?? -1) < L.OBSERVER) await doc.update({ "ownership.default": L.OBSERVER });
      const parent = doc.parent;
      if (parent && (parent.ownership?.default ?? 0) < L.LIMITED) await parent.update({ "ownership.default": L.LIMITED });
    } else if ((doc.ownership?.default ?? 0) < L.OBSERVER) {
      await doc.update({ "ownership.default": L.OBSERVER });
    }
    try { await unlockDocument(doc.uuid, {}); } catch { /* sem fechadura */ }
    if (c.show) setTimeout(() => hooks.emit?.("openDocument", { uuid: doc.uuid }), 400);
  },

  async reset(c, def) {
    await hooks.reset?.(def.id);
  },

  /* ------------------------- integrações (v1.2) ------------------------- */

  async currency(c, def, ctx) {
    const actors = targetActors(c, ctx);
    if (!actors.length) throw new Error("nenhum personagem alvo encontrado");
    const ip = itemPiles();
    for (const actor of actors) {
      if (ip?.addCurrencies && ip?.removeCurrencies) {
        if (c.remove) await ip.removeCurrencies(actor, c.currency);
        else await ip.addCurrencies(actor, c.currency);
      } else {
        const known = CONFIG.DND5E?.currencies ?? {};
        const update = {};
        for (const [, qty, key] of c.currency.matchAll(/(\d+)\s*([a-z][a-z0-9_-]*)/g)) {
          if (!(key in known) && !(key in (actor.system?.currency ?? {}))) throw new Error(`a moeda “${key}” não existe (use ${Object.keys(known).join(", ")})`);
          const cur = Number(foundry.utils.getProperty(actor, `system.currency.${key}`)) || 0;
          update[`system.currency.${key}`] = Math.max(0, cur + (c.remove ? -1 : 1) * Number(qty));
        }
        await actor.update(update);
      }
      await ChatMessage.create({ content: `<div class="ef-chat"><strong>${escapeHTML(actor.name)}</strong> ${c.remove ? "perdeu" : "recebeu"} <strong>${escapeHTML(c.currency)}</strong>.</div>`, speaker: { alias: def.title || def.name } });
    }
  },

  async pile(c, def, ctx) {
    const ip = itemPiles();
    if (!ip) throw new Error("o módulo Item Piles não está ativo");
    const doc = await getDoc(c.uuid, ["Actor", "Token"]);
    const target = doc;
    switch (c.pileAction) {
      case "unlock": return ip.unlockItemPile(target);
      case "lock": return ip.lockItemPile(target);
      case "open": return ip.openItemPile(target);
      case "close": return ip.closeItemPile(target);
      case "addItem": {
        const item = await getDoc(c.itemUuid, ["Item"]);
        return ip.addItems(target, [{ item: item.toObject(), quantity: c.quantity ?? 1 }]);
      }
      case "addCurrency": return ip.addCurrencies(target, c.currency);
      case "openFor": {
        // Abre a janela da pilha para quem resolveu.
        await unlockDocument(doc.uuid, {}).catch(() => {});
        return hooks.emit?.("openPile", { uuid: doc.uuid, userId: ctx.userId ?? null });
      }
    }
  },

  async alcohol(c, def, ctx) {
    const actors = targetActors(c, ctx);
    if (!actors.length) throw new Error("nenhum personagem alvo encontrado");
    const api = game.modules.get("dnd5e-alcohol");
    if (!api?.active) throw new Error("o módulo Alcohol system não está ativo");
    const fns = api.api ?? {};
    for (const actor of actors) {
      // As funções do módulo aceitam token ou actor. Sem elas, mexe direto no flag do módulo.
      const cur = Number(actor.getFlag("dnd5e-alcohol", "inebriation")) || 0;
      if (c.alcoholMode === "reset") {
        if (typeof fns.reset_inebriation_macro === "function") await fns.reset_inebriation_macro(actor);
        else await actor.setFlag("dnd5e-alcohol", "inebriation", 0);
      } else if (c.alcoholMode === "remove") {
        if (typeof fns.decrease_inebriation_macro === "function") await fns.decrease_inebriation_macro(actor, c.points);
        else await actor.setFlag("dnd5e-alcohol", "inebriation", Math.max(0, cur - c.points));
      } else if (typeof fns.increase_inebriation_macro === "function") await fns.increase_inebriation_macro(actor, c.points);
      else await actor.setFlag("dnd5e-alcohol", "inebriation", cur + c.points);
    }
  },

  async counter(c, def, ctx) {
    const mod = game.modules.get("custom-dnd5e");
    const api = mod?.api?.counters;
    if (!mod?.active || !api) throw new Error("o módulo Custom D&D 5e não está ativo");
    const actors = targetActors(c, ctx);
    if (!actors.length) throw new Error("nenhum personagem alvo encontrado");
    const key = `counters.${c.counterKey}`;
    for (const actor of actors) {
      let type = null;
      try { type = api.getCounters?.(actor, key)?.type ?? null; } catch { type = null; }
      const n = Math.abs(c.amount ?? 1);
      const call = (name, ...args) => {
        if (typeof api[name] !== "function") throw new Error(`a função ${name} não existe nesta versão do Custom D&D 5e`);
        return api[name](actor, key, ...args);
      };
      switch (c.counterMode) {
        case "check": await call("checkCheckbox"); break;
        case "uncheck": await call("uncheckCheckbox"); break;
        case "toggle": await call("toggleCheckbox"); break;
        case "reset": await call("resetCounter"); break;
        case "set": await call(type === "fraction" ? "setFraction" : "setNumber", c.amount ?? 0); break;
        case "sub": await call(type === "fraction" ? "decreaseFraction" : "decreaseNumber", n); break;
        default: await call(type === "fraction" ? "increaseFraction" : "increaseNumber", n);
      }
    }
  }
};

/** API do Item Piles, se o módulo estiver ativo. */
function itemPiles() {
  return game.modules.get("item-piles")?.active ? game.itempiles?.API ?? null : null;
}
