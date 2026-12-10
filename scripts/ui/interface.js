/**
 * Preferências de interface: tema, cores, fonte, tamanho, janelas, comportamento e sons.
 *
 * Duas camadas:
 *  - "interfaceWorld" (mundo): o padrão da mesa, definido pelo Mestre.
 *  - "interfaceClient" (cliente): ajustes pessoais de cada usuário, se o Mestre permitir.
 */
import { MODULE_ID, log } from "../constants.js";
import { THEMES, FONTS, themesCSS } from "./themes.js";
import { SFX_KITS, configureSfx } from "./sfx.js";
import { t } from "../i18n.js";

export const UI_DEFAULTS = {
  // aparência
  theme: "forja",
  accent: "",
  highlight: "",
  font: "theme",
  zoom: 100,
  radius: -1,
  opacity: 100,
  pattern: "none",
  glow: true,
  animations: true,
  styleHeader: true,
  // janelas
  puzzleWidth: 540,
  managerWidth: 720,
  managerHeight: 640,
  editorWidth: 640,
  editorHeight: 720,
  headerImage: 180,
  compact: false,
  // comportamento
  notifications: "all",
  showFamily: true,
  showAttempts: true,
  showGmBar: true,
  shakeOnFail: true,
  flashOnSolve: true,
  autoCloseDelay: 2.5,
  // sons
  sfx: true,
  sfxVolume: 60,
  sfxKit: "theme",
  sfxUi: true,
  sfxTyping: true,
  sfxTimer: true,
  // só do mundo
  allowPlayerCustom: true,
  allowPlayerTheme: true,
  soundFiles: {},
  customCss: ""
};

/** Chaves que só o Mestre define (não aparecem nas preferências pessoais). */
export const WORLD_ONLY = ["allowPlayerCustom", "allowPlayerTheme", "soundFiles", "customCss"];

export const PATTERNS = {
  none: { label: "Nenhuma", css: "none" },
  grid: { label: "Grade", css: "linear-gradient(color-mix(in srgb, var(--ef-line) 25%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--ef-line) 25%, transparent) 1px, transparent 1px)", size: "22px 22px" },
  dots: { label: "Pontilhado", css: "radial-gradient(color-mix(in srgb, var(--ef-line) 45%, transparent) 1px, transparent 1.5px)", size: "16px 16px" },
  lines: { label: "Linhas de varredura", css: "repeating-linear-gradient(0deg, color-mix(in srgb, var(--ef-arcane) 7%, transparent) 0 1px, transparent 1px 3px)", size: "auto" },
  diagonal: { label: "Diagonais", css: "repeating-linear-gradient(45deg, color-mix(in srgb, var(--ef-line) 18%, transparent) 0 2px, transparent 2px 12px)", size: "auto" },
  vignette: { label: "Vinheta", css: "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,.45) 100%)", size: "auto" }
};

/* ------------------------------ leitura ------------------------------ */

function read(key) {
  try { return game.settings.get(MODULE_ID, key) ?? {}; } catch { return {}; }
}

export function worldPrefs() { return { ...UI_DEFAULTS, ...clean(read("interfaceWorld")) }; }
export function clientPrefs() { return clean(read("interfaceClient")); }

function clean(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return {};
  const out = {};
  for (const [k, v] of Object.entries(obj)) if (k in UI_DEFAULTS) out[k] = v;
  return out;
}

/** Preferências efetivas para este usuário. */
export function prefs() {
  const world = worldPrefs();
  const isGM = !!globalThis.game?.user?.isGM;
  if (!isGM && !world.allowPlayerCustom) return world;
  const mine = { ...clientPrefs() };
  for (const k of WORLD_ONLY) delete mine[k];
  if (!isGM && !world.allowPlayerTheme) delete mine.theme;
  return { ...world, ...mine };
}

export function themeKit(themeId) { return THEMES[themeId]?.kit ?? "mecanico"; }

/* ------------------------------ aplicação ------------------------------ */

function styleTag(id) {
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement("style");
    el.id = id;
    document.head.append(el);
  }
  return el;
}

const BODY_FLAGS = ["ef-no-anim", "ef-no-glow", "ef-compact", "ef-styled-header"];

/** Aplica preferências (ou um rascunho, para pré-visualização) à página toda. */
export function applyInterface(p = prefs()) {
  try {
    styleTag("enigma-forge-themes").textContent = themesCSS();
    const body = document.body;
    for (const c of [...body.classList]) if (c.startsWith("ef-theme-")) body.classList.remove(c);
    body.classList.add(`ef-theme-${THEMES[p.theme] ? p.theme : "forja"}`);
    body.classList.remove(...BODY_FLAGS);
    if (!p.animations) body.classList.add("ef-no-anim");
    if (!p.glow) body.classList.add("ef-no-glow");
    if (p.compact) body.classList.add("ef-compact");
    if (p.styleHeader) body.classList.add("ef-styled-header");

    const vars = [];
    const imp = v => `${v} !important`;
    if (/^#[0-9a-f]{6}$/i.test(p.accent)) vars.push(`--ef-brass: ${imp(p.accent)}`, `--ef-brass-2: ${imp(`color-mix(in srgb, ${p.accent} 70%, white)`)}`, `--ef-primary-a: ${imp(`color-mix(in srgb, ${p.accent} 75%, black)`)}`, `--ef-primary-b: ${imp(`color-mix(in srgb, ${p.accent} 50%, black)`)}`);
    if (/^#[0-9a-f]{6}$/i.test(p.highlight)) vars.push(`--ef-arcane: ${imp(p.highlight)}`, `--ef-arcane-glow: ${imp(`color-mix(in srgb, ${p.highlight} 55%, transparent)`)}`);
    if (FONTS[p.font]?.css) vars.push(`--ef-font: ${imp(FONTS[p.font].css)}`, `--ef-font-head: ${imp(FONTS[p.font].css)}`);
    if (Number(p.radius) >= 0) vars.push(`--ef-radius: ${imp(`${Number(p.radius)}px`)}`);
    vars.push(`--ef-zoom: ${Math.min(1.6, Math.max(0.6, Number(p.zoom) / 100 || 1))}`);
    vars.push(`--ef-alpha: ${Math.min(100, Math.max(30, Number(p.opacity) || 100))}%`);
    vars.push(`--ef-header-img: ${Math.min(400, Math.max(60, Number(p.headerImage) || 180))}px`);
    const pat = PATTERNS[p.pattern] ?? PATTERNS.none;
    vars.push(`--ef-pattern: ${pat.css}`, `--ef-pattern-size: ${pat.size ?? "auto"}`);

    const scope = "body, body .enigma-forge, body .ef-lock-overlay";
    let css = `${scope} {\n  ${vars.join(";\n  ")};\n}\n`;
    if (!p.showFamily) css += ".enigma-forge .ef-family { display: none; }\n";
    if (!p.showAttempts) css += ".enigma-forge .ef-badge.ef-attempts { display: none; }\n";
    if (!p.showGmBar) css += ".enigma-forge .ef-gm-bar { display: none; }\n";
    if (typeof p.customCss === "string" && p.customCss.trim()) css += `\n/* CSS do Mestre */\n${p.customCss.replace(/<\/?style/gi, "")}\n`;
    styleTag("enigma-forge-dynamic").textContent = css;
  } catch (err) {
    log.warn("Não consegui aplicar o tema", err);
  }
}

/** Aplica um tema próprio numa janela (ex.: tema escolhido para um enigma). */
export function applyThemeTo(element, themeId) {
  if (!element) return;
  for (const c of [...element.classList]) if (c.startsWith("ef-theme-")) element.classList.remove(c);
  const p = prefs();
  // O tema do enigma vale, a menos que o jogador tenha escolhido um tema pessoal.
  const personal = clientPrefs().theme && (game.user.isGM || (p.allowPlayerCustom && p.allowPlayerTheme));
  if (themeId && THEMES[themeId] && !personal) element.classList.add(`ef-theme-${themeId}`);
}

/** Tema efetivo de uma janela (para escolher o kit de sons). */
export function effectiveTheme(themeId) {
  const p = prefs();
  const personal = clientPrefs().theme && (game.user.isGM || (p.allowPlayerCustom && p.allowPlayerTheme));
  return themeId && THEMES[themeId] && !personal ? themeId : p.theme;
}

/** Deve mostrar este aviso? level: "info" (comum) | "important". */
export function shouldNotify(level) {
  const n = prefs().notifications;
  if (n === "none") return false;
  if (n === "important") return level === "important";
  return true;
}

/* ------------------------------ registro ------------------------------ */

export function registerInterfaceSettings(InterfaceApp) {
  game.settings.register(MODULE_ID, "interfaceWorld", {
    scope: "world", config: false, type: Object, default: {},
    onChange: () => applyInterface()
  });
  game.settings.register(MODULE_ID, "interfaceClient", {
    scope: "client", config: false, type: Object, default: {},
    onChange: () => applyInterface()
  });
  game.settings.register(MODULE_ID, "sfxQuick", {
    name: t("Efeitos sonoros dos enigmas"),
    hint: t("Liga ou desliga os sons só para você. Volume, kit de sons e o resto ficam em “Personalizar interface”."),
    scope: "client", config: true, type: Boolean, default: true
  });
  game.settings.registerMenu(MODULE_ID, "interface", {
    name: t("Personalizar interface"),
    label: t("Temas, sons e janelas"),
    hint: t("Escolha o tema visual, cores, fonte, tamanho, sons e o comportamento das janelas da Forja de Enigmas."),
    icon: "fa-solid fa-palette",
    type: InterfaceApp,
    restricted: false
  });
  configureSfx(() => {
    const p = prefs();
    let quick = true;
    try { quick = game.settings.get(MODULE_ID, "sfxQuick") !== false; } catch { /* sem a opção */ }
    return { ...p, sfx: p.sfx && quick };
  });
}

export async function savePrefs(scope, data) {
  const key = scope === "world" ? "interfaceWorld" : "interfaceClient";
  const out = {};
  for (const [k, v] of Object.entries(data)) {
    if (!(k in UI_DEFAULTS)) continue;
    if (scope !== "world" && WORLD_ONLY.includes(k)) continue;
    out[k] = v;
  }
  await game.settings.set(MODULE_ID, key, out);
}

export { THEMES, FONTS, SFX_KITS };
