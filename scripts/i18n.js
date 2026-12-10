/**
 * Tradução da interface. O texto-fonte do módulo é português; para inglês (e qualquer
 * idioma que não seja português) cada texto passa por um dicionário. Textos com partes
 * variáveis usam modelos com {0}, {1}… e as partes variáveis também são traduzidas.
 *
 * O helper h() (ui/dom.js) e notify() já chamam t(), então quase toda a interface é
 * traduzida sem espalhar chamadas pelo código.
 */
import { EN } from "./i18n-en.js";

const MODULE = "enigma-forge";
let override = null;
const cache = new Map();
let exact = null;
let patterns = null;

/** "pt" ou "en". */
export function uiLang() {
  if (override) return override;
  let pref = "auto";
  try { pref = globalThis.game?.settings?.get(MODULE, "language") ?? "auto"; } catch { pref = "auto"; }
  if (pref === "pt-BR") return "pt";
  if (pref === "en") return "en";
  const lang = String(globalThis.game?.i18n?.lang ?? document.documentElement.lang ?? "pt").toLowerCase();
  return lang.startsWith("pt") ? "pt" : "en";
}

/** Força um idioma (usado nos testes). null volta ao automático. */
export function setLangOverride(lang) { override = lang; cache.clear(); }
export function clearI18nCache() { cache.clear(); }

const SIMPLE = /^[\d\s.,:;%/#()+\-–]*$/;

function build() {
  exact = new Map();
  patterns = [];
  for (const [pt, en] of Object.entries(EN)) {
    exact.set(pt, en); // modelos também valem por chave exata: t("Pista {0}", { 0: n })
    if (/\{\d+\}/.test(pt)) {
      const literal = pt.replace(/\{\d+\}/g, "").replace(/[^\p{L}]/gu, "");
      if (literal.length < 2) continue; // modelo genérico demais
      const order = [...pt.matchAll(/\{(\d+)\}/g)].map(m => Number(m[1]));
      const rx = new RegExp(`^${pt.split(/\{\d+\}/).map(p => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("([\\s\\S]+?)")}$`);
      // Modelos curtos ("Pista {0}") só aceitam números nas partes variáveis, para não
      // traduzir por engano um texto escrito pelo mestre que começa igual.
      patterns.push({ rx, order, en, len: pt.length, strict: literal.length < 10 });
    }
  }
  // Modelos mais longos primeiro (mais específicos).
  patterns.sort((a, b) => b.len - a.len);
}

function translateCore(text) {
  if (!exact) build();
  const hit = exact.get(text);
  if (hit !== undefined) return hit;
  for (const p of patterns) {
    const m = p.rx.exec(text);
    if (!m) continue;
    if (p.strict && !m.slice(1).every(v => SIMPLE.test(v))) continue;
    const vals = {};
    p.order.forEach((n, i) => { vals[n] = translateCore(m[i + 1]) ?? m[i + 1]; });
    return p.en.replace(/\{(\d+)\}/g, (_, n) => vals[n] ?? "");
  }
  return null;
}

/**
 * Traduz um texto da interface. Mantém espaços nas pontas. Se não houver tradução,
 * devolve o próprio texto.
 */
export function t(text, vars = null) {
  if (typeof text !== "string" || !text) return text;
  let out = text;
  if (uiLang() !== "pt" && /[A-Za-zÀ-ú]/.test(text)) {
    if (cache.has(text)) out = cache.get(text);
    else {
      const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
      const core = m[2];
      const tr = core ? translateCore(core) : null;
      out = tr === null ? text : `${m[1]}${tr}${m[3]}`;
      if (cache.size > 5000) cache.clear();
      cache.set(text, out);
    }
  }
  if (vars) out = out.replace(/\{(\w+)\}/g, (s, k) => (k in vars ? String(vars[k]) : s));
  return out;
}

/** Escolhe entre dois textos já escritos nos dois idiomas. */
export function tx(pt, en) { return uiLang() === "pt" ? pt : en; }
