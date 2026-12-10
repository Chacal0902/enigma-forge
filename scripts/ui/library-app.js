/**
 * Biblioteca de enigmas prontos (v1.3): lista os enigmas de scripts/data/library.js por
 * categoria e importa um, uma categoria ou todos para o cofre, no idioma da interface.
 */
import { MODULE_ID, notify, log } from "../constants.js";
import { getType, FAMILIES } from "../logic/registry.js";
import { normalizeDefinition } from "../logic/definition.js";
import { ValidationError } from "../logic/util.js";
import { store } from "../foundry/store.js";
import { LIBRARY, LIBRARY_CATEGORIES, LIBRARY_DIFFICULTY, libraryDraft, libraryEntry } from "../data/library.js";
import { h, icon } from "./dom.js";
import { prefs } from "./interface.js";
import { playSfx } from "./sfx.js";
import { t as tr, uiLang } from "../i18n.js";

const { ApplicationV2 } = foundry.applications.api;

function langOf() { return uiLang() === "pt" ? "pt" : "en"; }

function isImported(entry, defs) {
  const names = new Set([entry.pt?.name, entry.en?.name].filter(Boolean));
  return defs.some(d => names.has(d.name));
}

/** Importa enigmas da biblioteca. Devolve os ids criados. */
export async function importLibrary(ids, { lang = langOf() } = {}) {
  if (!game.user.isGM) throw new Error(tr("Só o Mestre pode fazer isso."));
  const created = [];
  const problems = [];
  for (const id of ids) {
    const entry = libraryEntry(id);
    if (!entry) { problems.push(id); continue; }
    try {
      const draft = libraryDraft(entry, lang, { defaults: getType(entry.type)?.defaults() });
      draft.id = foundry.utils.randomID(12);
      const { def } = normalizeDefinition(draft);
      await store.saveDefinition(def);
      created.push(def.id);
    } catch (err) {
      log.error("Biblioteca", id, err);
      problems.push(`${entry[lang]?.name ?? id}: ${err instanceof ValidationError ? err.messages.join("; ") : err.message}`);
    }
  }
  if (problems.length) notify("warn", tr("Falharam: {0}", { 0: problems.join(" | ") }));
  return created;
}

export class LibraryApp extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-library`,
    classes: ["enigma-forge", "ef-library-app"],
    window: { icon: "fa-solid fa-book-atlas", resizable: true },
    position: { width: 760, height: 680 }
  };

  static show() {
    if (!game.user.isGM) return notify("warn", "Só o Mestre pode abrir o painel.");
    const existing = foundry.applications.instances?.get?.(`${MODULE_ID}-library`);
    if (existing) { existing.render({ force: true }); existing.bringToFront?.(); return existing; }
    const app = new LibraryApp();
    app.render({ force: true });
    return app;
  }

  constructor(options = {}) {
    super(options);
    this.category = "all";
    this.difficulty = "all";
    this.filter = "";
  }

  get title() { return tr("Biblioteca de enigmas"); }

  _entries() {
    const lang = langOf();
    const q = this.filter.trim().toLowerCase();
    return LIBRARY.filter(e => (this.category === "all" || e.category === this.category)
      && (this.difficulty === "all" || e.difficulty === this.difficulty)
      && (!q || [e[lang]?.name, e[lang]?.title, tr(getType(e.type)?.label ?? "")].some(s => String(s ?? "").toLowerCase().includes(q))));
  }

  async _renderHTML() {
    const lang = langOf();
    const defs = store.listDefinitions();
    const root = h("div", { class: "ef-library" });
    root.append(h("p", { class: "ef-muted" }, "Enigmas prontos para usar. Importe um ou vários: eles entram no seu painel e podem ser editados à vontade.", " ", "Os textos são importados no idioma atual da interface."));

    const chip = (value, label, current, key, ic) => h("button", {
      type: "button", class: ["ef-chip", value === current && "active"], dataset: { [key]: value }
    }, ic ? icon(ic) : null, ic ? " " : null, label);
    root.append(h("div", { class: "ef-chips" },
      chip("all", "Todas", this.category, "cat"),
      Object.entries(LIBRARY_CATEGORIES).map(([id, c]) => chip(id, c[lang], this.category, "cat", c.icon))));
    root.append(h("div", { class: "ef-toolbar" },
      h("select", { class: "ef-lib-diff", title: "Dificuldade" },
        h("option", { value: "all", selected: this.difficulty === "all" }, "Dificuldade", ": ", "Todas"),
        Object.entries(LIBRARY_DIFFICULTY).map(([id, d]) => h("option", { value: id, selected: this.difficulty === id }, d[lang]))),
      h("input", { type: "search", class: "ef-input ef-lib-filter", placeholder: "Buscar…", value: this.filter }),
      h("span", { class: "ef-spacer" }),
      h("button", { type: "button", class: "ef-btn ef-btn-primary", dataset: { act: "import-visible" } }, icon("fa-solid fa-download"), " ",
        this.category === "all" ? "Importar todos" : "Importar todos desta categoria")));

    const entries = this._entries();
    root.append(h("p", { class: "ef-muted ef-lib-count" }, tr("{0} enigma(s) na biblioteca", { 0: entries.length })));
    const list = h("div", { class: "ef-lib-list" });
    for (const e of entries) {
      const text = e[lang] ?? e.pt;
      const type = getType(e.type);
      const imported = isImported(e, defs);
      const rules = { ...(e.base?.rules ?? {}) };
      const meta = [
        tr("Pistas: {0} · Tentativas: {1}", { 0: (text.hints ?? []).length, 1: rules.maxAttempts ? rules.maxAttempts : tr("ilimitadas") }),
        rules.timeLimit ? tr("Tempo: {0} s", { 0: rules.timeLimit }) : null
      ].filter(Boolean).join(" · ");
      list.append(h("div", { class: ["ef-lib-card", `ef-diff-${e.difficulty}`], dataset: { id: e.id } },
        h("div", { class: "ef-lib-head" },
          icon(type?.icon ?? "fa-solid fa-puzzle-piece"),
          h("strong", { notr: true }, text.name),
          h("span", { class: "ef-badge" }, type?.label ?? e.type),
          h("span", { class: "ef-badge ef-family" }, FAMILIES[type?.family] ?? ""),
          h("span", { class: ["ef-badge", "ef-diff"] }, LIBRARY_DIFFICULTY[e.difficulty]?.[lang] ?? e.difficulty)),
        h("div", { class: "ef-lib-body" },
          text.title ? h("em", { notr: true }, text.title) : null,
          h("div", { class: "ef-lib-prompt", notr: true }, stripHtml(text.prompt ?? "").slice(0, 220)),
          h("div", { class: "ef-muted ef-lib-meta", notr: true }, `${LIBRARY_CATEGORIES[e.category]?.[lang] ?? ""} · ${meta}`)),
        h("div", { class: "ef-lib-actions" },
          imported ? h("span", { class: "ef-badge ok" }, icon("fa-solid fa-check"), " ", "Já importado") : null,
          h("button", { type: "button", class: "ef-btn ef-btn-small", dataset: { act: "import", id: e.id } },
            icon("fa-solid fa-file-import"), " ", imported ? "Importar de novo" : "Importar"))));
    }
    root.append(list);
    return root;
  }

  _replaceHTML(result, content) { content.replaceChildren(result); }

  _onRender(context, options) {
    super._onRender?.(context, options);
    const root = this.element?.querySelector(".ef-library");
    if (!root) return;
    root.addEventListener("click", ev => this._onClick(ev));
    root.addEventListener("click", ev => { if (ev.target.closest("button") && prefs().sfxUi) playSfx("click"); }, true);
    const filter = root.querySelector(".ef-lib-filter");
    filter?.addEventListener("input", foundry.utils.debounce(() => { this.filter = filter.value; this.render().then(() => { const f = this.element?.querySelector(".ef-lib-filter"); f?.focus(); f?.setSelectionRange?.(f.value.length, f.value.length); }); }, 250));
    root.querySelector(".ef-lib-diff")?.addEventListener("change", ev => { this.difficulty = ev.target.value; this.render(); });
  }

  async _onClick(ev) {
    const b = ev.target.closest("button");
    if (!b) return;
    ev.preventDefault();
    if (b.dataset.cat) { this.category = b.dataset.cat; return this.render(); }
    let ids = null;
    if (b.dataset.act === "import") ids = [b.dataset.id];
    else if (b.dataset.act === "import-visible") ids = this._entries().map(e => e.id);
    if (!ids?.length) return;
    b.disabled = true;
    const created = await importLibrary(ids);
    if (created.length) {
      if (prefs().sfxUi) playSfx("success");
      notify("info", created.length === 1
        ? tr("Importado: {0}", { 0: store.getDefinition(created[0])?.name ?? "" })
        : tr("{0} enigma(s) importado(s) da biblioteca.", { 0: created.length }));
    }
    this.render();
    foundry.applications.instances?.get?.(`${MODULE_ID}-manager`)?.render();
  }
}

function stripHtml(html) {
  const div = document.createElement("div");
  div.innerHTML = String(html).replace(/<\/(p|li|blockquote|div|h[1-6])>|<br\s*\/?>/gi, "$& ");
  return (div.textContent ?? "").replace(/\s+/g, " ").trim();
}
