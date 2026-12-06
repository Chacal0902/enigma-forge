import { t } from "../i18n.js";

const TR_ATTRS = new Set(["title", "placeholder", "aria-label", "data-tooltip", "label"]);

/**
 * Pequeno ajudante para criar elementos sem montar HTML com texto do usuário.
 * Textos e atributos visíveis passam por t() (tradução). Use { notr: true } para
 * conteúdo que nunca deve ser traduzido (texto digitado pelo mestre, respostas…).
 */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  const tr = attrs?.notr ? (x => x) : t;
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === undefined || v === null || v === false || k === "notr") continue;
    if (k === "class") el.className = Array.isArray(v) ? v.flat(Infinity).filter(Boolean).join(" ") : v;
    else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
    else if (k === "dataset") Object.assign(el.dataset, v);
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "html") el.innerHTML = v; // só usado com conteúdo do GM já enriquecido
    else if (v === true) el.setAttribute(k, "");
    else el.setAttribute(k, TR_ATTRS.has(k) && typeof v === "string" ? tr(v) : String(v));
  }
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(typeof c === "string" ? tr(c) : String(c)));
  }
  return el;
}

export const SVG_NS = "http://www.w3.org/2000/svg";
export function s(tag, attrs = {}, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "class") el.setAttribute("class", Array.isArray(v) ? v.flat(Infinity).filter(Boolean).join(" ") : v);
    else el.setAttribute(k, String(v));
  }
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(typeof c === "string" ? t(c) : String(c)));
  }
  return el;
}

export function icon(cls) { return h("i", { class: cls, "aria-hidden": "true" }); }
