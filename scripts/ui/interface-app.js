/**
 * Janela "Personalizar interface": temas, cores, fonte, janelas, comportamento e sons,
 * com pré-visualização ao vivo. O Mestre edita o padrão da mesa ou só o dele.
 */
import { MODULE_ID, notify } from "../constants.js";
import { h, icon } from "./dom.js";
import { UI_DEFAULTS, WORLD_ONLY, PATTERNS, THEMES, FONTS, SFX_KITS, worldPrefs, clientPrefs, prefs, applyInterface, savePrefs, themeKit } from "./interface.js";
import { SFX_EVENTS, playSfx } from "./sfx.js";
import { compat } from "../constants.js";
import { t as tr } from "../i18n.js";

const { ApplicationV2 } = foundry.applications.api;

const TABS = [
  ["look", "Aparência", "fa-solid fa-palette"],
  ["windows", "Janelas", "fa-solid fa-window-restore"],
  ["behavior", "Comportamento", "fa-solid fa-sliders"],
  ["sound", "Sons", "fa-solid fa-volume-high"],
  ["advanced", "Avançado", "fa-solid fa-screwdriver-wrench"]
];

export class InterfaceApp extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    id: `${MODULE_ID}-interface`,
    classes: ["enigma-forge", "ef-interface-app"],
    window: { icon: "fa-solid fa-palette", title: "Forja de Enigmas: personalizar interface", resizable: true },
    position: { width: 820, height: 680 }
  };

  static show() {
    const existing = foundry.applications.instances?.get?.(`${MODULE_ID}-interface`);
    if (existing) { existing.bringToFront?.(); return existing; }
    const app = new InterfaceApp();
    app.render({ force: true });
    return app;
  }

  constructor(options = {}) {
    super(options);
    this.scope = game.user.isGM ? "world" : "client";
    this.tab = "look";
    this._load();
    this.saved = false;
  }

  get title() { return tr("Forja de Enigmas: personalizar interface"); }

  _load() {
    this.draft = this.scope === "world" ? { ...worldPrefs() } : { ...prefs(), ...clientPrefs() };
    this.draft.soundFiles = { ...(this.draft.soundFiles ?? {}) };
  }

  /** Preferências que a pré-visualização deve mostrar. */
  _preview() {
    if (this.scope === "world") {
      // O Mestre vê o resultado do padrão da mesa com os ajustes pessoais por cima.
      const mine = { ...clientPrefs() };
      for (const k of WORLD_ONLY) delete mine[k];
      return { ...this.draft, ...mine };
    }
    return { ...worldPrefs(), ...this.draft };
  }

  async _renderHTML() {
    const root = h("form", { class: "ef-interface", autocomplete: "off", onsubmit: ev => ev.preventDefault() });
    const world = worldPrefs();
    if (game.user.isGM) {
      root.append(h("div", { class: "ef-scope" },
        h("span", { class: "ef-muted" }, "Editando:"),
        h("button", { type: "button", class: ["ef-btn ef-btn-small", this.scope === "world" && "ef-btn-primary"], dataset: { scope: "world" } }, icon("fa-solid fa-users"), " Padrão da mesa (todos)"),
        h("button", { type: "button", class: ["ef-btn ef-btn-small", this.scope === "client" && "ef-btn-primary"], dataset: { scope: "client" } }, icon("fa-solid fa-user"), " Só para mim")));
    } else if (!world.allowPlayerCustom) {
      root.append(h("p", { class: "ef-warnings" }, "O Mestre travou a interface da mesa. Você ainda pode ligar ou desligar os sons nas configurações do módulo."));
    }
    root.append(h("nav", { class: "ef-tabs" }, TABS
      .filter(([id]) => id !== "advanced" || (game.user.isGM && this.scope === "world"))
      .map(([id, label, ic]) => h("button", { type: "button", class: ["ef-tab", this.tab === id && "active"], dataset: { tab: id } }, icon(ic), " ", label))));

    const cols = h("div", { class: "ef-interface-cols" });
    const body = h("div", { class: "ef-tab-body ef-section" });
    const locked = !game.user.isGM && !world.allowPlayerCustom;
    body.append(this[`_tab_${this.tab}`]?.(locked) ?? h("p", {}, ""));
    cols.append(body, this._previewPanel());
    root.append(cols);
    root.append(h("footer", { class: "ef-editor-footer" },
      h("button", { type: "button", class: "ef-btn", dataset: { act: "defaults" } }, icon("fa-solid fa-arrow-rotate-left"), this.scope === "world" ? " Voltar ao padrão do módulo" : " Usar o padrão da mesa"),
      h("span", { class: "ef-spacer" }),
      h("button", { type: "button", class: "ef-btn", dataset: { act: "cancel" } }, "Cancelar"),
      h("button", { type: "button", class: "ef-btn ef-btn-primary", dataset: { act: "save" }, disabled: locked }, icon("fa-solid fa-floppy-disk"), " Salvar")));
    return root;
  }

  _replaceHTML(result, content) { content.replaceChildren(result); }

  _onRender(context, options) {
    super._onRender?.(context, options);
    const root = this.element?.querySelector(".ef-interface");
    if (!root) return;
    root.addEventListener("change", ev => this._onField(ev));
    root.addEventListener("input", ev => { if (ev.target.matches("input[type=range], input[type=color]")) this._onField(ev); });
    root.addEventListener("click", ev => this._onClick(ev));
    applyInterface(this._preview());
  }

  async _preClose(options) {
    await super._preClose?.(options);
    if (!this.saved) applyInterface();
  }

  /* ------------------------------ campos ------------------------------ */

  _field(key, label, control, hint) {
    return h("div", { class: ["ef-field", control.type === "checkbox" && "checkbox"] },
      control.type === "checkbox" ? [control, h("label", {}, label)] : [h("label", {}, label), control],
      hint ? h("p", { class: "ef-hint-text" }, hint) : null);
  }

  _select(key, label, options, hint, locked) {
    const v = String(this.draft[key]);
    const control = h("select", { dataset: { key, kind: "string" }, disabled: locked },
      Object.entries(options).map(([value, o]) => h("option", { value, selected: v === value }, typeof o === "string" ? o : o.label)));
    return this._field(key, label, control, hint);
  }

  _check(key, label, hint, locked) {
    const control = h("input", { type: "checkbox", checked: !!this.draft[key], dataset: { key, kind: "bool" }, disabled: locked });
    return this._field(key, label, control, hint);
  }

  _range(key, label, { min, max, step = 1, unit = "" }, hint, locked) {
    const out = h("span", { class: "ef-range-value" }, `${this.draft[key]}${unit}`);
    const control = h("input", { type: "range", min, max, step, value: this.draft[key], dataset: { key, kind: "number", unit }, disabled: locked });
    return h("div", { class: "ef-field" }, h("label", {}, label, " ", out), control, hint ? h("p", { class: "ef-hint-text" }, hint) : null);
  }

  _color(key, label, hint, locked) {
    const has = /^#[0-9a-f]{6}$/i.test(this.draft[key]);
    return h("div", { class: "ef-field" }, h("label", {}, label),
      h("div", { class: "ef-row ef-row-left" },
        h("input", { type: "checkbox", checked: has, dataset: { colorToggle: key }, disabled: locked, title: "Usar cor própria" }),
        h("input", { type: "color", value: has ? this.draft[key] : "#c9a25a", dataset: { key, kind: "color" }, disabled: locked || !has }),
        h("span", { class: "ef-muted" }, has ? "Cor própria" : "A do tema")),
      hint ? h("p", { class: "ef-hint-text" }, hint) : null);
  }

  _tab_look(locked) {
    const themeLocked = locked || (!game.user.isGM && !worldPrefs().allowPlayerTheme);
    const cards = h("div", { class: "ef-theme-grid" }, Object.entries(THEMES).map(([id, t]) =>
      h("button", { type: "button", class: ["ef-theme-card", `ef-theme-${id}`, this.draft.theme === id && "active"], dataset: { theme: id }, disabled: themeLocked },
        h("span", { class: "ef-theme-swatch" }, h("i", { style: { background: "var(--ef-bg)" } }), h("i", { style: { background: "var(--ef-brass)" } }), h("i", { style: { background: "var(--ef-arcane)" } })),
        h("span", { class: "ef-theme-name" }, t.label))));
    return h("div", { class: "ef-section" },
      h("h4", {}, "Tema"), cards,
      themeLocked && !locked ? h("p", { class: "ef-hint-text" }, "O Mestre definiu o tema da mesa.") : null,
      h("h4", {}, "Cores e texto"),
      this._color("accent", "Cor de destaque (bordas, títulos, botões)", null, locked),
      this._color("highlight", "Cor de brilho (seleção, luzes, acertos parciais)", null, locked),
      this._select("font", "Fonte", FONTS, null, locked),
      this._range("zoom", "Tamanho da interface", { min: 70, max: 150, step: 5, unit: "%" }, null, locked),
      this._range("radius", "Arredondamento dos cantos", { min: -1, max: 16, unit: "px" }, "−1 usa o arredondamento do tema.", locked),
      this._range("opacity", "Opacidade do fundo das janelas", { min: 30, max: 100, step: 5, unit: "%" }, null, locked),
      this._select("pattern", "Textura de fundo", PATTERNS, null, locked),
      this._check("glow", "Efeitos de brilho", null, locked),
      this._check("animations", "Animações (giros, tremores, transições)", "Desligue se preferir menos movimento na tela.", locked),
      this._check("styleHeader", "Aplicar o tema também na barra de título das janelas", null, locked));
  }

  _tab_windows(locked) {
    return h("div", { class: "ef-section" },
      h("h4", {}, "Janela do enigma"),
      this._range("puzzleWidth", "Largura inicial", { min: 380, max: 960, step: 10, unit: "px" }, null, locked),
      this._range("headerImage", "Altura máxima da imagem de capa", { min: 60, max: 400, step: 10, unit: "px" }, null, locked),
      this._check("compact", "Modo compacto (menos espaçamento)", null, locked),
      h("h4", {}, "Painel e editor (Mestre)"),
      this._range("managerWidth", "Largura do painel", { min: 420, max: 1000, step: 10, unit: "px" }, null, locked),
      this._range("managerHeight", "Altura do painel", { min: 400, max: 1000, step: 10, unit: "px" }, null, locked),
      this._range("editorWidth", "Largura do editor", { min: 480, max: 1100, step: 10, unit: "px" }, null, locked),
      this._range("editorHeight", "Altura do editor", { min: 480, max: 1100, step: 10, unit: "px" }, null, locked),
      h("p", { class: "ef-hint-text" }, "Os tamanhos valem para as próximas janelas abertas."));
  }

  _tab_behavior(locked) {
    return h("div", { class: "ef-section" },
      this._select("notifications", "Avisos na tela", { all: "Todos", important: "Só os importantes (resolvido, bloqueado)", none: "Nenhum (só sons e efeitos)" }, null, locked),
      this._check("showAttempts", "Mostrar contador de tentativas e erros", null, locked),
      this._check("showFamily", "Mostrar a categoria do enigma", null, locked),
      this._check("showGmBar", "Mostrar a barra do Mestre na janela do enigma", null, locked),
      this._check("shakeOnFail", "Tremer a janela ao errar", null, locked),
      this._check("flashOnSolve", "Brilhar a janela ao resolver", null, locked),
      this._range("autoCloseDelay", "Espera para fechar sozinho (quando o enigma pede)", { min: 0.5, max: 10, step: 0.5, unit: " s" }, null, locked));
  }

  _tab_sound(locked) {
    const kits = { theme: "O do tema (cada tema tem o seu)", ...Object.fromEntries(Object.entries(SFX_KITS).map(([k, v]) => [k, v.label])) };
    const testRow = h("div", { class: "ef-sfx-grid" }, Object.entries(SFX_EVENTS).map(([ev, label]) => {
      const file = this.draft.soundFiles?.[ev] ?? "";
      const row = h("div", { class: "ef-sfx-row" },
        h("button", { type: "button", class: "ef-btn ef-btn-small ef-btn-icon", title: "Ouvir", dataset: { test: ev } }, icon("fa-solid fa-play")),
        h("span", { class: "ef-sfx-label" }, label));
      if (game.user.isGM && this.scope === "world") {
        row.append(h("input", { type: "text", value: file, placeholder: "som sintetizado", dataset: { soundFile: ev } }),
          h("button", { type: "button", class: "ef-btn ef-btn-small ef-btn-icon", title: "Escolher arquivo", dataset: { pickSound: ev } }, icon("fa-solid fa-folder-open")));
      }
      return row;
    }));
    return h("div", { class: "ef-section" },
      this._check("sfx", "Ligar efeitos sonoros", null, locked),
      this._range("sfxVolume", "Volume", { min: 0, max: 100, step: 5, unit: "%" }, "Também respeita o volume de interface do Foundry.", locked),
      this._select("sfxKit", "Kit de sons", kits, null, locked),
      this._check("sfxUi", "Sons também no painel e no editor", null, locked),
      this._check("sfxTyping", "Som ao digitar respostas", null, locked),
      this._check("sfxTimer", "Tique-taque nos últimos 10 segundos", null, locked),
      h("h4", {}, "Eventos"),
      game.user.isGM && this.scope === "world" ? h("p", { class: "ef-hint-text" }, "Deixe em branco para usar o som sintetizado, ou escolha um arquivo seu (vale para todos os jogadores).") : null,
      testRow);
  }

  _tab_advanced() {
    const css = h("textarea", { class: "mono", rows: 10, dataset: { key: "customCss", kind: "string" } });
    css.value = this.draft.customCss ?? "";
    return h("div", { class: "ef-section" },
      this._check("allowPlayerCustom", "Jogadores podem personalizar a própria interface", "Desligado, todos usam exatamente o padrão da mesa."),
      this._check("allowPlayerTheme", "Jogadores podem escolher o próprio tema", "Desligado, o tema da mesa (ou o do enigma) vale para todos."),
      h("div", { class: "ef-field" }, h("label", {}, "CSS extra (para todos)"), css,
        h("p", { class: "ef-hint-text" }, "Regras CSS aplicadas por cima de tudo. As variáveis começam com --ef- (ex.: --ef-brass, --ef-bg, --ef-arcane). Use os seletores .enigma-forge e .ef-theme-NOME.")),
      h("div", { class: "ef-row ef-row-left" },
        h("button", { type: "button", class: "ef-btn ef-btn-small", dataset: { act: "export" } }, icon("fa-solid fa-file-export"), " Exportar preferências"),
        h("button", { type: "button", class: "ef-btn ef-btn-small", dataset: { act: "import" } }, icon("fa-solid fa-file-import"), " Importar")));
  }

  _previewPanel() {
    const p = this._preview();
    const theme = THEMES[p.theme] ? p.theme : "forja";
    return h("aside", { class: ["ef-preview", `ef-theme-${theme}`] },
      h("div", { class: "ef-preview-window" },
        h("header", { class: "ef-preview-header" }, icon("fa-solid fa-puzzle-piece"), " Pré-visualização"),
        h("div", { class: "ef-preview-content" },
          h("div", { class: "ef-root" },
            h("div", { class: "ef-prompt" }, "“Diga a palavra e entre.”"),
            h("div", { class: "ef-board" },
              h("div", { class: "ef-keypad" },
                h("div", { class: "ef-slots" }, ["4", "7", "", ""].map(c => h("span", { class: ["ef-slot", c && "filled"] }, c))),
                h("div", { class: "ef-keys" }, ["1", "2", "3", "4", "5", "6"].map(k => h("button", { type: "button", class: "ef-btn ef-key", dataset: { previewKey: k } }, k))),
                h("div", { class: "ef-row" }, h("button", { type: "button", class: "ef-btn" }, "Limpar"), h("button", { type: "button", class: "ef-btn ef-btn-primary" }, icon("fa-solid fa-key"), " Abrir")))),
            h("div", { class: "ef-status" },
              h("span", { class: "ef-badge ok" }, icon("fa-solid fa-lock-open"), " Resolvido"),
              h("span", { class: "ef-badge ef-attempts" }, "Tentativas: 1/3"),
              h("span", { class: "ef-family" }, "Fechaduras")),
            h("div", { class: "ef-hints" }, h("ul", {}, h("li", { class: "ef-hint revealed" }, icon("fa-solid fa-lightbulb"), " A resposta ecoa nas paredes.")))))),
      h("p", { class: "ef-hint-text" }, tr("Kit de sons: {0}", { 0: p.sfxKit && SFX_KITS[p.sfxKit] ? tr(SFX_KITS[p.sfxKit].label) : tr("{0} (do tema)", { 0: tr(SFX_KITS[themeKit(theme)].label) }) })));
  }

  /* ------------------------------ eventos ------------------------------ */

  _onField(ev) {
    const t = ev.target;
    if (t.dataset.colorToggle) {
      const key = t.dataset.colorToggle;
      this.draft[key] = t.checked ? (this.element.querySelector(`input[type=color][data-key=${key}]`)?.value || "#c9a25a") : "";
      return this._rerender();
    }
    if (t.dataset.soundFile) {
      this.draft.soundFiles[t.dataset.soundFile] = t.value.trim();
      if (!this.draft.soundFiles[t.dataset.soundFile]) delete this.draft.soundFiles[t.dataset.soundFile];
      return;
    }
    const key = t.dataset.key;
    if (!key) return;
    let v;
    switch (t.dataset.kind) {
      case "bool": v = t.checked; break;
      case "number": v = Number(t.value); break;
      default: v = t.value;
    }
    this.draft[key] = v;
    if (t.dataset.kind === "number") {
      const out = t.closest(".ef-field")?.querySelector(".ef-range-value");
      if (out) out.textContent = `${v}${t.dataset.unit ?? ""}`;
    }
    applyInterface(this._preview());
    if (ev.type === "change" && ["sfxKit", "theme", "font"].includes(key)) this._rerender();
  }

  _rerender() {
    const scroll = this.element?.querySelector(".ef-tab-body")?.scrollTop ?? 0;
    this.render().then(() => { const b = this.element?.querySelector(".ef-tab-body"); if (b) b.scrollTop = scroll; });
  }

  async _onClick(ev) {
    const b = ev.target.closest("button");
    if (!b) return;
    ev.preventDefault();
    const d = b.dataset;
    if (d.tab) { this.tab = d.tab; return this._rerender(); }
    if (d.scope) { this.scope = d.scope; this._load(); if (this.tab === "advanced" && d.scope !== "world") this.tab = "look"; return this._rerender(); }
    if (d.theme) { this.draft.theme = d.theme; playSfx("select", { force: true, themeKit: themeKit(d.theme) }); return this._rerender(); }
    if (d.previewKey) {
      const p = this._preview();
      return playSfx("press", { force: true, kit: p.sfxKit, themeKit: themeKit(p.theme), volume: (p.sfxVolume ?? 60) / 100 });
    }
    if (d.test) {
      const p = this._preview();
      const file = this.draft.soundFiles?.[d.test];
      if (file) return compat.AudioHelper?.play?.({ src: file, volume: (p.sfxVolume ?? 60) / 100, autoplay: true, loop: false }, false);
      return playSfx(d.test, { force: true, kit: p.sfxKit, themeKit: themeKit(p.theme), volume: (p.sfxVolume ?? 60) / 100 });
    }
    if (d.pickSound) {
      const FP = compat.FilePicker;
      if (!FP) return;
      const input = this.element.querySelector(`input[data-sound-file=${d.pickSound}]`);
      new FP({ type: "audio", current: input?.value ?? "", callback: path => { this.draft.soundFiles[d.pickSound] = path; if (input) input.value = path; } }).render(true);
      return;
    }
    switch (d.act) {
      case "cancel": return this.close();
      case "defaults": {
        if (this.scope === "world") this.draft = { ...UI_DEFAULTS, soundFiles: {} };
        else this.draft = { ...worldPrefs() };
        return this._rerender();
      }
      case "save": return this._save();
      case "export": {
        compat.saveDataToFile(JSON.stringify({ world: worldPrefs(), client: clientPrefs() }, null, 2), "application/json", "forja-de-enigmas-interface.json");
        return;
      }
      case "import": return this._import();
    }
  }

  async _save() {
    try {
      if (this.scope === "world") {
        await savePrefs("world", this.draft);
      } else {
        // Guarda só o que difere do padrão da mesa: o resto continua acompanhando o Mestre.
        const world = worldPrefs();
        const diff = {};
        for (const [k, v] of Object.entries(this.draft)) {
          if (WORLD_ONLY.includes(k)) continue;
          if (JSON.stringify(v) !== JSON.stringify(world[k])) diff[k] = v;
        }
        await savePrefs("client", diff);
      }
      this.saved = true;
      applyInterface();
      notify("info", "Interface salva.");
      this.close();
    } catch (err) {
      notify("error", tr("Não consegui salvar: {0}", { 0: err.message }));
    }
  }

  _import() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.addEventListener("change", async () => {
      try {
        const text = await input.files?.[0]?.text();
        const data = JSON.parse(text ?? "{}");
        const src = data.world ?? data;
        for (const k of Object.keys(UI_DEFAULTS)) if (k in src) this.draft[k] = src[k];
        this._rerender();
        notify("info", "Preferências carregadas. Confira e clique em Salvar.");
      } catch (err) { notify("error", tr("Arquivo inválido: {0}", { 0: err.message })); }
    });
    input.click();
  }
}

/** Entrada do menu de configurações: abre a janela única. */
export class InterfaceMenu extends ApplicationV2 {
  render() { InterfaceApp.show(); return this; }
}
