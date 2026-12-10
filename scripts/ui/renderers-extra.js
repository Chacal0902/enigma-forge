/**
 * Desenho dos tipos novos da v1.4 (labirinto, código das cores, torres, mistura alquímica).
 * Mesmo contrato de renderers.js: mount(el, ctx) → { update(session), destroy() }
 */
import { h, icon } from "./dom.js";
import { t } from "../i18n.js";

const btn = (label, onClick, extra = {}) => h("button", { type: "button", class: ["ef-btn", extra.class], title: extra.title, disabled: extra.disabled, onclick: ev => { ev.preventDefault(); onClick(ev); } }, label);

/* ------------------------------- labirinto ------------------------------- */
const KEY_DIR = { ArrowUp: "N", ArrowRight: "E", ArrowDown: "S", ArrowLeft: "W", w: "N", d: "E", s: "S", a: "W", W: "N", D: "E", S: "S", A: "W" };
const maze = (el, ctx) => {
  const { width: w, height: hgt, fog, marker, exit } = ctx.view;
  let session = ctx.session;
  let busy = false;
  const grid = h("div", { class: ["ef-maze", fog && "fog"], tabindex: "0", style: { gridTemplateColumns: `repeat(${w}, 1fr)` } });
  const info = h("p", { class: "ef-muted ef-maze-info" });
  const step = async dir => {
    if (busy) return;
    busy = true;
    try { await ctx.send({ op: "step", dir }, { quiet: true }); } finally { busy = false; }
  };
  grid.addEventListener("keydown", ev => {
    const dir = KEY_DIR[ev.key];
    if (!dir) return;
    ev.preventDefault();
    step(dir);
  });
  const pad = h("div", { class: "ef-maze-pad" },
    h("span"), btn(icon("fa-solid fa-arrow-up"), () => step("N"), { title: "Norte" }), h("span"),
    btn(icon("fa-solid fa-arrow-left"), () => step("W"), { title: "Oeste" }), h("span", { class: "ef-maze-pad-mid" }, "✥"), btn(icon("fa-solid fa-arrow-right"), () => step("E"), { title: "Leste" }),
    h("span"), btn(icon("fa-solid fa-arrow-down"), () => step("S"), { title: "Sul" }), h("span"));
  const draw = () => {
    const st = session.state;
    const known = st.known ?? {};
    const cells = [];
    for (let i = 0; i < w * hgt; i++) {
      const bits = known[i];
      const seen = bits !== undefined;
      const cls = ["ef-maze-cell", seen ? "seen" : "dark", i === st.pos && "here", i === exit && "exit", i === 0 && "start",
        seen && (bits & 1) && "wn", seen && (bits & 2) && "we", seen && (bits & 4) && "ws", seen && (bits & 8) && "ww",
        st.bump && st.bump.at === i && `bump-${st.bump.dir}`];
      cells.push(h("div", { class: cls, notr: true }, i === st.pos ? marker : i === exit ? "⛩" : ""));
    }
    grid.replaceChildren(...cells);
    info.textContent = st.limit
      ? t("Passos: {0} de {1}. Use as setas (ou W A S D) depois de clicar no labirinto.", { 0: st.steps ?? 0, 1: st.limit })
      : t("Passos: {0}. Use as setas (ou W A S D) depois de clicar no labirinto.", { 0: st.steps ?? 0 });
  };
  el.replaceChildren(h("div", { class: "ef-maze-wrap" }, grid, h("div", { class: "ef-maze-side" }, pad, info)));
  draw();
  return { update(next) { session = next; draw(); }, destroy() {} };
};

/* ---------------------------- código das cores ---------------------------- */
const colorcode = (el, ctx) => {
  const { symbols, length, guesses, colors } = ctx.view;
  let session = ctx.session;
  let current = [];
  const gem = (k, extra = {}) => h("span", { class: ["ef-gem", extra.class], style: { "--gem": colors[k] ?? "#888" }, title: symbols[k], notr: true }, extra.text ?? "");
  const board = h("div", { class: "ef-cc-board" });
  const slots = h("div", { class: "ef-cc-current" });
  const palette = h("div", { class: "ef-cc-palette" }, symbols.map((name, k) => h("button", {
    type: "button", class: "ef-btn ef-cc-pick", title: name, notr: true,
    onclick: ev => { ev.preventDefault(); if (current.length < length) { current.push(k); ctx.sfx?.("select"); draw(); } }
  }, gem(k), h("small", { notr: true }, name))));
  const submit = btn([icon("fa-solid fa-key"), " Testar"], async () => {
    if (current.length !== length) return;
    const pegs = current;
    current = [];
    draw();
    await ctx.send({ op: "code", pegs });
  }, { class: "ef-btn-primary" });
  const draw = () => {
    const rows = session.state.rows ?? [];
    board.replaceChildren(...rows.map((r, n) => h("div", { class: "ef-cc-row" },
      h("span", { class: "ef-muted ef-cc-n" }, String(n + 1)),
      h("span", { class: "ef-cc-gems" }, r.pegs.map(k => gem(k))),
      h("span", { class: "ef-cc-fb", title: t("{0} no lugar certo, {1} com a cor certa no lugar errado", { 0: r.exact, 1: r.near }) },
        Array.from({ length: r.exact }, () => h("span", { class: "ef-cc-dot exact" })),
        Array.from({ length: r.near }, () => h("span", { class: "ef-cc-dot near" })),
        Array.from({ length: length - r.exact - r.near }, () => h("span", { class: "ef-cc-dot" }))))));
    slots.replaceChildren(...Array.from({ length }, (_, i) => i < current.length
      ? h("button", { type: "button", class: "ef-cc-slot filled", title: "Tirar", onclick: ev => { ev.preventDefault(); current.splice(i, 1); draw(); } }, gem(current[i]))
      : h("span", { class: "ef-cc-slot" })));
    submit.disabled = current.length !== length;
  };
  const counter = h("p", { class: "ef-muted" });
  const drawCounter = () => { counter.textContent = t("Palpites nesta rodada: {0} de {1}. Ponto cheio: cor e lugar certos. Ponto vazado: cor certa no lugar errado.", { 0: (session.state.rows ?? []).length, 1: guesses }); };
  el.replaceChildren(h("div", { class: "ef-colorcode" },
    counter, board, h("div", { class: "ef-row ef-cc-line" }, slots, btn(icon("fa-solid fa-delete-left"), () => { current.pop(); draw(); }, { title: "Apagar" }), submit), palette));
  draw(); drawCounter();
  return { update(next) { session = next; draw(); drawCounter(); }, destroy() {} };
};

/* -------------------------------- torres -------------------------------- */
const hanoi = (el, ctx) => {
  const { discs, target, labels } = ctx.view;
  let session = ctx.session;
  let selected = null;
  const wrap = h("div", { class: "ef-hanoi-pegs" });
  const info = h("p", { class: "ef-muted" });
  const choose = async p => {
    const pegs = session.state.pegs;
    if (selected === null) {
      if (!pegs[p].length) return;
      selected = p; ctx.sfx?.("select"); draw(); return;
    }
    const from = selected;
    selected = null;
    draw();
    if (from !== p) await ctx.send({ op: "shift", from, to: p });
  };
  const draw = () => {
    const pegs = session.state.pegs;
    wrap.replaceChildren(...pegs.map((stack, p) => h("button", {
      type: "button", class: ["ef-hanoi-peg", p === target && "target", selected === p && "selected"],
      title: p === target ? "Pilar de destino" : "", onclick: ev => { ev.preventDefault(); choose(p); }
    },
    h("span", { class: "ef-hanoi-pole" }),
    h("span", { class: "ef-hanoi-stack" }, [...stack].reverse().map((d, k) => h("span", {
      class: ["ef-hanoi-disc", `d${d}`, selected === p && k === 0 && "lifted"],
      style: { width: `${30 + (d / discs) * 65}%` }, notr: true
    }, labels[d - 1] ?? ""))),
    h("span", { class: "ef-hanoi-base" }))));
    const st = session.state;
    info.textContent = st.limit
      ? t("Movimentos: {0} de {1} (mínimo possível: {2}). Clique num pilar para pegar o disco de cima e em outro para soltar.", { 0: st.moves, 1: st.limit, 2: st.min })
      : t("Movimentos: {0} (mínimo possível: {1}). Clique num pilar para pegar o disco de cima e em outro para soltar.", { 0: st.moves, 1: st.min });
  };
  el.replaceChildren(h("div", { class: "ef-hanoi" }, wrap, info));
  draw();
  return { update(next) { session = next; draw(); }, destroy() {} };
};

/* --------------------------- mistura alquímica --------------------------- */
const alchemy = (el, ctx) => {
  const { props, ingredients, maxDoses, target } = ctx.view;
  let session = ctx.session;
  const totalsOf = added => {
    const out = props.map(() => 0);
    for (const i of added) ingredients[i].values.forEach((v, k) => { out[k] += v; });
    return out;
  };
  const biggest = Math.max(1, ...ingredients.flatMap(i => i.values.map(v => Math.abs(v))));
  const span = Math.max(6, Math.ceil(biggest * maxDoses / 2), ...(target ?? []).map(v => Math.abs(v) + 2));
  const bars = h("div", { class: "ef-alc-bars" });
  const doses = h("div", { class: "ef-alc-doses" });
  const result = h("p", { class: "ef-alc-result" });
  const shelf = h("div", { class: "ef-alc-shelf" }, ingredients.map((ing, i) => h("button", {
    type: "button", class: "ef-btn ef-alc-ing", notr: true,
    onclick: ev => { ev.preventDefault(); ctx.send({ op: "add", i }); }
  }, h("strong", { notr: true }, ing.label), h("small", { notr: true }, ing.values.map((v, k) => `${props[k]} ${v >= 0 ? "+" : ""}${v}`).join(" · ")))));
  const draw = () => {
    const st = session.state;
    const totals = totalsOf(st.added ?? []);
    bars.replaceChildren(...props.map((name, k) => {
      const pct = v => `${50 + (Math.max(-span, Math.min(span, v)) / span) * 50}%`;
      return h("div", { class: "ef-alc-bar" },
        h("span", { class: "ef-alc-name", notr: true }, name),
        h("span", { class: "ef-alc-track" },
          h("span", { class: "ef-alc-zero" }),
          h("span", { class: ["ef-alc-fill", totals[k] < 0 && "neg"], style: totals[k] >= 0 ? { left: "50%", width: `${(Math.min(span, totals[k]) / span) * 50}%` } : { left: pct(totals[k]), width: `${(Math.min(span, -totals[k]) / span) * 50}%` } }),
          target ? h("span", { class: "ef-alc-target", style: { left: pct(target[k]) }, title: String(target[k]) }) : null),
        h("span", { class: ["ef-alc-val", target && totals[k] === target[k] && "ok"] }, target ? `${totals[k]} / ${target[k]}` : String(totals[k])));
    }));
    doses.replaceChildren(h("span", { class: "ef-muted" }, t("Doses: {0} de {1}", { 0: (st.added ?? []).length, 1: maxDoses })), " ",
      ...(st.added ?? []).map(i => h("span", { class: "ef-badge", notr: true }, ingredients[i].label)));
    if (st.last && !st.last.ok) { result.textContent = t("Última poção: {0}. Não era essa.", { 0: st.last.totals.map((v, k) => `${props[k]} ${v}`).join(", ") }); result.className = "ef-alc-result bad"; }
    else result.textContent = "";
  };
  el.replaceChildren(h("div", { class: "ef-alchemy" },
    h("div", { class: "ef-alc-cauldron" }, h("span", { class: "ef-alc-pot" }, "⚗"), bars),
    doses, shelf,
    h("div", { class: "ef-row" },
      btn([icon("fa-solid fa-rotate-left"), " Desfazer dose"], () => ctx.send({ op: "undo" })),
      btn([icon("fa-solid fa-trash"), " Esvaziar"], () => ctx.send({ op: "clear" })),
      btn([icon("fa-solid fa-flask-vial"), " Despejar e provar"], () => ctx.send({ op: "pour" }), { class: "ef-btn-primary" })),
    result));
  draw();
  return { update(next) { session = next; draw(); }, destroy() {} };
};

export const EXTRA_RENDERERS = { maze, colorcode, hanoi, alchemy };
