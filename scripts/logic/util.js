/**
 * Forja de Enigmas — funções utilitárias puras.
 * Este arquivo NÃO depende do Foundry, para poder ser testado no Node.
 */

export class ValidationError extends Error {
  constructor(messages) {
    const list = Array.isArray(messages) ? messages : [messages];
    super(list.join("\n"));
    this.name = "ValidationError";
    this.messages = list;
  }
}

/** Lança ValidationError se a condição for falsa. */
export function assert(condition, message) {
  if (!condition) throw new ValidationError(message);
}

export function int(value, { min = -Infinity, max = Infinity, def = 0 } = {}) {
  const n = typeof value === "number" ? Math.trunc(value) : Number.parseInt(String(value ?? "").trim(), 10);
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
}

export function num(value, { min = -Infinity, max = Infinity, def = 0 } = {}) {
  const n = typeof value === "number" ? value : Number.parseFloat(String(value ?? "").trim().replace(",", "."));
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
}

export function str(value, { max = 2000, def = "" } = {}) {
  if (value === null || value === undefined) return def;
  let s = typeof value === "string" ? value : String(value);
  if (s.length > max) s = s.slice(0, max);
  return s;
}

export function bool(value, def = false) {
  if (typeof value === "boolean") return value;
  if (value === "true" || value === "on" || value === 1 || value === "1") return true;
  if (value === "false" || value === "off" || value === 0 || value === "0" || value === "") return false;
  return def;
}

export function oneOf(value, allowed, def) {
  return allowed.includes(value) ? value : def;
}

/** Aceita array ou texto com uma entrada por linha. */
export function list(value, { max = 50, itemMax = 300, sep = /\r?\n/ } = {}) {
  let arr;
  if (Array.isArray(value)) arr = value;
  else if (typeof value === "string") arr = value.split(sep);
  else arr = [];
  return arr.map(x => str(x, { max: itemMax }).trim()).filter(x => x.length > 0).slice(0, max);
}

/** Lista separada por vírgula (ou por linha). */
export function csv(value, opts = {}) {
  if (Array.isArray(value)) return list(value, opts);
  return list(value, { ...opts, sep: /[,;\r\n]+/ });
}

/** Normaliza uma resposta de texto para comparação tolerante. */
export function normalizeAnswer(text, { caseSensitive = false, keepAccents = false, alnumOnly = false } = {}) {
  let t = String(text ?? "").normalize("NFKC").trim().replace(/\s+/g, " ");
  if (!keepAccents) t = t.normalize("NFD").replace(/[̀-ͯ]/g, "").normalize("NFC");
  if (!caseSensitive) t = t.toLocaleLowerCase("pt-BR");
  if (alnumOnly) t = t.replace(/[^\p{L}\p{N}]/gu, "");
  return t;
}

/** Remove acentos e devolve só A-Z maiúsculo para letras latinas (resto intacto). */
export function toBasicLatin(text) {
  return String(text ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
}

/** Gerador pseudoaleatório determinístico (mulberry32). */
export function makeRng(seed) {
  let a = (seed >>> 0) || 0x9e3779b9;
  return function rng() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomSeed() {
  try {
    const buf = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buf);
    return buf[0];
  } catch {
    return Math.floor(Math.random() * 0xffffffff);
  }
}

export function randInt(rng, n) {
  return Math.floor(rng() * n) % Math.max(1, n);
}

export function shuffle(array, rng) {
  const a = array.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(rng, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function clone(value) {
  if (value === undefined) return undefined;
  return JSON.parse(JSON.stringify(value));
}

export function arraysEqual(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

/** Lê um índice inteiro válido de uma ação; lança erro amigável se inválido. */
export function index(value, length, label = "índice") {
  const n = typeof value === "number" ? value : Number.parseInt(value, 10);
  if (!Number.isInteger(n) || n < 0 || n >= length) throw new ValidationError(`Ação inválida: ${label} fora do intervalo.`);
  return n;
}

/** Converte grade textual ("101\n010") em matriz de caracteres, preenchendo linhas curtas. */
export function parseGrid(text, { maxRows = 16, maxCols = 16, pad = "." } = {}) {
  const lines = String(text ?? "").replace(/\r/g, "").split("\n").map(l => l.replace(/\s+$/g, "")).filter(l => l.length > 0);
  if (lines.length === 0) return { rows: 0, cols: 0, cells: [] };
  if (lines.length > maxRows) throw new ValidationError(`A grade pode ter no máximo ${maxRows} linhas.`);
  const cols = Math.max(...lines.map(l => [...l].length));
  if (cols > maxCols) throw new ValidationError(`A grade pode ter no máximo ${maxCols} colunas.`);
  const cells = lines.map(l => {
    const chars = [...l];
    while (chars.length < cols) chars.push(pad);
    return chars;
  });
  return { rows: lines.length, cols, cells };
}

export function escapeHTML(text) {
  return String(text ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
