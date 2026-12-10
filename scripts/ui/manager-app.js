/**
 * Painel do Mestre: lista, cria, edita, tranca documentos, mostra aos jogadores, exporta e importa.
 */
import { MODULE_ID, notify, compat, log } from "../constants.js";
import { TYPES, FAMILIES, getType } from "../logic/registry.js";
import { normalizeDefinition } from "../logic/definition.js";
import { ValidationError } from "../logic/util.js";
import { store } from "../foundry/store.js";
import { rpc } from "../foundry/socket.js";
import { lockDocument, removeLock, relockDocument } from "../foundry/locks.js";
import { EditorApp } from "./editor-app.js";
import { LibraryApp } from "./library-app.js";
import { DistributeApp } from "./distribute-app.js";
import { openPuzzle } from "./puzzle-app.js";
import { h, icon } from "./dom.js";
import { prefs } from "./interface.js";
import { playSfx } from "./sfx.js";
import { t as tr } from "../i18n.js";

const { ApplicationV2 } = foundry.applications.api;

export function newDraft(typeId) {
  const type = getType(typeId);
  const base = type.defaults();
  return {
    id: foundry.utils.randomID(12),
    type: typeId,
    name: tr(type.label),
    title: "",
    theme: type.theme ?? "",
    prompt: "",
    image: "",
    config: base.config,
    secret: base.secret,
    rules: { maxAttempts: 0, cooldown: 0, timeLimit: 0, autoCheck: true, resetOnFailure: false, scope: "shared", openDoor: false, closeOnSolve: false },
    hints: [],
    inscriptions: [],
    consequences: { success: [], failure: [], lockout: [] },
    reward: {},
    targets: []
  };
}

function docLabel(uuid) {
  try {
    const d = fromUuidSync(uuid, { strict: false });
    if (!d) return { text: `${uuid} (não encontrado)`, missing: true };
    const kind = tr({ Wall: "Porta", Item: "Item", Actor: "Actor", Token: "Token", JournalEntry: "Journal", JournalEntryPage: "Página" }[d.documentName] ?? d.documentName);
    const name = d.name ?? (d.documentName === "Wall" ? `${d.parent?.name ?? "cena"}` : d.id);
    return { text: `${kind}: ${name}` };
  } catch {
    return { text: uuid };
  }
}

export class ManagerApp extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-manager`,
    classes: ["enigma-forge", "ef-manager-app"],
    window: { title: "Forja de Enigmas", icon: "fa-solid fa-dungeon", resizable: true },
    position: { width: 720, height: 640 }
  };

  static show() {
    if (!game.user.isGM) return notify("warn", "Só o Mestre pode abrir o painel.");
    const existing = foundry.applications.instances?.get?.(`${MODULE_ID}-manager`);
    if (existing) { existing.render({ force: true }); existing.bringToFront?.(); return existing; }
    const p = prefs();
    const app = new ManagerApp({ position: { width: p.managerWidth, height: p.managerHeight } });
    app.render({ force: true });
    return app;
  }

  constructor(options = {}) {
    super(options);
    this.filter = "";
    this.expanded = new Set();
  }

  get title() { return tr("Forja de Enigmas"); }

  async _renderHTML() {
    const defs = store.listDefinitions();
    const root = h("div", { class: "ef-manager" });
    if (!store.vault) {
      root.append(h("div", { class: "ef-warnings" }, "O cofre ainda não foi criado. Ele aparece quando o GM principal entra no mundo."));
    }
    const typeSelect = h("select", { class: "ef-type-select" },
      Object.entries(FAMILIES).map(([fam, label]) => h("optgroup", { label },
        [...TYPES.values()].filter(t => t.family === fam).map(t => h("option", { value: t.id }, t.label)))));
    root.append(h("div", { class: "ef-toolbar" },
      typeSelect,
      h("button", { type: "button", class: "ef-btn ef-btn-primary", dataset: { act: "create" } }, icon("fa-solid fa-plus"), " Novo enigma"),
      h("button", { type: "button", class: "ef-btn", dataset: { act: "library" }, title: "Biblioteca de enigmas prontos" }, icon("fa-solid fa-book-atlas"), " Biblioteca"),
      h("span", { class: "ef-spacer" }),
      h("button", { type: "button", class: "ef-btn", dataset: { act: "import" }, title: "Importar JSON" }, icon("fa-solid fa-file-import")),
      h("button", { type: "button", class: "ef-btn", dataset: { act: "export-all" }, title: "Exportar todos" }, icon("fa-solid fa-file-export")),
      h("button", { type: "button", class: "ef-btn", dataset: { act: "interface" }, title: "Personalizar interface (temas, sons, janelas)" }, icon("fa-solid fa-palette"))));
    root.append(h("input", { type: "search", class: "ef-input ef-filter", placeholder: "Filtrar por nome…", value: this.filter }));

    const visible = defs.filter(d => !this.filter || String(d.name).toLowerCase().includes(this.filter.toLowerCase()));
    if (!visible.length) {
      root.append(h("p", { class: "ef-empty" }, defs.length ? "Nenhum enigma com esse nome." : "Nenhum enigma ainda. Escolha um tipo e clique em “Novo enigma”."));
      if (!defs.length) root.append(h("p", { class: "ef-empty" }, h("button", { type: "button", class: "ef-btn ef-btn-primary", dataset: { act: "library" } }, icon("fa-solid fa-book-atlas"), " Abrir a biblioteca")));
    }
    const list = h("ul", { class: "ef-puzzle-list" });
    for (const d of visible) {
      const type = getType(d.type);
      const open = this.expanded.has(d.id);
      const row = h("li", { class: "ef-puzzle-row", dataset: { id: d.id } },
        h("div", { class: "ef-puzzle-main" },
          h("button", { type: "button", class: "ef-btn ef-btn-icon", dataset: { act: "toggle", id: d.id }, title: "Detalhes" }, icon(open ? "fa-solid fa-chevron-down" : "fa-solid fa-chevron-right")),
          icon(type?.icon ?? "fa-solid fa-question"),
          h("span", { class: "ef-puzzle-name" }, d.name),
          h("span", { class: "ef-muted" }, type?.label ?? `tipo desconhecido (${d.type})`),
          d.targets?.length ? h("span", { class: "ef-badge" }, icon("fa-solid fa-lock"), ` ${d.targets.length}`) : null,
          d.access?.mode === "users" ? h("span", { class: "ef-badge", title: "Só jogadores escolhidos podem abrir" }, icon("fa-solid fa-user-lock"), ` ${d.access.users.length}`) : null,
          h("span", { class: "ef-spacer" }),
          this._b("fa-solid fa-play", "Abrir / testar", "open", d.id),
          this._b("fa-solid fa-users", "Mostrar aos jogadores", "show", d.id),
          this._b("fa-solid fa-share-nodes", "Distribuir (jogadores escolhidos, item, objeto na cena)", "distribute", d.id),
          this._b("fa-solid fa-pen", "Editar", "edit", d.id),
          this._b("fa-solid fa-arrow-rotate-left", "Reiniciar progresso", "reset", d.id),
          this._b("fa-solid fa-copy", "Duplicar", "duplicate", d.id),
          this._b("fa-solid fa-trash", "Apagar", "delete", d.id)));
      if (open) row.append(this._details(d));
      list.append(row);
    }
    root.append(list);
    const INTEG = [["item-piles", "Item Piles"], ["dnd5e-alcohol", "Alcohol system"], ["custom-dnd5e", "Custom D&D 5e"], ["midi-qol", "MidiQOL"]];
    root.append(h("div", { class: "ef-integrations" }, h("span", { class: "ef-muted" }, icon("fa-solid fa-plug"), " Integrações: "),
      INTEG.map(([id, label]) => h("span", { class: ["ef-badge", game.modules.get(id)?.active ? "ok" : "off"], title: game.modules.get(id)?.active ? "Ativo" : "Não instalado ou inativo" }, label))));
    root.append(h("p", { class: "ef-muted ef-footnote" }, "Dica: arraste um item, actor (inclusive pilhas do Item Piles), journal ou página da barra lateral para cima de um enigma para trancá-lo. Para portas, selecione as portas na camada de paredes e use o botão nos detalhes."));
    return root;
  }

  _b(ic, title, act, id) {
    return h("button", { type: "button", class: "ef-btn ef-btn-icon", title, dataset: { act, id } }, icon(ic));
  }

  _details(d) {
    const targets = (d.targets ?? []).map(uuid => {
      const lbl = docLabel(uuid);
      return h("li", { class: ["ef-target-row", lbl.missing && "missing"] },
        h("span", {}, lbl.text),
        h("span", { class: "ef-spacer" }),
        h("button", { type: "button", class: "ef-btn ef-btn-small", dataset: { act: "relock", uuid }, title: "Trancar de novo" }, icon("fa-solid fa-lock")),
        h("button", { type: "button", class: "ef-btn ef-btn-small", dataset: { act: "unlock-target", uuid }, title: "Remover fechadura" }, icon("fa-solid fa-link-slash")));
    });
    return h("div", { class: "ef-puzzle-details" },
      h("div", { class: "ef-row" },
        h("button", { type: "button", class: "ef-btn", dataset: { act: "lock-walls", id: d.id } }, icon("fa-solid fa-door-closed"), " Trancar portas selecionadas"),
        h("button", { type: "button", class: "ef-btn", dataset: { act: "copy-link", id: d.id } }, icon("fa-solid fa-link"), " Copiar link para journal"),
        h("button", { type: "button", class: "ef-btn", dataset: { act: "export", id: d.id } }, icon("fa-solid fa-file-export"), " Exportar")),
      targets.length ? h("ul", { class: "ef-target-list" }, targets) : h("p", { class: "ef-muted" }, "Nada trancado por este enigma ainda."),
      h("div", { class: "ef-log", dataset: { log: d.id } }, h("span", { class: "ef-muted" }, "Carregando progresso…")));
  }

  _replaceHTML(result, content) {
    content.replaceChildren(result);
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    const root = this.element?.querySelector(".ef-manager");
    if (!root) return;
    root.addEventListener("click", ev => this._onClick(ev));
    root.addEventListener("click", ev => { if (ev.target.closest("button") && prefs().sfxUi) playSfx("click"); }, true);
    const filter = root.querySelector(".ef-filter");
    filter?.addEventListener("input", foundry.utils.debounce(() => { this.filter = filter.value; this.render(); }, 250));
    root.querySelectorAll(".ef-puzzle-row").forEach(row => {
      row.addEventListener("dragover", ev => { ev.preventDefault(); row.classList.add("drop"); });
      row.addEventListener("dragleave", () => row.classList.remove("drop"));
      row.addEventListener("drop", ev => this._onDrop(ev, row));
    });
    for (const id of this.expanded) this._loadSummary(id);
  }

  async _loadSummary(id) {
    const box = this.element?.querySelector(`[data-log="${id}"]`);
    if (!box) return;
    try {
      const summary = await rpc.request("gm.summary", { puzzleId: id });
      if (!summary?.length) { box.replaceChildren(h("span", { class: "ef-muted" }, "Ninguém tentou ainda.")); return; }
      box.replaceChildren(...summary.map(s => {
        const who = s.userId ? game.users.get(s.userId)?.name ?? s.userId : "Grupo";
        const status = s.solved ? "resolvido" : s.lockedOut ? "bloqueado" : "em andamento";
        const solvers = (s.solvedBy ?? []).map(u => game.users.get(u)?.name ?? u).join(", ");
        return h("div", { class: "ef-log-row" }, `${who}: ${status}, ${s.attempts} erro(s)${solvers ? `, resolvido por ${solvers}` : ""}`);
      }));
    } catch (err) {
      box.replaceChildren(h("span", { class: "ef-muted" }, err.message));
    }
  }

  async _onDrop(ev, row) {
    ev.preventDefault();
    row.classList.remove("drop");
    let data;
    try { data = compat.TextEditor.getDragEventData(ev); } catch { data = null; }
    const uuid = data?.uuid ?? (data?.type && data?.id ? `${data.type}.${data.id}` : null);
    if (!uuid) return notify("warn", "Arraste um item, actor, journal ou página.");
    try {
      const doc = await lockDocument(uuid, row.dataset.id);
      notify("info", tr("{0} trancado.", { 0: doc.name ?? tr("Documento") }));
      this.expanded.add(row.dataset.id);
      this.render();
    } catch (err) {
      notify("warn", err.message);
    }
  }

  async _onClick(ev) {
    const t = ev.target.closest("button[data-act]");
    if (!t) return;
    ev.preventDefault();
    const id = t.dataset.id;
    const act = t.dataset.act;
    try {
      switch (act) {
        case "create": {
          const typeId = this.element.querySelector(".ef-type-select")?.value;
          if (!getType(typeId)) return;
          EditorApp.openFor(newDraft(typeId));
          return;
        }
        case "toggle": this.expanded.has(id) ? this.expanded.delete(id) : this.expanded.add(id); return this.render();
        case "open": return openPuzzle(id);
        case "show": await rpc.request("gm.show", { puzzleId: id }); return notify("info", "Enigma aberto para os jogadores.");
        case "edit": { const d = store.getDefinition(id); if (d) EditorApp.openFor(d); return; }
        case "reset": {
          const ok = await compat.DialogV2.confirm({ window: { title: tr("Reiniciar progresso") }, content: tr("<p>Apagar o progresso, as tentativas e as pistas reveladas deste enigma? As fechaduras já abertas continuam abertas.</p>") });
          if (ok) { await rpc.request("gm.reset", { puzzleId: id }); notify("info", "Progresso reiniciado."); this.render(); }
          return;
        }
        case "duplicate": {
          const d = store.getDefinition(id);
          if (!d) return;
          d.id = foundry.utils.randomID(12);
          d.name = `${d.name} (cópia)`;
          d.targets = [];
          const { def } = normalizeDefinition(d);
          await store.saveDefinition(def);
          return this.render();
        }
        case "delete": {
          const d = store.getDefinition(id);
          const ok = await compat.DialogV2.confirm({ window: { title: tr("Apagar enigma") }, content: tr("<p>Apagar <strong>{0}</strong>? As fechaduras ligadas a ele serão removidas.</p>", { 0: foundry.utils.escapeHTML?.(d?.name ?? id) ?? id }) });
          if (!ok) return;
          for (const uuid of d?.targets ?? []) { try { await removeLock(uuid); } catch (err) { log.warn(err); } }
          await store.deleteDefinition(id);
          store.deleteSessionsOf(id);
          try { await rpc.request("gm.defChanged", { puzzleId: id, deleted: true }); } catch { /* sem GM */ }
          return this.render();
        }
        case "lock-walls": {
          const walls = canvas?.walls?.controlled ?? [];
          const doors = walls.filter(w => w.document.door > 0);
          if (!doors.length) return notify("warn", "Selecione uma ou mais portas na camada de paredes primeiro.");
          for (const w of doors) await lockDocument(w.document.uuid, id);
          notify("info", tr("{0} porta(s) trancada(s).", { 0: doors.length }));
          this.expanded.add(id);
          return this.render();
        }
        case "relock": await relockDocument(t.dataset.uuid); return notify("info", "Trancado de novo.");
        case "unlock-target": await removeLock(t.dataset.uuid); return this.render();
        case "copy-link": {
          const d = store.getDefinition(id);
          const text = `@Enigma[${id}]{${d?.title || d?.name || "Enigma"}}`;
          await game.clipboard?.copyPlainText?.(text) ?? navigator.clipboard?.writeText(text);
          return notify("info", tr("Copiado: {0}", { 0: text }));
        }
        case "export": {
          const d = store.getDefinition(id);
          return compat.saveDataToFile(JSON.stringify([d], null, 2), "application/json", `enigma-${id}.json`);
        }
        case "export-all": return compat.saveDataToFile(JSON.stringify(store.listDefinitions(), null, 2), "application/json", "forja-de-enigmas.json");
        case "import": return this._import();
        case "interface": return globalThis.EnigmaForge?.interface?.();
        case "library": return LibraryApp.show();
        case "distribute": return DistributeApp.open(id);
      }
    } catch (err) {
      log.error(`Ação ${act}`, err);
      notify("error", err.message);
    }
  }

  async _import() {
    const content = `<p>${tr("Cole o JSON exportado (um enigma ou uma lista).")}</p><textarea name="json" rows="12" style="width:100%;font-family:monospace"></textarea>
      <label><input type="checkbox" name="newIds" checked> ${tr("Criar com novos IDs (evita sobrescrever)")}</label>`;
    const result = await compat.DialogV2.prompt({
      window: { title: tr("Importar enigmas") },
      content,
      ok: { label: tr("Importar"), callback: (event, button) => ({ json: button.form.elements.json.value, newIds: button.form.elements.newIds.checked }) },
      rejectClose: false
    });
    if (!result?.json) return;
    let list;
    try {
      const parsed = JSON.parse(result.json);
      list = Array.isArray(parsed) ? parsed : [parsed];
    } catch (err) {
      return notify("error", tr("JSON inválido: {0}", { 0: err.message }));
    }
    let ok = 0;
    const problems = [];
    for (const raw of list.slice(0, 200)) {
      try {
        if (result.newIds || !raw.id) raw.id = foundry.utils.randomID(12);
        raw.targets = [];
        const { def } = normalizeDefinition(raw);
        await store.saveDefinition(def);
        ok++;
      } catch (err) {
        problems.push(`${raw?.name ?? "?"}: ${err instanceof ValidationError ? err.messages.join("; ") : err.message}`);
      }
    }
    notify(problems.length ? "warn" : "info", tr("{0} enigma(s) importado(s).{1}", { 0: ok, 1: problems.length ? tr(" Falharam: {0}", { 0: problems.join(" | ") }) : "" }));
    this.render();
  }
}
