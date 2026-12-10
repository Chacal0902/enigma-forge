/**
 * Janela "Distribuir enigma" (v1.4): quem pode abrir, mostrar agora (a todos ou a jogadores
 * escolhidos), entregar como item no inventário e colocar como objeto na cena.
 */
import { MODULE_ID, notify, log, compat } from "../constants.js";
import { store } from "../foundry/store.js";
import { rpc } from "../foundry/socket.js";
import { normalizeDefinition } from "../logic/definition.js";
import { ValidationError } from "../logic/util.js";
import {
  givePuzzleItem, listPuzzleItems, removePuzzleItem, placePuzzleObject, listPuzzleObjects, removePuzzleObject,
  DEFAULT_ITEM_IMG, DEFAULT_OBJECT_IMG
} from "../foundry/distribute.js";
import { h, icon } from "./dom.js";
import { prefs } from "./interface.js";
import { playSfx } from "./sfx.js";
import { t as tr } from "../i18n.js";

const { ApplicationV2 } = foundry.applications.api;

export class DistributeApp extends ApplicationV2 {
  static DEFAULT_OPTIONS = {
    classes: ["enigma-forge", "ef-distribute-app"],
    window: { icon: "fa-solid fa-share-nodes", resizable: true },
    position: { width: 620, height: 720 }
  };

  static open(puzzleId) {
    if (!game.user.isGM) return notify("warn", "Só o Mestre pode abrir o painel.");
    const id = `${MODULE_ID}-distribute-${puzzleId}`;
    const existing = foundry.applications.instances?.get?.(id);
    if (existing) { existing.render({ force: true }); existing.bringToFront?.(); return existing; }
    const app = new DistributeApp({ id, puzzleId });
    app.render({ force: true });
    return app;
  }

  constructor(options = {}) {
    super(options);
    this.puzzleId = options.puzzleId;
    const def = store.getDefinition(this.puzzleId);
    this.showTo = new Set();
    this.access = foundry.utils.deepClone(def?.access ?? { mode: "all", users: [] });
    this.actors = new Set();
    this.item = { name: def?.title || def?.name || "", img: DEFAULT_ITEM_IMG, text: "", consumeOnSolve: false };
    this.object = { img: DEFAULT_OBJECT_IMG, size: 1, range: 2, hideOnSolve: false, hidden: false };
  }

  get def() { return store.getDefinition(this.puzzleId); }
  get title() { return tr("Distribuir: {0}", { 0: this.def?.name ?? this.puzzleId }); }

  _players() { return (game.users?.contents ?? [...(game.users ?? [])]).filter(u => !u.isGM); }
  _characters() {
    const all = game.actors?.contents ?? [...(game.actors ?? [])];
    return all.filter(a => a.hasPlayerOwner || a.type === "character").sort((a, b) => String(a.name).localeCompare(String(b.name)));
  }

  async _renderHTML() {
    const def = this.def;
    if (!def) return h("p", { class: "ef-error" }, "Puzzle não encontrado. Ele pode ter sido apagado.");
    const players = this._players();
    const userBox = (set, u, name) => h("label", { class: ["ef-pick-user", !u.active && "offline"] },
      h("input", { type: "checkbox", checked: set.has(u.id), dataset: { [name]: u.id } }),
      h("span", { notr: true }, u.name), u.active ? null : h("small", { class: "ef-muted" }, " (offline)"));
    const sec = (ic, title, hint, ...body) => h("section", { class: "ef-dist-section" },
      h("h3", {}, icon(ic), " ", title), hint ? h("p", { class: "ef-muted" }, hint) : null, ...body);

    // 1) Quem pode abrir
    const accessUsers = new Set(this.access.users);
    const access = sec("fa-solid fa-user-lock", "Quem pode abrir", "Vale para todos os jeitos de abrir: portas, itens, objetos, links e o botão de mostrar.",
      h("div", { class: "ef-row" },
        h("label", {}, h("input", { type: "radio", name: "ef-access", value: "all", checked: this.access.mode !== "users", dataset: { access: "all" } }), " ", "Todos os jogadores"),
        h("label", {}, h("input", { type: "radio", name: "ef-access", value: "users", checked: this.access.mode === "users", dataset: { access: "users" } }), " ", "Só os jogadores escolhidos")),
      this.access.mode === "users"
        ? h("div", { class: "ef-user-grid" }, players.length ? players.map(u => userBox(accessUsers, u, "accessUser")) : h("span", { class: "ef-muted" }, "Nenhum jogador neste mundo."))
        : null,
      h("div", { class: "ef-row" }, h("button", { type: "button", class: "ef-btn", dataset: { act: "save-access" } }, icon("fa-solid fa-floppy-disk"), " Salvar quem pode abrir")));

    // 2) Mostrar agora
    const show = sec("fa-solid fa-eye", "Mostrar agora", "Abre a janela do enigma na tela dos jogadores conectados.",
      h("div", { class: "ef-user-grid" }, players.length ? players.map(u => userBox(this.showTo, u, "showUser")) : h("span", { class: "ef-muted" }, "Nenhum jogador neste mundo.")),
      h("div", { class: "ef-row" },
        h("button", { type: "button", class: "ef-btn ef-btn-primary", dataset: { act: "show-all" } }, icon("fa-solid fa-users"), " Mostrar a todos"),
        h("button", { type: "button", class: "ef-btn", dataset: { act: "show-some" }, disabled: !this.showTo.size }, icon("fa-solid fa-user-check"), " Mostrar só aos marcados")));

    // 3) Item no inventário
    const chars = this._characters();
    const items = listPuzzleItems(def.id);
    const itemSec = sec("fa-solid fa-sack-xmark", "Como item no inventário", "O personagem recebe um item. Ao usar o item (ou clicar em Examinar na descrição), o enigma abre.",
      h("div", { class: "ef-user-grid" }, chars.length
        ? chars.map(a => h("label", { class: "ef-pick-user" }, h("input", { type: "checkbox", checked: this.actors.has(a.uuid), dataset: { actor: a.uuid } }), h("span", { notr: true }, a.name)))
        : h("span", { class: "ef-muted" }, "Nenhum personagem de jogador neste mundo.")),
      this._text("item.name", "Nome do item", this.item.name),
      this._file("item.img", "Imagem do item", this.item.img),
      this._text("item.text", "Descrição (opcional)", this.item.text),
      this._check("item.consumeOnSolve", "O item some do inventário quando o enigma for resolvido", this.item.consumeOnSolve),
      h("div", { class: "ef-row" }, h("button", { type: "button", class: "ef-btn ef-btn-primary", dataset: { act: "give" }, disabled: !this.actors.size }, icon("fa-solid fa-hand-holding"), " Entregar aos marcados")),
      items.length ? h("ul", { class: "ef-target-list" }, items.map(x => h("li", {},
        h("span", { notr: true }, `${x.actorName}: ${x.name}`), h("span", { class: "ef-spacer" }),
        h("button", { type: "button", class: "ef-btn ef-btn-small", title: "Remover do inventário", dataset: { act: "remove-item", uuid: x.uuid } }, icon("fa-solid fa-trash"))))) : null);

    // 4) Objeto na cena
    const objects = listPuzzleObjects(def.id);
    const objSec = sec("fa-solid fa-cube", "Como objeto na cena", "Cria um tile no centro da tela atual. Os jogadores clicam nele (perto o bastante do token) para abrir o enigma. Depois mova e redimensione o tile como quiser.",
      this._file("object.img", "Imagem do objeto", this.object.img),
      h("div", { class: "ef-grid-2" },
        this._number("object.size", "Tamanho (em quadrados)", this.object.size, 0.25, 10, 0.25),
        this._number("object.range", "Alcance para interagir (quadrados, 0 = qualquer distância)", this.object.range, 0, 99, 1)),
      this._check("object.hideOnSolve", "Esconder o objeto quando o enigma for resolvido (progresso compartilhado)", this.object.hideOnSolve),
      this._check("object.hidden", "Começar escondido (revele quando quiser)", this.object.hidden),
      h("div", { class: "ef-row" }, h("button", { type: "button", class: "ef-btn ef-btn-primary", dataset: { act: "place" }, disabled: !canvas?.scene }, icon("fa-solid fa-location-dot"), " Colocar na cena atual")),
      objects.length ? h("ul", { class: "ef-target-list" }, objects.map(x => h("li", {},
        h("span", { notr: true }, `${x.sceneName}${x.tile.hidden ? " (escondido)" : ""}`), h("span", { class: "ef-spacer" }),
        x.scene.id === canvas?.scene?.id ? h("button", { type: "button", class: "ef-btn ef-btn-small", title: "Ir até o objeto", dataset: { act: "pan", uuid: x.uuid } }, icon("fa-solid fa-crosshairs")) : null,
        h("button", { type: "button", class: "ef-btn ef-btn-small", title: x.tile.hidden ? "Revelar" : "Esconder", dataset: { act: "toggle-hidden", uuid: x.uuid } }, icon(x.tile.hidden ? "fa-solid fa-eye" : "fa-solid fa-eye-slash")),
        h("button", { type: "button", class: "ef-btn ef-btn-small", title: "Remover da cena", dataset: { act: "remove-object", uuid: x.uuid } }, icon("fa-solid fa-trash"))))) : null);

    return h("div", { class: "ef-distribute" }, access, show, itemSec, objSec);
  }

  _text(path, label, value) {
    return h("div", { class: "ef-field" }, h("label", {}, label), h("input", { type: "text", value: value ?? "", dataset: { path } }));
  }
  _file(path, label, value) {
    return h("div", { class: "ef-field" }, h("label", {}, label), h("div", { class: "ef-file" },
      h("input", { type: "text", value: value ?? "", dataset: { path } }),
      h("button", { type: "button", class: "ef-btn ef-btn-small", dataset: { pick: path } }, icon("fa-solid fa-folder-open"))));
  }
  _number(path, label, value, min, max, step) {
    return h("div", { class: "ef-field" }, h("label", {}, label), h("input", { type: "number", value, min, max, step, dataset: { path, kind: "number" } }));
  }
  _check(path, label, value) {
    return h("div", { class: "ef-field checkbox" }, h("label", {}, h("input", { type: "checkbox", checked: !!value, dataset: { path, kind: "bool" } }), " ", label));
  }

  _replaceHTML(result, content) { content.replaceChildren(result); }

  _onRender(context, options) {
    super._onRender?.(context, options);
    const root = this.element?.querySelector(".ef-distribute");
    if (!root) return;
    root.addEventListener("click", ev => this._onClick(ev));
    root.addEventListener("click", ev => { if (ev.target.closest("button") && prefs().sfxUi) playSfx("click"); }, true);
    root.addEventListener("change", ev => this._onChange(ev));
    root.addEventListener("input", ev => { if (ev.target.matches("input[type=text]")) this._onChange(ev, true); });
  }

  _onChange(ev, quiet = false) {
    const el = ev.target;
    const d = el.dataset ?? {};
    if (d.path) {
      const v = d.kind === "bool" ? el.checked : d.kind === "number" ? Number(el.value) : el.value;
      foundry.utils.setProperty(this, d.path, v);
      return;
    }
    if (quiet) return;
    if (d.access) { this.access.mode = d.access; return this.render(); }
    if (d.accessUser) { const set = new Set(this.access.users); el.checked ? set.add(d.accessUser) : set.delete(d.accessUser); this.access.users = [...set]; return; }
    if (d.showUser) { el.checked ? this.showTo.add(d.showUser) : this.showTo.delete(d.showUser); return this.render(); }
    if (d.actor) { el.checked ? this.actors.add(d.actor) : this.actors.delete(d.actor); return this.render(); }
  }

  async _onClick(ev) {
    const b = ev.target.closest("button");
    if (!b) return;
    ev.preventDefault();
    if (b.dataset.pick) return this._pickFile(b.dataset.pick);
    const act = b.dataset.act;
    if (!act) return;
    const def = this.def;
    if (!def) return notify("error", "Puzzle não encontrado. Ele pode ter sido apagado.");
    b.disabled = true;
    try {
      switch (act) {
        case "save-access": {
          const { def: next, warnings } = normalizeDefinition({ ...def, access: { mode: this.access.mode, users: this.access.users } });
          await store.saveDefinition(next);
          for (const w of warnings) notify("warn", w);
          notify("info", next.access.mode === "users" ? tr("Só {0} jogador(es) podem abrir este enigma.", { 0: next.access.users.length }) : "Todos os jogadores podem abrir este enigma.");
          break;
        }
        case "show-all":
          await rpc.request("gm.show", { puzzleId: def.id });
          notify("info", "Enigma aberto para os jogadores.");
          break;
        case "show-some": {
          const ids = [...this.showTo];
          if (!ids.length) break;
          if (def.access?.mode === "users") {
            const blocked = ids.filter(id => !def.access.users.includes(id));
            if (blocked.length) notify("warn", tr("{0} jogador(es) marcado(s) não podem abrir este enigma (veja “Quem pode abrir”).", { 0: blocked.length }));
          }
          await rpc.request("gm.show", { puzzleId: def.id, userIds: ids });
          notify("info", tr("Enigma mostrado a {0} jogador(es).", { 0: ids.length }));
          break;
        }
        case "give": {
          const n = await givePuzzleItem(def, [...this.actors], this.item);
          notify("info", tr("{0} item(ns) entregue(s).", { 0: n }));
          // Enigma restrito: avisa se algum dono desses personagens não pode abrir.
          if (def.access?.mode === "users") {
            const allowed = new Set(def.access.users);
            const blocked = new Set();
            for (const uuid of this.actors) {
              const actor = await fromUuid(uuid);
              for (const u of this._players()) {
                const owns = actor?.testUserPermission?.(u, "OWNER") || u.character?.uuid === uuid;
                if (owns && !allowed.has(u.id)) blocked.add(u.id);
              }
            }
            if (blocked.size) notify("warn", tr("{0} jogador(es) dono(s) desses personagens não podem abrir este enigma (veja “Quem pode abrir”).", { 0: blocked.size }));
          }
          break;
        }
        case "remove-item": await removePuzzleItem(b.dataset.uuid); break;
        case "place": {
          await placePuzzleObject(def, this.object);
          notify("info", "Objeto colocado no centro da tela. Mova o tile para onde quiser.");
          break;
        }
        case "remove-object": await removePuzzleObject(b.dataset.uuid); break;
        case "toggle-hidden": {
          const tile = await fromUuid(b.dataset.uuid);
          if (tile) await tile.update({ hidden: !tile.hidden });
          break;
        }
        case "pan": {
          const tile = await fromUuid(b.dataset.uuid);
          if (tile) canvas?.animatePan?.({ x: tile.x + tile.width / 2, y: tile.y + tile.height / 2 });
          break;
        }
      }
    } catch (err) {
      log.error("Distribuir", err);
      notify("error", err instanceof ValidationError ? err.messages.join(" ") : err.message);
    }
    this.render();
  }

  _pickFile(path) {
    const FP = compat.FilePicker;
    if (!FP) return;
    new FP({ type: "image", current: foundry.utils.getProperty(this, path), callback: p => { foundry.utils.setProperty(this, path, p); this.render(); } }).render(true);
  }
}
