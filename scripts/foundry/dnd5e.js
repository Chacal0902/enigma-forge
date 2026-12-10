/**
 * Integração com o sistema dnd5e (6.x). Tudo é defensivo: se o sistema não for dnd5e,
 * ou se algum caminho de dados mudar, as funções devolvem valores neutros em vez de quebrar.
 */
import { log } from "../constants.js";

export const isDnd5e = () => game.system?.id === "dnd5e";

/**
 * Resolve o actor que um usuário está usando. Só aceita um actor que o usuário
 * realmente possua (OWNER). Caso contrário, usa o personagem atribuído ao usuário.
 */
export function resolveActor(user, actorUuid) {
  let actor = null;
  if (actorUuid && typeof actorUuid === "string") {
    try {
      const doc = fromUuidSync(actorUuid, { strict: false });
      actor = doc?.documentName === "Actor" ? doc : doc?.actor ?? null;
    } catch { actor = null; }
    if (actor && !user.isGM && !actor.testUserPermission(user, "OWNER")) actor = null;
  }
  return actor ?? user.character ?? null;
}

/** Atributos usados pelos minigames de revelação. */
export function actorStats(actor) {
  if (!actor) return { str: 0, dex: 0, int: 0, wis: 0, thief: 0, slt: 0, tools: {}, skills: {}, drunk: 0 };
  const sys = actor.system ?? {};
  const mod = k => Number(sys.abilities?.[k]?.mod) || 0;
  // Proficiência em todas as ferramentas (inclui as criadas pelo Custom D&D 5e).
  const tools = {};
  for (const [k, t] of Object.entries(sys.tools ?? {})) {
    const m = Number(t?.prof?.multiplier ?? t?.value ?? 0) || 0;
    tools[k] = Math.max(0, Math.min(2, m));
  }
  // Proficiência em perícias (0, 0.5, 1 ou 2): Prestidigitação ajuda a girar a gazua.
  const skills = {};
  for (const [k, sk] of Object.entries(sys.skills ?? {})) skills[k] = Math.max(0, Math.min(2, Number(sk?.value ?? sk?.proficient ?? 0) || 0));
  return { str: mod("str"), dex: mod("dex"), int: mod("int"), wis: mod("wis"), thief: tools.thief ?? 0, slt: skills.slt ?? 0, tools, skills, drunk: drunkLevel(actor) };
}

/**
 * Nível de embriaguez (módulo "Alcohol system for DnD 5e"): 0 sóbrio, 1 alegre (Tipsy),
 * 2 bêbado (Drunk), 3 muito bêbado (Wasted). Sem o módulo, sempre 0.
 */
export function drunkLevel(actor) {
  try {
    if (!actor || !game.modules.get("dnd5e-alcohol")?.active) return 0;
    const names = new Set((actor.effects?.contents ?? [...(actor.effects ?? [])]).map(e => String(e.name ?? "").toLowerCase()));
    if (names.has("wasted")) return 3;
    if (names.has("drunk")) return 2;
    if (names.has("tipsy")) return 1;
    return (Number(actor.getFlag?.("dnd5e-alcohol", "inebriation")) || 0) > 0 ? 1 : 0;
  } catch { return 0; }
}

function languageSet(actor) {
  const out = new Set();
  const langs = actor?.system?.traits?.languages;
  if (!langs) return out;
  const value = langs.value;
  const iter = value instanceof Set ? [...value] : Array.isArray(value) ? value : [];
  for (const k of iter) {
    const key = String(k).toLowerCase();
    out.add(key);
    out.add(key.split(":").pop());
  }
  for (const c of String(langs.custom ?? "").split(/[;,]/)) if (c.trim()) out.add(c.trim().toLowerCase());
  return out;
}

/** O usuário (pelo actor escolhido, pelo personagem dele ou por qualquer actor dele) conhece o idioma? */
export function knowsLanguage(user, actorUuid, language) {
  const want = String(language ?? "").trim().toLowerCase();
  if (!want) return false;
  const candidates = new Set();
  const main = resolveActor(user, actorUuid);
  if (main) candidates.add(main);
  if (user.character) candidates.add(user.character);
  for (const a of candidates) {
    const set = languageSet(a);
    if (set.has(want) || set.has("all")) return true;
  }
  return false;
}

function firstTotal(result) {
  const roll = Array.isArray(result) ? result[0] : result;
  const total = Number(roll?.total);
  return Number.isFinite(total) ? total : null;
}

/**
 * Rola o teste da pista NA FICHA do personagem, pelo cliente do GM.
 * Assim o resultado é confiável e aparece no chat normalmente (MidiQOL não interfere em testes simples).
 */
export async function rollCheck(actor, hint) {
  if (!actor) return null;
  const flavor = `Forja de Enigmas — teste para pista (CD ${hint.dc})`;
  try {
    switch (hint.check) {
      case "skill": {
        if (typeof actor.rollSkill !== "function") return null;
        const r = await actor.rollSkill({ skill: hint.key }, { configure: false }, { create: true, data: { flavor } });
        return { total: firstTotal(r) };
      }
      case "tool": {
        if (typeof actor.rollToolCheck !== "function") return null;
        const r = await actor.rollToolCheck({ tool: hint.key }, { configure: false }, { create: true });
        return { total: firstTotal(r) };
      }
      case "ability": {
        const fn = actor.rollAbilityCheck ?? actor.rollAbilityTest;
        if (typeof fn !== "function") return null;
        const r = await fn.call(actor, { ability: hint.key }, { configure: false }, { create: true });
        return { total: firstTotal(r) };
      }
      default: return null;
    }
  } catch (err) {
    log.error("Falha ao rolar teste da pista", err);
    return null;
  }
}

/** Listas para o editor (com rótulos traduzidos pelo sistema, quando houver). */
export function choicesFor(kind) {
  const C = CONFIG.DND5E ?? {};
  const label = v => {
    const l = typeof v === "string" ? v : v?.label ?? v?.name ?? "";
    try { return game.i18n.localize(l); } catch { return l; }
  };
  const flat = (obj, prefix = "") => {
    const out = [];
    for (const [k, v] of Object.entries(obj ?? {})) {
      if (v && typeof v === "object" && v.children) {
        out.push(...flat(v.children, prefix));
        if (v.selectable !== false) out.push({ value: k, label: label(v) });
      } else out.push({ value: k, label: label(v) || k });
    }
    return out;
  };
  switch (kind) {
    case "skill": return flat(C.skills);
    case "tool": return Object.keys(C.tools ?? {}).map(k => {
      let l = k;
      try { l = globalThis.dnd5e?.documents?.Trait?.keyLabel?.(k, { trait: "tool" }) || k; } catch { /* sem rótulo */ }
      return { value: k, label: l };
    });
    case "currency": return Object.entries(C.currencies ?? {}).map(([k, v]) => ({ value: k, label: label(v) || k }));
    case "ability": return flat(C.abilities);
    case "language": return flat(C.languages);
    case "damageType": return flat(C.damageTypes);
    case "status": return (CONFIG.statusEffects ?? []).map(s => ({ value: s.id, label: label(s.name ?? s.label ?? s.id) }));
    default: return [];
  }
}
