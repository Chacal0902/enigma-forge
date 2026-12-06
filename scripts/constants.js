import { t } from "./i18n.js";

export const MODULE_ID = "enigma-forge";
export const MODULE_TITLE = "Forja de Enigmas";
export const SOCKET_NAME = `module.${MODULE_ID}`;

export const FLAGS = {
  lock: "lock",
  vault: "vault",
  defs: "defs",
  sessions: "sessions"
};

const PREFIX = "Forja de Enigmas |";
export const log = {
  debug: (...a) => { if (globalThis.CONFIG?.debug?.enigmaForge) console.debug(PREFIX, ...a); },
  info: (...a) => console.info(PREFIX, ...a),
  warn: (...a) => console.warn(PREFIX, ...a),
  error: (...a) => console.error(PREFIX, ...a)
};

/** Mostra um aviso na interface sem nunca lançar erro. */
export function notify(level, message) {
  try { globalThis.ui?.notifications?.[level]?.(`${t(MODULE_TITLE)}: ${t(String(message))}`); } catch { /* interface ainda não pronta */ }
}

/** Executa fn e transforma qualquer exceção em aviso + log. */
export async function safely(label, fn, { quiet = false } = {}) {
  try {
    return await fn();
  } catch (err) {
    log.error(label, err);
    if (!quiet) notify("error", `${t(label)}: ${t(String(err?.message ?? err))}`);
    return undefined;
  }
}

/** Atalhos para APIs que mudaram de lugar entre versões do Foundry. */
export const compat = {
  get TextEditor() { return foundry.applications?.ux?.TextEditor?.implementation ?? globalThis.TextEditor; },
  get FilePicker() { return foundry.applications?.apps?.FilePicker?.implementation ?? globalThis.FilePicker; },
  get DialogV2() { return foundry.applications?.api?.DialogV2; },
  get AudioHelper() { return foundry.audio?.AudioHelper ?? globalThis.AudioHelper; },
  saveDataToFile(data, type, filename) {
    const fn = foundry.utils?.saveDataToFile ?? globalThis.saveDataToFile;
    return fn(data, type, filename);
  },
  activeGM() {
    return game.users?.activeGM ?? game.users?.find(u => u.isGM && u.active) ?? null;
  },
  isActiveGM() {
    const gm = compat.activeGM();
    return !!gm && gm.id === game.user.id;
  }
};
