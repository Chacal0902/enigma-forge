/**
 * Editor de puzzle (somente GM). O formulário é gerado a partir dos campos que cada tipo declara.
 * Nada é salvo sem passar pela mesma validação usada no carregamento.
 */
import { MODULE_ID, notify, compat, log } from "../constants.js";
import { getType, FAMILIES } from "../logic/registry.js";
import { normalizeDefinition, CONSEQUENCES, EVENTS, CHECK_KINDS, TARGET_KINDS } from "../logic/definition.js";
import { ValidationError } from "../logic/util.js";
import { store } from "../foundry/store.js";
import { rpc } from "../foundry/socket.js";
import { choicesFor } from "../foundry/dnd5e.js";
import { h, icon } from "./dom.js";
import { THEMES, SFX_KITS, prefs } from "./interface.js";
import { playSfx } from "./sfx.js";
import { t as tr } from "../i18n.js";

const { ApplicationV2 } = foundry.applications.api;

const TABS = [
  ["general", "Geral", "fa-solid fa-circle-info"],
  ["puzzle", "Puzzle", "fa-solid fa-puzzle-piece"],
  ["rules", "Regras", "fa-solid fa-scale-balanced"],
  ["hints", "Pistas", "fa-solid fa-lightbulb"],
  ["consequences", "Consequências", "fa-solid fa-bolt"],
  ["reward", "Recompensa", "fa-solid fa-gift"],
  ["json", "JSON", "fa-solid fa-code"]
];

const CHECK_LABELS = { none: "Livre (sem teste)", skill: "Perícia", tool: "Ferramenta", ability: "Atributo", language: "Idioma" };
const EVENT_LABELS = { success: "Ao resolver", failure: "Ao errar", lockout: "Ao bloquear (tentativas ou tempo esgotados)" };
const FIELD_LABELS = {
  text: "Texto", gmOnly: "Só para o Mestre", uuid: "UUID (arraste o documento aqui)", doorState: "Estado da porta",
  visible: "Visível", src: "Arquivo de som", volume: "Volume (0 a 1)", activity: "Atividade (id ou nome, opcional)",
  target: "Quem", formula: "Fórmula", damageType: "Tipo de dano", status: "Condição (id)", remove: "Remover em vez de aplicar",
  quantity: "Quantidade", show: "Abrir para os jogadores",
  currency: "Moedas (ex.: 10gp 5sp)", pileAction: "O que fazer com a pilha", itemUuid: "Item para colocar na pilha (arraste aqui)",
  alcoholMode: "O que fazer", points: "Pontos de embriaguez", counterKey: "Chave do contador", counterMode: "Operação", amount: "Valor"
};

export class EditorApp extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    classes: ["enigma-forge", "ef-editor-app"],
    window: { icon: "fa-solid fa-hammer", resizable: true },
    position: { width: 640, height: 720 }
  };

  static openFor(def) {
    const id = `${MODULE_ID}-editor-${def.id}`;
    const existing = foundry.applications.instances?.get?.(id);
    if (existing) { existing.bringToFront?.(); return existing; }
    const p = prefs();
    const app = new EditorApp(def, { id, position: { width: p.editorWidth, height: p.editorHeight } });
    app.render({ force: true });
    return app;
  }

  constructor(def, options = {}) {
    super(options);
    this.draft = foundry.utils.deepClone(def);
    this.draft.rules ??= {};
    this.draft.hints ??= [];
    this.draft.inscriptions ??= [];
    this.draft.consequences ??= { success: [], failure: [], lockout: [] };
    for (const ev of EVENTS) this.draft.consequences[ev] ??= [];
    this.draft.reward ??= {};
    this.draft.config ??= {};
    this.draft.secret ??= {};
    this.tab = "general";
    this.errors = [];
    this.warnings = [];
  }

  get title() { return tr("Editar enigma: {0}", { 0: this.draft.name || tr("(sem nome)") }); }

  async _renderHTML() {
    const type = getType(this.draft.type);
    const root = h("form", { class: "ef-editor", autocomplete: "off", onsubmit: ev => ev.preventDefault() });
    root.append(h("nav", { class: "ef-tabs" }, TABS.map(([id, label, ic]) =>
      h("button", { type: "button", class: ["ef-tab", this.tab === id && "active"], dataset: { tab: id } }, icon(ic), " ", label))));
    if (this.errors.length) root.append(h("div", { class: "ef-errors" }, h("strong", {}, "Corrija antes de salvar:"), h("ul", {}, this.errors.map(e => h("li", {}, e)))));
    if (this.warnings.length) root.append(h("div", { class: "ef-warnings" }, h("ul", {}, this.warnings.map(e => h("li", {}, e)))));
    const body = h("div", { class: "ef-tab-body" });
    try {
      body.append(this[`_tab_${this.tab}`](type));
    } catch (err) {
      log.error("Falha ao montar o editor", err);
      body.append(h("p", { class: "ef-error" }, `Erro ao montar esta aba: ${err.message}`));
    }
    root.append(body);
    root.append(h("footer", { class: "ef-editor-footer" },
      h("button", { type: "button", class: "ef-btn", dataset: { act: "test" } }, icon("fa-solid fa-play"), " Salvar e testar"),
      h("button", { type: "button", class: "ef-btn ef-btn-primary", dataset: { act: "save" } }, icon("fa-solid fa-floppy-disk"), " Salvar")));
    return root;
  }

  _replaceHTML(result, content) {
    content.replaceChildren(result);
  }

  _onRender(context, options) {
    super._onRender?.(context, options);
    const root = this.element?.querySelector(".ef-editor");
    if (!root) return;
    root.addEventListener("change", ev => this._onField(ev));
    root.addEventListener("input", ev => { if (ev.target.matches("input[type=text], textarea")) this._onField(ev, { quiet: true }); });
    root.addEventListener("click", ev => this._onClick(ev));
    root.addEventListener("click", ev => { if (ev.target.closest("button") && prefs().sfxUi) playSfx("click"); }, true);
    root.querySelectorAll("[data-uuid-drop]").forEach(inp => {
      inp.addEventListener("dragover", e => e.preventDefault());
      inp.addEventListener("drop", e => {
        e.preventDefault();
        try {
          const data = compat.TextEditor.getDragEventData(e);
          const uuid = data?.uuid ?? (data?.type && data?.id ? `${data.type}.${data.id}` : null);
          if (uuid) { inp.value = uuid; inp.dispatchEvent(new Event("change", { bubbles: true })); }
        } catch (err) { notify("warn", "Não reconheci o que foi arrastado."); }
      });
    });
  }

  /* ------------------------------ campos ------------------------------ */

  _input(path, kind, label, extra = {}) {
    const value = foundry.utils.getProperty(this.draft, path);
    const id = `ef-${this.id}-${path.replace(/[^a-z0-9]/gi, "-")}`;
    let control;
    switch (kind) {
      case "checkbox":
        control = h("input", { type: "checkbox", id, checked: !!value, dataset: { path, kind } });
        return h("div", { class: "ef-field checkbox" }, control, h("label", { for: id }, label), extra.hint ? h("p", { class: "ef-hint-text" }, extra.hint) : null);
      case "textarea":
      case "grid":
      case "list":
        control = h("textarea", { id, class: kind === "grid" ? "mono" : "", rows: extra.rows ?? (kind === "textarea" ? 4 : 5), dataset: { path, kind } });
        control.value = Array.isArray(value) ? value.join("\n") : (value ?? "");
        break;
      case "number":
        control = h("input", { type: "number", id, value: value ?? "", min: extra.min, max: extra.max, step: extra.step ?? "any", dataset: { path, kind } });
        break;
      case "select": {
        control = h("select", { id, dataset: { path, kind, ...(extra.rerender ? { rerender: "1" } : {}) } }, (extra.options ?? []).map(o => h("option", { value: o.value, selected: String(value) === String(o.value) }, o.label)));
        break;
      }
      case "color":
        control = h("input", { type: "color", id, value: value || "#8b1e1e", dataset: { path, kind } });
        break;
      case "file":
        control = h("div", { class: "ef-file" },
          h("input", { type: "text", id, value: value ?? "", dataset: { path, kind: "text" } }),
          h("button", { type: "button", class: "ef-btn ef-btn-small", dataset: { pick: path, pickType: extra.pickType ?? "image" } }, icon("fa-solid fa-folder-open")));
        break;
      default: {
        const listId = extra.datalist?.length ? `${id}-list` : null;
        control = h("span", { class: "ef-text-wrap" },
          h("input", { type: "text", id, value: value ?? "", list: listId, dataset: { path, kind: "text", ...(extra.uuid ? { uuidDrop: "1" } : {}) } }),
          listId ? h("datalist", { id: listId }, extra.datalist.map(o => h("option", { value: o.value }, o.label))) : null);
      }
    }
    return h("div", { class: "ef-field" }, h("label", { for: id }, label), control, extra.hint ? h("p", { class: "ef-hint-text" }, extra.hint) : null);
  }

  _onField(ev, { quiet = false } = {}) {
    const el = ev.target;
    const path = el?.dataset?.path;
    if (!path) return;
    const kind = el.dataset.kind;
    let value;
    if (kind === "checkbox") value = el.checked;
    else if (kind === "number") value = el.value === "" ? "" : Number(el.value);
    else if (kind === "list") value = el.value.split(/\r?\n/);
    else value = el.value;
    foundry.utils.setProperty(this.draft, path, value);
    if (!quiet && el.dataset.rerender) this.render();
  }

  async _onClick(ev) {
    const t = ev.target.closest("button");
    if (!t) return;
    if (t.dataset.tab) { this.tab = t.dataset.tab; return this.render(); }
    if (t.dataset.pick) {
      const path = t.dataset.pick;
      const FP = compat.FilePicker;
      new FP({ type: t.dataset.pickType || "image", current: foundry.utils.getProperty(this.draft, path) || "", callback: p => { foundry.utils.setProperty(this.draft, path, p); this.render(); } }).render(true);
      return;
    }
    const act = t.dataset.act;
    if (!act) return;
    ev.preventDefault();
    switch (act) {
      case "save": return this.save();
      case "test": { const ok = await this.save(); if (ok) globalThis.EnigmaForge?.open?.(this.draft.id); return; }
      case "add-hint": this.draft.hints.push({ text: "", check: "none", key: "", dc: 15 }); return this.render();
      case "add-ins": this.draft.inscriptions.push({ language: "", label: "", text: "" }); return this.render();
      case "del": {
        const [listPath, idx] = [t.dataset.list, Number(t.dataset.index)];
        const arr = foundry.utils.getProperty(this.draft, listPath);
        if (Array.isArray(arr)) arr.splice(idx, 1);
        return this.render();
      }
      case "add-cons": {
        const ev2 = t.dataset.event;
        this.draft.consequences[ev2].push({ kind: t.closest(".ef-cons-group")?.querySelector("select.ef-new-kind")?.value || "chat", delay: 0 });
        return this.render();
      }
      case "apply-json": {
        const ta = this.element.querySelector("textarea.ef-json");
        try {
          const parsed = JSON.parse(ta.value);
          parsed.id = this.draft.id;
          if (!getType(parsed.type)) throw new Error(`tipo “${parsed.type}” desconhecido`);
          this.draft = parsed;
          this.errors = [];
          notify("info", "JSON aplicado. Salve para gravar.");
        } catch (err) {
          this.errors = [`JSON inválido: ${err.message}`];
        }
        return this.render();
      }
    }
  }

  async save() {
    try {
      const { def, warnings } = normalizeDefinition(foundry.utils.deepClone(this.draft));
      await store.saveDefinition(def);
      try { await rpc.request("gm.defChanged", { puzzleId: def.id }); } catch (err) { log.warn(err); }
      this.draft = def;
      this.errors = [];
      this.warnings = warnings;
      for (const w of warnings) notify("warn", w);
      notify("info", tr("“{0}” salvo.", { 0: def.name }));
      this.render();
      return true;
    } catch (err) {
      this.errors = err instanceof ValidationError ? err.messages : [err.message];
      this.render();
      return false;
    }
  }

  /* ------------------------------- abas ------------------------------- */

  _tab_general(type) {
    return h("div", { class: "ef-section" },
      h("p", { class: "ef-type-line" }, icon(type?.icon ?? "fa-solid fa-puzzle-piece"), " ", h("strong", {}, type?.label ?? this.draft.type), " · ", FAMILIES[type?.family] ?? ""),
      h("p", { class: "ef-muted" }, type?.description ?? ""),
      this._input("name", "text", "Nome (só o Mestre vê)"),
      this._input("title", "text", "Título da janela (os jogadores veem)"),
      this._input("prompt", "textarea", "Texto de introdução (aceita HTML e links do Foundry)", { rows: 6 }),
      this._input("image", "file", "Imagem do topo (opcional)"),
      this._input("theme", "select", "Tema visual deste enigma", { options: [{ value: "", label: "Padrão da mesa" }, ...Object.entries(THEMES).map(([value, t]) => ({ value, label: t.label }))], hint: "Ex.: use Terminal ou Neon num cofre futurista. Jogadores com tema pessoal continuam com o deles." }),
      this._input("sfxKit", "select", "Sons deste enigma", { options: [{ value: "", label: "Padrão (o do tema)" }, ...Object.entries(SFX_KITS).map(([value, k]) => ({ value, label: k.label }))] }),
      h("p", { class: "ef-muted" }, `ID: ${this.draft.id}. Use @Enigma[${this.draft.id}]{Texto} em journals para criar um botão que abre este enigma.`));
  }

  _tab_puzzle(type) {
    if (!type) return h("p", { class: "ef-error" }, "Tipo desconhecido.");
    // Campos com showIf só aparecem quando outro campo tem o valor indicado (ex.: versão da gazua).
    const deps = new Set(type.fields.flatMap(f => Object.keys(f.showIf ?? {})));
    const visible = f => Object.entries(f.showIf ?? {}).every(([p, v]) => {
      const cur = foundry.utils.getProperty(this.draft, p);
      return Array.isArray(v) ? v.includes(cur) : String(cur ?? "") === String(v);
    });
    return h("div", { class: "ef-section" }, type.fields.filter(visible).map(f => {
      const extra = { hint: f.hint, min: f.min, max: f.max, options: f.options, pickType: f.kind === "file" ? "image" : undefined, rerender: deps.has(f.path) };
      return this._input(f.path, f.kind, f.label, extra);
    }));
  }

  _tab_rules() {
    return h("div", { class: "ef-section" },
      this._input("rules.maxAttempts", "number", "Tentativas antes de bloquear (0 = ilimitado)", { min: 0, max: 99 }),
      this._input("rules.cooldown", "number", "Espera depois de errar (segundos)", { min: 0, max: 3600 }),
      this._input("rules.timeLimit", "number", "Tempo limite (segundos, 0 = sem limite)", { min: 0, max: 7200, hint: "O relógio começa quando um jogador abre o enigma pela primeira vez." }),
      this._input("rules.scope", "select", "Progresso", { options: [
        { value: "shared", label: "Compartilhado: todos veem e mexem no mesmo puzzle" },
        { value: "user", label: "Individual: cada jogador resolve o seu (destranca só para ele)" }
      ] }),
      this._input("rules.autoCheck", "checkbox", "Conferir automaticamente a cada movimento (sem botão Verificar)", { hint: "Vale para discos, interruptores, blocos, peças, lasers, balança, canos e quadrado." }),
      this._input("rules.resetOnFailure", "checkbox", "Embaralhar de novo depois de um erro"),
      this._input("rules.openDoor", "checkbox", "Portas trancadas por este enigma se abrem sozinhas ao resolver"),
      this._input("rules.closeOnSolve", "checkbox", "Fechar a janela alguns segundos depois de resolver"));
  }

  _checkKeyList(check) {
    if (check === "skill") return choicesFor("skill");
    if (check === "tool") return choicesFor("tool");
    if (check === "ability") return choicesFor("ability");
    if (check === "language") return choicesFor("language");
    return [];
  }

  _tab_hints() {
    const hints = this.draft.hints.map((hint, i) => h("div", { class: "ef-list-row" },
      h("div", { class: "ef-list-head" }, h("strong", {}, `Pista ${i + 1}`), h("button", { type: "button", class: "ef-btn ef-btn-small", dataset: { act: "del", list: "hints", index: i } }, icon("fa-solid fa-trash"))),
      this._input(`hints.${i}.text`, "textarea", "Texto da pista", { rows: 2 }),
      (() => {
        const f = this._input(`hints.${i}.check`, "select", "Como liberar", { options: CHECK_KINDS.map(k => ({ value: k, label: CHECK_LABELS[k] })) });
        f.querySelector("select").dataset.rerender = "1";
        return f;
      })(),
      hint.check && hint.check !== "none" ? this._input(`hints.${i}.key`, "text", hint.check === "language" ? "Idioma (ex.: draconic)" : "Chave (ex.: inv, arc, thief, int)", { datalist: this._checkKeyList(hint.check) }) : null,
      hint.check && !["none", "language"].includes(hint.check) ? this._input(`hints.${i}.dc`, "number", "CD", { min: 1, max: 40 }) : null,
      this._input(`hints.${i}.afterFails`, "number", "Liberar sozinha depois de quantos erros (0 = nunca)", { min: 0, max: 99 })));
    const ins = this.draft.inscriptions.map((x, i) => h("div", { class: "ef-list-row" },
      h("div", { class: "ef-list-head" }, h("strong", {}, `Inscrição ${i + 1}`), h("button", { type: "button", class: "ef-btn ef-btn-small", dataset: { act: "del", list: "inscriptions", index: i } }, icon("fa-solid fa-trash"))),
      this._input(`inscriptions.${i}.language`, "text", "Idioma necessário (ex.: draconic, elvish)", { datalist: choicesFor("language") }),
      this._input(`inscriptions.${i}.label`, "text", "Rótulo (ex.: Inscrição na moldura)"),
      this._input(`inscriptions.${i}.text`, "textarea", "Texto que só quem lê o idioma vê", { rows: 2 })));
    return h("div", { class: "ef-section" },
      h("p", { class: "ef-muted" }, "Pistas aparecem em ordem para o grupo. Testes são rolados na ficha do personagem pelo Mestre e cada personagem só tenta uma vez cada pista."),
      ...hints,
      h("button", { type: "button", class: "ef-btn", dataset: { act: "add-hint" } }, icon("fa-solid fa-plus"), " Adicionar pista"),
      h("hr"),
      h("p", { class: "ef-muted" }, "Inscrições aparecem na janela do enigma. O texto só é enviado a quem tem um personagem que conhece o idioma."),
      ...ins,
      h("button", { type: "button", class: "ef-btn", dataset: { act: "add-ins" } }, icon("fa-solid fa-plus"), " Adicionar inscrição"));
  }

  _consField(path, field) {
    switch (field) {
      case "text": return this._input(path, "textarea", FIELD_LABELS.text, { rows: 2 });
      case "gmOnly": case "visible": case "remove": case "show": return this._input(path, "checkbox", FIELD_LABELS[field]);
      case "uuid": return this._input(path, "text", FIELD_LABELS.uuid, { uuid: true });
      case "doorState": return this._input(path, "select", FIELD_LABELS.doorState, { options: [{ value: "open", label: "Aberta" }, { value: "closed", label: "Fechada" }, { value: "locked", label: "Trancada" }] });
      case "src": return this._input(path, "file", FIELD_LABELS.src, { pickType: "audio" });
      case "volume": return this._input(path, "number", FIELD_LABELS.volume, { min: 0, max: 1, step: 0.05 });
      case "target": return this._input(path, "select", FIELD_LABELS.target, { options: TARGET_KINDS.map(k => ({ value: k, label: k === "solver" ? "Quem agiu" : "Todo o grupo (personagens dos jogadores)" })) });
      case "damageType": return this._input(path, "text", FIELD_LABELS.damageType, { datalist: choicesFor("damageType") });
      case "status": return this._input(path, "text", FIELD_LABELS.status, { datalist: choicesFor("status") });
      case "quantity": return this._input(path, "number", FIELD_LABELS.quantity, { min: 1, max: 999 });
      case "currency": return this._input(path, "text", FIELD_LABELS.currency, { hint: `Moedas deste mundo: ${choicesFor("currency").map(c => c.value).join(", ") || "pp, gp, ep, sp, cp"}. Com Item Piles, ele cuida do troco e das moedas personalizadas.` });
      case "pileAction": return this._input(path, "select", FIELD_LABELS.pileAction, { options: [
        { value: "unlock", label: "Destrancar a pilha" }, { value: "lock", label: "Trancar a pilha" },
        { value: "open", label: "Abrir (baú/recipiente)" }, { value: "close", label: "Fechar (baú/recipiente)" },
        { value: "addItem", label: "Colocar um item na pilha" }, { value: "addCurrency", label: "Colocar moedas na pilha" },
        { value: "openFor", label: "Abrir a janela da pilha para quem resolveu" }] });
      case "itemUuid": return this._input(path, "text", FIELD_LABELS.itemUuid, { uuid: true });
      case "alcoholMode": return this._input(path, "select", FIELD_LABELS.alcoholMode, { options: [
        { value: "add", label: "Aumentar embriaguez" }, { value: "remove", label: "Diminuir embriaguez" }, { value: "reset", label: "Deixar sóbrio" }] });
      case "points": return this._input(path, "number", FIELD_LABELS.points, { min: 1, max: 30 });
      case "counterKey": return this._input(path, "text", FIELD_LABELS.counterKey, { datalist: counterChoices(), hint: "A chave do contador criado no Custom D&D 5e (Configurações → Contadores)." });
      case "counterMode": return this._input(path, "select", FIELD_LABELS.counterMode, { options: [
        { value: "add", label: "Somar" }, { value: "sub", label: "Subtrair" }, { value: "set", label: "Definir valor" },
        { value: "check", label: "Marcar (caixa)" }, { value: "uncheck", label: "Desmarcar (caixa)" }, { value: "toggle", label: "Inverter (caixa)" }, { value: "reset", label: "Zerar" }] });
      case "amount": return this._input(path, "number", FIELD_LABELS.amount, { min: -9999, max: 9999 });
      default: return this._input(path, "text", FIELD_LABELS[field] ?? field);
    }
  }

  _tab_consequences() {
    const kinds = Object.entries(CONSEQUENCES).map(([k, v]) => ({ value: k, label: v.module && !game.modules.get(v.module)?.active ? `${v.label} · módulo inativo` : v.label }));
    return h("div", { class: "ef-section" },
      h("p", { class: "ef-muted" }, "Executadas pelo Mestre, na ordem. Se uma falhar, as outras continuam. As fechaduras ligadas a este enigma já se abrem sozinhas ao resolver."),
      EVENTS.map(ev => h("div", { class: "ef-cons-group" },
        h("h4", {}, EVENT_LABELS[ev]),
        this.draft.consequences[ev].map((c, i) => {
          const base = `consequences.${ev}.${i}`;
          const kindField = this._input(`${base}.kind`, "select", "Tipo", { options: kinds });
          kindField.querySelector("select").dataset.rerender = "1";
          return h("div", { class: "ef-list-row" },
            h("div", { class: "ef-list-head" }, h("strong", {}, `#${i + 1}`), h("button", { type: "button", class: "ef-btn ef-btn-small", dataset: { act: "del", list: `consequences.${ev}`, index: i } }, icon("fa-solid fa-trash"))),
            kindField,
            (CONSEQUENCES[c.kind]?.fields ?? []).map(f => this._consField(`${base}.${f}`, f)),
            this._input(`${base}.delay`, "number", "Atraso (milissegundos)", { min: 0, max: 60000 }));
        }),
        h("div", { class: "ef-row" },
          h("select", { class: "ef-new-kind" }, kinds.map(k => h("option", { value: k.value }, k.label))),
          h("button", { type: "button", class: "ef-btn", dataset: { act: "add-cons", event: ev } }, icon("fa-solid fa-plus"), " Adicionar")))));
  }

  _tab_reward() {
    return h("div", { class: "ef-section" },
      h("p", { class: "ef-muted" }, "Mostrado na janela só depois de resolver. Para entregar um item de verdade, use a consequência “Entregar item”."),
      this._input("reward.title", "text", "Título"),
      this._input("reward.text", "textarea", "Texto", { rows: 4 }),
      this._input("reward.image", "file", "Imagem"));
  }

  _tab_json() {
    const ta = h("textarea", { class: "ef-json mono", rows: 24 });
    const copy = foundry.utils.deepClone(this.draft);
    ta.value = JSON.stringify(copy, null, 2);
    return h("div", { class: "ef-section" },
      h("p", { class: "ef-muted" }, "Edição avançada. Inclui a solução: não compartilhe com jogadores."),
      ta,
      h("button", { type: "button", class: "ef-btn", dataset: { act: "apply-json" } }, icon("fa-solid fa-check"), " Aplicar JSON"));
  }
}

/** Contadores do Custom D&D 5e (do mundo), para sugerir no editor. */
function counterChoices() {
  try {
    if (!game.modules.get("custom-dnd5e")?.active) return [];
    const out = [];
    for (const key of ["actor-counters", "item-counters"]) {
      let data = null;
      try { data = game.settings.get("custom-dnd5e", key); } catch { data = null; }
      for (const [k, v] of Object.entries(data ?? {})) out.push({ value: k, label: v?.name ?? k });
    }
    return out;
  } catch { return []; }
}
