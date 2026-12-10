/**
 * Validação e limpeza da definição completa de um puzzle (parte comum a todos os tipos).
 * Toda definição passa por aqui antes de ser salva, importada ou carregada.
 */
import { ValidationError, int, str, bool, oneOf, list, isPlainObject, clone, makeRng, randomSeed } from "./util.js";
import { getType } from "./registry.js";

export const SCHEMA_VERSION = 1;

export const CHECK_KINDS = ["none", "skill", "tool", "ability", "language"];
export const TARGET_KINDS = ["solver", "party"];

export const CONSEQUENCES = {
  chat: { label: "Mensagem no chat", fields: ["text", "gmOnly"] },
  door: { label: "Mudar porta", fields: ["uuid", "doorState"] },
  unlock: { label: "Destrancar documento/porta", fields: ["uuid"] },
  lock: { label: "Trancar de novo", fields: ["uuid"] },
  tile: { label: "Mostrar/ocultar tile", fields: ["uuid", "visible"] },
  sound: { label: "Tocar som", fields: ["src", "volume"] },
  macro: { label: "Executar macro", fields: ["uuid"] },
  trap: { label: "Disparar armadilha (item/atividade, via MidiQOL se ativo)", fields: ["uuid", "activity", "target"] },
  damage: { label: "Causar dano", fields: ["formula", "damageType", "target"] },
  condition: { label: "Aplicar/remover condição", fields: ["status", "remove", "target"] },
  grant: { label: "Entregar item", fields: ["uuid", "quantity", "target"] },
  journal: { label: "Liberar journal", fields: ["uuid", "show"] },
  currency: { label: "Dar ou tirar moedas", fields: ["currency", "remove", "target"] },
  pile: { label: "Pilha de itens (Item Piles)", fields: ["uuid", "pileAction", "itemUuid", "quantity", "currency"], module: "item-piles" },
  alcohol: { label: "Embriaguez (Alcohol system)", fields: ["alcoholMode", "points", "target"], module: "dnd5e-alcohol" },
  counter: { label: "Contador da ficha (Custom D&D 5e)", fields: ["counterKey", "counterMode", "amount", "target"], module: "custom-dnd5e" },
  reset: { label: "Reiniciar o puzzle", fields: [] }
};

export const EVENTS = ["success", "failure", "lockout"];

export function normalizeConsequence(raw, where) {
  if (!isPlainObject(raw)) throw new ValidationError(`${where}: consequência inválida.`);
  const kind = String(raw.kind ?? "");
  if (!CONSEQUENCES[kind]) throw new ValidationError(`${where}: tipo de consequência “${kind}” desconhecido.`);
  const c = { kind, delay: int(raw.delay, { min: 0, max: 60000, def: 0 }) };
  const needUuid = ["door", "unlock", "lock", "tile", "macro", "trap", "grant", "journal", "pile"].includes(kind);
  for (const f of CONSEQUENCES[kind].fields) {
    switch (f) {
      case "text": c.text = str(raw.text, { max: 2000 }); break;
      case "gmOnly": c.gmOnly = bool(raw.gmOnly); break;
      case "uuid": c.uuid = str(raw.uuid, { max: 300 }).trim(); break;
      case "doorState": c.doorState = oneOf(raw.doorState, ["open", "closed", "locked"], "open"); break;
      case "visible": c.visible = bool(raw.visible, true); break;
      case "src": c.src = str(raw.src, { max: 500 }).trim(); break;
      case "volume": c.volume = Math.min(1, Math.max(0, Number(raw.volume ?? 0.8) || 0)); break;
      case "activity": c.activity = str(raw.activity, { max: 100 }).trim(); break;
      case "target": c.target = oneOf(raw.target, TARGET_KINDS, "solver"); break;
      case "formula": c.formula = str(raw.formula, { max: 100 }).trim(); break;
      case "damageType": c.damageType = str(raw.damageType, { max: 40 }).trim() || "bludgeoning"; break;
      case "status": c.status = str(raw.status, { max: 60 }).trim(); break;
      case "remove": c.remove = bool(raw.remove); break;
      case "quantity": c.quantity = int(raw.quantity, { min: 1, max: 999, def: 1 }); break;
      case "show": c.show = bool(raw.show, true); break;
      case "currency": c.currency = str(raw.currency, { max: 120 }).trim().toLowerCase(); break;
      case "pileAction": c.pileAction = oneOf(raw.pileAction, ["unlock", "lock", "open", "close", "addItem", "addCurrency", "openFor"], "unlock"); break;
      case "itemUuid": c.itemUuid = str(raw.itemUuid, { max: 300 }).trim(); break;
      case "alcoholMode": c.alcoholMode = oneOf(raw.alcoholMode, ["add", "remove", "reset"], "add"); break;
      case "points": c.points = int(raw.points, { min: 1, max: 30, def: 1 }); break;
      case "counterKey": c.counterKey = str(raw.counterKey, { max: 80 }).trim().replace(/^counters\./, ""); break;
      case "counterMode": c.counterMode = oneOf(raw.counterMode, ["add", "sub", "set", "check", "uncheck", "toggle", "reset"], "add"); break;
      case "amount": c.amount = int(raw.amount, { min: -9999, max: 9999, def: 1 }); break;
    }
  }
  if (needUuid && !c.uuid) throw new ValidationError(`${where}: “${CONSEQUENCES[kind].label}” precisa de um UUID.`);
  if (kind === "chat" && !c.text.trim()) throw new ValidationError(`${where}: a mensagem está vazia.`);
  if (kind === "sound" && !c.src) throw new ValidationError(`${where}: escolha o arquivo de som.`);
  if (kind === "damage" && !/^[\dd+\-*/() kKhHlL]+$/.test(c.formula || "")) throw new ValidationError(`${where}: fórmula de dano inválida (ex.: 2d6+1).`);
  const CUR = /^(\s*\d+\s*[a-z][a-z0-9_-]{0,15}\s*)+$/;
  if (kind === "currency" && !CUR.test(c.currency || "")) throw new ValidationError(`${where}: escreva as moedas como “10gp 5sp”.`);
  if (kind === "pile" && c.pileAction === "addItem" && !c.itemUuid) throw new ValidationError(`${where}: informe o item que vai para a pilha.`);
  if (kind === "pile" && c.pileAction === "addCurrency" && !CUR.test(c.currency || "")) throw new ValidationError(`${where}: escreva as moedas como “10gp 5sp”.`);
  if (kind === "counter" && !c.counterKey) throw new ValidationError(`${where}: informe a chave do contador.`);
  if (kind === "condition" && !c.status) throw new ValidationError(`${where}: informe a condição (ex.: poisoned, prone).`);
  return c;
}

export function normalizeHint(raw, i) {
  if (typeof raw === "string") raw = { text: raw };
  if (!isPlainObject(raw)) throw new ValidationError(`Pista ${i + 1}: formato inválido.`);
  const h = {
    text: str(raw.text, { max: 1000 }).trim(),
    check: oneOf(raw.check, CHECK_KINDS, "none"),
    key: str(raw.key, { max: 40 }).trim(),
    dc: int(raw.dc, { min: 1, max: 40, def: 15 }),
    afterFails: int(raw.afterFails, { min: 0, max: 99, def: 0 })
  };
  if (!h.text) throw new ValidationError(`Pista ${i + 1}: o texto está vazio.`);
  if (h.check !== "none" && !h.key) throw new ValidationError(`Pista ${i + 1}: informe a perícia/ferramenta/atributo/idioma.`);
  return h;
}

export function normalizeInscription(raw, i) {
  if (!isPlainObject(raw)) throw new ValidationError(`Inscrição ${i + 1}: formato inválido.`);
  const ins = { language: str(raw.language, { max: 40 }).trim(), text: str(raw.text, { max: 1000 }).trim(), label: str(raw.label, { max: 80 }).trim() };
  if (!ins.language || !ins.text) throw new ValidationError(`Inscrição ${i + 1}: informe o idioma e o texto.`);
  return ins;
}

/**
 * Valida e limpa uma definição. Devolve { def, warnings }.
 * Lança ValidationError (com todas as mensagens encontradas) se algo impedir o uso.
 */
export function normalizeDefinition(raw, { rng = null } = {}) {
  if (!isPlainObject(raw)) throw new ValidationError("Definição de puzzle inválida.");
  const errors = [];
  const warnings = [];
  const warn = msg => warnings.push(msg);
  const type = getType(raw.type);
  if (!type) throw new ValidationError(`Tipo de puzzle “${raw.type}” desconhecido.`);

  const def = {
    id: str(raw.id, { max: 64 }).replace(/[^A-Za-z0-9_-]/g, ""),
    version: SCHEMA_VERSION,
    type: type.id,
    family: type.family,
    name: str(raw.name, { max: 120 }).trim() || type.label,
    title: str(raw.title, { max: 160 }).trim(),
    prompt: str(raw.prompt, { max: 20000 }),
    image: str(raw.image, { max: 500 }).trim(),
    theme: str(raw.theme, { max: 40 }).replace(/[^a-z0-9_-]/gi, ""),
    sfxKit: str(raw.sfxKit, { max: 40 }).replace(/[^a-z0-9_-]/gi, ""),
    config: isPlainObject(raw.config) ? clone(raw.config) : {},
    secret: isPlainObject(raw.secret) ? clone(raw.secret) : {},
    rules: {},
    hints: [],
    inscriptions: [],
    consequences: { success: [], failure: [], lockout: [] },
    reward: {},
    targets: [],
    access: { mode: "all", users: [] }
  };
  if (!def.id) errors.push("O puzzle precisa de um id.");

  const r = isPlainObject(raw.rules) ? raw.rules : {};
  def.rules = {
    maxAttempts: int(r.maxAttempts, { min: 0, max: 99, def: 0 }),
    cooldown: int(r.cooldown, { min: 0, max: 3600, def: 0 }),
    timeLimit: int(r.timeLimit, { min: 0, max: 7200, def: 0 }),
    autoCheck: bool(r.autoCheck, true),
    resetOnFailure: bool(r.resetOnFailure, false),
    scope: oneOf(r.scope, ["shared", "user"], "shared"),
    openDoor: bool(r.openDoor, false),
    closeOnSolve: bool(r.closeOnSolve, false)
  };

  (Array.isArray(raw.hints) ? raw.hints : []).slice(0, 20).forEach((h, i) => {
    try { def.hints.push(normalizeHint(h, i)); } catch (e) { errors.push(...(e.messages ?? [e.message])); }
  });
  (Array.isArray(raw.inscriptions) ? raw.inscriptions : []).slice(0, 10).forEach((h, i) => {
    try { def.inscriptions.push(normalizeInscription(h, i)); } catch (e) { errors.push(...(e.messages ?? [e.message])); }
  });
  const cons = isPlainObject(raw.consequences) ? raw.consequences : {};
  const eventLabel = { success: "Ao resolver", failure: "Ao errar", lockout: "Ao bloquear" };
  for (const ev of EVENTS) {
    (Array.isArray(cons[ev]) ? cons[ev] : []).slice(0, 20).forEach((c, i) => {
      try { def.consequences[ev].push(normalizeConsequence(c, `${eventLabel[ev]} #${i + 1}`)); } catch (e) { errors.push(...(e.messages ?? [e.message])); }
    });
  }
  const rw = isPlainObject(raw.reward) ? raw.reward : {};
  def.reward = { title: str(rw.title, { max: 160 }).trim(), text: str(rw.text, { max: 5000 }), image: str(rw.image, { max: 500 }).trim() };
  def.targets = list(raw.targets, { max: 50, itemMax: 300 });
  const ac = isPlainObject(raw.access) ? raw.access : {};
  def.access = {
    mode: oneOf(ac.mode, ["all", "users"], "all"),
    users: list(ac.users, { max: 50, itemMax: 64 }).map(u => u.replace(/[^A-Za-z0-9_-]/g, "")).filter(Boolean)
  };
  if (def.access.mode === "users" && !def.access.users.length) warn("O enigma está restrito a jogadores escolhidos, mas nenhum jogador foi escolhido: só o Mestre consegue abrir.");

  try {
    type.normalize(def, warn, rng ?? makeRng(randomSeed()));
  } catch (e) {
    if (e instanceof ValidationError) errors.push(...e.messages);
    else errors.push(`Erro interno ao validar: ${e.message}`);
  }

  if (def.rules.maxAttempts === 0 && def.consequences.lockout.length) warn("Há consequências de bloqueio, mas o número de tentativas é ilimitado (0), então elas nunca acontecem.");
  if (def.rules.scope === "user" && def.rules.openDoor) warn("Com progresso individual, portas são destrancadas para todos assim que alguém resolve.");

  if (errors.length) throw new ValidationError(errors);
  return { def, warnings };
}

/** Parte pública da definição, enviada aos jogadores (nunca inclui `secret`). */
export function publicDefinition(def) {
  const type = getType(def.type);
  return {
    id: def.id,
    type: def.type,
    family: def.family,
    title: def.title || def.name,
    prompt: def.prompt,
    image: def.image,
    theme: def.theme ?? "",
    sfxKit: def.sfxKit ?? "",
    view: type.view(def),
    rules: {
      maxAttempts: def.rules.maxAttempts,
      timeLimit: def.rules.timeLimit,
      autoCheck: def.rules.autoCheck,
      scope: def.rules.scope,
      closeOnSolve: def.rules.closeOnSolve
    },
    restricted: def.access?.mode === "users",
    hints: def.hints.map(h => ({ check: h.check, key: h.key, dc: h.dc, afterFails: h.afterFails ?? 0 }))
  };
}
