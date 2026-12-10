/**
 * Desenho de cada tipo de puzzle. Funções puras de DOM: recebem o estado público
 * e mandam intenções pelo ctx.send(ação). Nenhuma decide se a resposta está certa.
 *
 * Cada renderizador: mount(el, ctx) → { update(session), destroy() }
 * ctx = { view, perUser, session, send(action), isGM }
 */
import { h, s, icon } from "./dom.js";
import { parseLaserGrid, simulateLasers, pipesPowered } from "../logic/types-engine.js";
import { RUNES } from "../logic/types-lock.js";
import { TECH_RENDERERS } from "./renderers-tech.js";
import { EXTRA_RENDERERS } from "./renderers-extra.js";
import { t } from "../i18n.js";

/** Renderizador que redesenha tudo a cada atualização (para puzzles pequenos). */
const simple = render => (el, ctx) => {
  let session = ctx.session;
  const draw = () => el.replaceChildren(render(ctx, session));
  draw();
  return { update(next) { session = next; draw(); }, destroy() {} };
};

const btn = (label, onClick, extra = {}) => h("button", { type: "button", class: ["ef-btn", extra.class], title: extra.title, disabled: extra.disabled, onclick: ev => { ev.preventDefault(); onClick(ev); } }, label);

/* ------------------------------- teclado ------------------------------- */
const keypadBoard = (ctx, sess) => {
  const { alphabet, masked, length } = ctx.view;
  const entry = sess.state.entry ?? [];
  const slots = h("div", { class: "ef-slots" }, Array.from({ length }, (_, i) =>
    h("span", { class: ["ef-slot", i < entry.length && "filled"] }, i < entry.length ? (masked ? "●" : entry[i]) : "")));
  const keys = h("div", { class: ["ef-keys", alphabet.length > 12 && "wide"] }, alphabet.map(ch => btn(ch, () => ctx.send({ op: "press", ch }), { class: "ef-key" })));
  const controls = h("div", { class: "ef-row" },
    btn([icon("fa-solid fa-delete-left"), " Apagar"], () => ctx.send({ op: "back" })),
    btn("Limpar", () => ctx.send({ op: "clear" })),
    btn([icon("fa-solid fa-key"), " Abrir"], () => ctx.send({ op: "submit" }), { class: "ef-btn-primary", disabled: entry.length < length }));
  return h("div", { class: "ef-keypad" }, slots, keys, controls,
    h("p", { class: "ef-muted ef-kbd-hint" }, "Dica: dá para digitar pelo teclado (Backspace apaga, Enter abre)."));
};
let lastKeypad = null;
const keypad = (el, ctx) => {
  let session = ctx.session;
  const draw = () => el.replaceChildren(keypadBoard(ctx, session));
  // Teclado físico: vale para o último teclado que o jogador abriu ou clicou, nunca dentro de campos de texto.
  const mark = () => { lastKeypad = el; };
  mark();
  el.addEventListener("pointerdown", mark);
  const onKey = ev => {
    if (!el.isConnected || lastKeypad !== el || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.target?.closest?.("input, textarea, select, [contenteditable]")) return;
    const active = document.activeElement;
    if (active && active !== document.body && !el.closest(".application")?.contains(active)) return;
    const { alphabet } = ctx.view;
    const key = ev.key.length === 1 ? ev.key : null;
    if (ev.key === "Backspace") { ev.preventDefault(); ctx.send({ op: "back" }); }
    else if (ev.key === "Enter") { ev.preventDefault(); ctx.send({ op: "submit" }); }
    else if (key) {
      const ch = alphabet.find(a => a === key) ?? alphabet.find(a => a.toLowerCase() === key.toLowerCase());
      if (ch) { ev.preventDefault(); ctx.send({ op: "press", ch }); }
    }
  };
  document.addEventListener("keydown", onKey);
  draw();
  return { update(next) { session = next; draw(); }, destroy() { document.removeEventListener("keydown", onKey); el.removeEventListener("pointerdown", mark); if (lastKeypad === el) lastKeypad = null; } };
};

/* ---------------------------- texto (senha) ---------------------------- */
function textAnswer(ctx, placeholder) {
  const input = h("input", { type: "text", class: "ef-input", placeholder: placeholder || "Sua resposta…", maxlength: 500, autocomplete: "off" });
  const submit = () => {
    const text = input.value.trim();
    if (!text) return;
    ctx.send({ op: "submit", text }).then(r => { if (r?.outcome) input.value = ""; });
  };
  input.addEventListener("keydown", ev => { if (ev.key === "Enter") { ev.preventDefault(); submit(); } });
  return h("div", { class: "ef-row ef-answer" }, input, btn([icon("fa-solid fa-feather"), " Responder"], submit, { class: "ef-btn-primary" }));
}

const password = (el, ctx) => {
  el.replaceChildren(textAnswer(ctx, ctx.view.placeholder));
  return { update() {}, destroy() {} };
};

/* ------------------------------ cifra ------------------------------ */
const cipher = (el, ctx) => {
  const v = ctx.view;
  const parts = [h("div", { class: ["ef-ciphertext", v.method === "runes" && "runes"] }, v.ciphertext)];
  if (v.clues?.length) {
    parts.push(h("div", { class: "ef-clues" }, h("span", { class: "ef-muted" }, "Pistas: "), v.clues.map(c => h("span", { class: "ef-clue" }, `${c.cipher} = ${c.plain}`))));
  }
  if (v.helper?.from) {
    parts.push(h("div", { class: "ef-helper" },
      h("div", { class: "ef-helper-row" }, [...v.helper.from].map(c => h("span", {}, c))),
      v.helper.to ? h("div", { class: "ef-helper-row alt" }, [...v.helper.to].map(c => h("span", {}, c))) : null));
  }
  if (v.helper?.runes) parts.push(h("div", { class: "ef-helper-row runes" }, RUNES.map(r => h("span", {}, r))));
  // Rascunho: o jogador anota "esta letra vira aquela" e vê a mensagem parcialmente decifrada.
  if (v.method !== "runes") {
    const notes = {};
    const letters = [...new Set([...String(v.ciphertext ?? "").toUpperCase()].filter(ch => /[A-Z]/.test(ch)))].sort();
    const preview = h("div", { class: "ef-cipher-draft-text", notr: true });
    const refresh = () => {
      preview.replaceChildren(...[...String(v.ciphertext ?? "")].map(ch => {
        const up = ch.toUpperCase();
        if (!/[A-Z]/.test(up)) return document.createTextNode(ch);
        return h("span", { class: ["ef-draft-ch", notes[up] && "set"], notr: true }, notes[up] ?? "·");
      }));
    };
    const grid = h("div", { class: "ef-cipher-draft-grid" }, letters.map(L => h("label", { class: "ef-draft-cell" },
      h("span", { notr: true }, L),
      h("input", { type: "text", maxlength: 1, class: "ef-draft-in", "aria-label": L, oninput: ev => { const x = ev.target.value.toUpperCase().replace(/[^A-Z]/g, ""); ev.target.value = x; if (x) notes[L] = x; else delete notes[L]; refresh(); } }))));
    refresh();
    parts.push(h("details", { class: "ef-cipher-draft" }, h("summary", {}, icon("fa-solid fa-pencil"), " Rascunho (só você vê)"), grid, preview));
  }
  parts.push(textAnswer(ctx, "A mensagem decifrada…"));
  el.replaceChildren(h("div", { class: "ef-cipher" }, parts));
  return { update() {}, destroy() {} };
};

/* -------------------------- múltipla escolha -------------------------- */
const choice = simple((ctx, sess) => {
  const sel = sess.state.selected ?? [];
  return h("div", { class: "ef-choice" },
    h("div", { class: "ef-options" }, ctx.view.options.map((opt, i) =>
      btn([h("span", { class: "ef-opt-mark" }, ctx.view.multiple ? (sel.includes(i) ? "☑" : "☐") : (sel.includes(i) ? "◉" : "○")), " ", opt],
        () => ctx.send({ op: "toggle", i }), { class: ["ef-option", sel.includes(i) && "selected"] }))),
    h("div", { class: "ef-row" }, btn([icon("fa-solid fa-check"), " Confirmar"], () => ctx.send({ op: "submit" }), { class: "ef-btn-primary", disabled: !sel.length })));
});

/* ------------------------------ discos ------------------------------ */
const dials = (el, ctx) => {
  const { style, symbols, count } = ctx.view;
  const n = symbols.length;
  let session = ctx.session;
  const angles = [];
  const draw = () => {
    const pos = session.state.pos ?? [];
    if (style === "rings") {
      const size = 300, c = size / 2;
      const ringW = Math.min(34, (c - 30) / count);
      const svg = s("svg", { viewBox: `0 0 ${size} ${size}`, class: "ef-rings" });
      for (let r = 0; r < count; r++) {
        const outer = c - 6 - r * ringW;
        const mid = outer - ringW / 2;
        // rotação acumulada para animar sempre pelo caminho mais curto
        const target = -pos[r] * 360 / n;
        if (angles[r] === undefined) angles[r] = target;
        else {
          let delta = ((target - angles[r]) % 360 + 540) % 360 - 180;
          angles[r] += delta;
        }
        const g = s("g", { class: "ef-ring", style: `transform: rotate(${angles[r]}deg)` });
        g.append(s("circle", { cx: c, cy: c, r: mid, class: `ef-ring-band band-${r % 2}`, "stroke-width": ringW - 2 }));
        for (let k = 0; k < n; k++) {
          const a = (k * 360 / n - 90) * Math.PI / 180;
          g.append(s("text", { x: c + mid * Math.cos(a), y: c + mid * Math.sin(a), class: "ef-ring-sym", "text-anchor": "middle", "dominant-baseline": "central", transform: `rotate(${k * 360 / n} ${c + mid * Math.cos(a)} ${c + mid * Math.sin(a)})` }, symbols[k]));
        }
        svg.append(g);
      }
      svg.append(s("circle", { cx: c, cy: c, r: Math.max(8, c - 6 - count * ringW - 4), class: "ef-ring-core" }));
      svg.append(s("path", { d: `M ${c - 9} 2 L ${c + 9} 2 L ${c} 16 Z`, class: "ef-ring-marker" }));
      const controls = h("div", { class: "ef-ring-controls" }, Array.from({ length: count }, (_, r) =>
        h("div", { class: "ef-ring-ctl" }, h("span", { class: "ef-muted" }, `Anel ${r + 1}`),
          btn(icon("fa-solid fa-rotate-left"), () => ctx.send({ op: "rotate", i: r, dir: -1 }), { title: "Girar para a esquerda" }),
          btn(icon("fa-solid fa-rotate-right"), () => ctx.send({ op: "rotate", i: r, dir: 1 }), { title: "Girar para a direita" }))));
      el.replaceChildren(h("div", { class: "ef-dials rings" }, svg, controls));
      return;
    }
    const cols = Array.from({ length: count }, (_, i) => {
      const p = pos[i] ?? 0;
      const prev = symbols[(p - 1 + n) % n], cur = symbols[p], next = symbols[(p + 1) % n];
      if (style === "statues") {
        return h("div", { class: "ef-statue", onwheel: ev => { ev.preventDefault(); ctx.send({ op: "rotate", i, dir: ev.deltaY > 0 ? 1 : -1 }); } },
          h("div", { class: "ef-statue-face" }, cur),
          h("div", { class: "ef-row tight" },
            btn(icon("fa-solid fa-rotate-left"), () => ctx.send({ op: "rotate", i, dir: -1 })),
            btn(icon("fa-solid fa-rotate-right"), () => ctx.send({ op: "rotate", i, dir: 1 }))));
      }
      return h("div", { class: "ef-drum", onwheel: ev => { ev.preventDefault(); ctx.send({ op: "rotate", i, dir: ev.deltaY > 0 ? 1 : -1 }); } },
        btn(icon("fa-solid fa-chevron-up"), () => ctx.send({ op: "rotate", i, dir: -1 }), { class: "ef-drum-btn" }),
        h("div", { class: "ef-drum-window" }, h("span", { class: "ef-drum-side" }, prev), h("span", { class: "ef-drum-cur" }, cur), h("span", { class: "ef-drum-side" }, next)),
        btn(icon("fa-solid fa-chevron-down"), () => ctx.send({ op: "rotate", i, dir: 1 }), { class: "ef-drum-btn" }));
    });
    el.replaceChildren(h("div", { class: ["ef-dials", style] }, cols));
  };
  draw();
  return {
    update(next) {
      session = next;
      if (style === "rings") {
        // atualiza só a rotação dos anéis, para a animação funcionar
        const pos = session.state.pos ?? [];
        const rings = el.querySelectorAll(".ef-ring");
        if (rings.length === count) {
          rings.forEach((g, r) => {
            const target = -pos[r] * 360 / n;
            const delta = ((target - angles[r]) % 360 + 540) % 360 - 180;
            angles[r] += delta;
            g.style.transform = `rotate(${angles[r]}deg)`;
          });
          return;
        }
      }
      draw();
    },
    destroy() {}
  };
};

/* --------------------------- interruptores --------------------------- */
const switches = simple((ctx, sess) => {
  const { rows, cols } = ctx.view;
  const cells = sess.state.cells ?? [];
  return h("div", { class: "ef-switches", style: { gridTemplateColumns: `repeat(${cols}, 1fr)` } },
    cells.slice(0, rows * cols).map((v, i) => h("button", {
      type: "button", class: ["ef-lever", v ? "on" : "off"], title: v ? "Ligada" : "Desligada",
      onclick: ev => { ev.preventDefault(); ctx.send({ op: "press", i }); }
    }, h("span", { class: "ef-lever-handle" }))));
});

/* ----------------------------- sequência ----------------------------- */
const sequence = (el, ctx) => {
  let session = ctx.session;
  let shownDemo = session.state.demo?.n ?? 0;
  let playing = false;
  const play = order => {
    playing = true;
    const buttons = () => [...el.querySelectorAll(".ef-seq-btn")];
    buttons().forEach(b => { b.disabled = true; });
    order.forEach((k, step) => {
      setTimeout(() => {
        const b = buttons()[k];
        if (!b) return;
        b.classList.add("lit");
        ctx.sfx?.("press");
        setTimeout(() => b.classList.remove("lit"), 420);
      }, 300 + step * 600);
    });
    setTimeout(() => { playing = false; draw(); }, 300 + order.length * 600 + 200);
  };
  const draw = () => {
    const sess = session;
    const pressed = sess.state.pressed ?? [];
    const dots = ctx.view.showProgress
      ? h("div", { class: "ef-dots" }, Array.from({ length: ctx.view.length }, (_, i) => h("span", { class: ["ef-dot", i < pressed.length && "on"] })))
      : null;
    const demo = ctx.view.demo > 0
      ? btn([icon("fa-solid fa-eye"), " ", t("Ver a sequência ({0})", { 0: sess.state.demosLeft ?? 0 })], () => ctx.send({ op: "peek" }), { disabled: playing || !(sess.state.demosLeft > 0) })
      : null;
    el.replaceChildren(h("div", { class: "ef-sequence" }, dots,
      h("div", { class: "ef-seq-buttons" }, ctx.view.symbols.map((sym, i) => btn(sym, () => ctx.send({ op: "press", i }), { class: "ef-seq-btn", disabled: playing }))),
      h("div", { class: "ef-row" }, demo, btn([icon("fa-solid fa-arrow-rotate-left"), " Recomeçar"], () => ctx.send({ op: "reset" }), { disabled: playing }))));
  };
  draw();
  return {
    update(next) {
      session = next;
      const d = next.state.demo;
      if (d?.order && d.n !== shownDemo) { shownDemo = d.n; draw(); play(d.order); return; }
      if (!playing) draw();
    },
    destroy() {}
  };
};

/* ------------------------ blocos deslizantes ------------------------ */
const sliding = (el, ctx) => {
  let session = ctx.session;
  let preview = false;
  const draw = () => {
    const board = slidingBoard(ctx, session, preview);
    const toggle = btn([icon(preview ? "fa-solid fa-eye-slash" : "fa-solid fa-eye"), preview ? " Voltar ao quebra-cabeça" : " Ver como fica pronto"], () => { preview = !preview; draw(); }, { class: "ef-btn-small" });
    el.replaceChildren(h("div", { class: "ef-sliding-wrap" }, board, h("div", { class: "ef-row" }, toggle)));
  };
  draw();
  return { update(next) { session = next; if (!preview) draw(); }, destroy() {} };
};
const slidingBoard = (ctx, sess, preview) => {
  const n = ctx.view.size;
  const tiles = preview ? [...Array.from({ length: n * n - 1 }, (_, i) => i + 1), 0] : (sess.state.tiles ?? []);
  return h("div", { class: ["ef-sliding", preview && "preview"], style: { gridTemplateColumns: `repeat(${n}, 1fr)` } },
    tiles.map((t, i) => {
      if (t === 0) return h("div", { class: "ef-tile empty" });
      const style = {};
      if (ctx.view.image) {
        const r = Math.floor((t - 1) / n), c = (t - 1) % n;
        Object.assign(style, { backgroundImage: `url("${encodeURI(ctx.view.image)}")`, backgroundSize: `${n * 100}% ${n * 100}%`, backgroundPosition: `${(c / (n - 1)) * 100}% ${(r / (n - 1)) * 100}%` });
      }
      return h("button", { type: "button", class: ["ef-tile", ctx.view.image && "img"], style, disabled: preview, onclick: ev => { ev.preventDefault(); ctx.send({ op: "move", i }); } }, ctx.view.image ? "" : String(t));
    }));
};

/* --------------------------- ordenar peças --------------------------- */
const arrange = (el, ctx) => {
  let session = ctx.session;
  let sel = null;
  const draw = () => {
    const tiles = session.state.tiles ?? [];
    el.replaceChildren(h("div", { class: "ef-arrange" },
      h("p", { class: "ef-muted" }, "Clique em duas peças para trocá-las de lugar."),
      h("div", { class: ["ef-arrange-row", ctx.view.split === "lines" && "column"] }, tiles.map((t, i) =>
        h("button", { type: "button", class: ["ef-piece", sel === i && "selected"], onclick: ev => {
          ev.preventDefault();
          if (sel === null) sel = i;
          else if (sel === i) sel = null;
          else { const a = sel; sel = null; ctx.send({ op: "swap", a, b: i }); }
          draw();
        } }, t)))));
  };
  draw();
  return { update(next) { session = next; sel = null; draw(); }, destroy() {} };
};

/* -------------------------- espelhos e lasers -------------------------- */
const lasers = simple((ctx, sess) => {
  const grid = parseLaserGrid(ctx.view.grid);
  const mirrors = sess.state.mirrors ?? grid.rotatable.map(m => m.start);
  const sim = simulateLasers(grid, mirrors);
  const C = 44, W = grid.cols * C, H = grid.rows * C;
  const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, class: "ef-lasers" });
  const rot = new Map(grid.rotatable.map((m, k) => [`${m.r},${m.c}`, k]));
  const hit = new Set(sim.hit);
  const mirrorLine = (x, y, ch, cls) => ch === "/"
    ? s("line", { x1: x + 8, y1: y + C - 8, x2: x + C - 8, y2: y + 8, class: cls })
    : s("line", { x1: x + 8, y1: y + 8, x2: x + C - 8, y2: y + C - 8, class: cls });
  for (let r = 0; r < grid.rows; r++) for (let c = 0; c < grid.cols; c++) {
    const x = c * C, y = r * C, ch = grid.cells[r][c];
    svg.append(s("rect", { x, y, width: C, height: C, class: "ef-cell" }));
    if (ch === "#") svg.append(s("rect", { x: x + 2, y: y + 2, width: C - 4, height: C - 4, class: "ef-wall" }));
    if ("^>v<".includes(ch)) {
      svg.append(s("circle", { cx: x + C / 2, cy: y + C / 2, r: C / 3, class: "ef-emitter" }));
      const rotDeg = { "^": 0, ">": 90, "v": 180, "<": 270 }[ch];
      svg.append(s("path", { d: `M ${x + C / 2} ${y + C / 2 - 9} l 6 10 h -12 z`, class: "ef-emitter-arrow", transform: `rotate(${rotDeg} ${x + C / 2} ${y + C / 2})` }));
    }
    if (ch === "T") svg.append(s("path", { d: `M ${x + C / 2} ${y + 6} L ${x + C - 8} ${y + C / 2} L ${x + C / 2} ${y + C - 6} L ${x + 8} ${y + C / 2} Z`, class: ["ef-target", hit.has(`${r},${c}`) && "lit"] }));
    if (ch === "/" || ch === "\\") svg.append(mirrorLine(x, y, ch, "ef-mirror fixed"));
    const k = rot.get(`${r},${c}`);
    if (k !== undefined) {
      const g = s("g", { class: "ef-mirror-btn", onclick: ev => { ev.preventDefault(); ctx.send({ op: "rotate", k }); } });
      g.append(s("circle", { cx: x + C / 2, cy: y + C / 2, r: C / 2 - 3, class: "ef-mirror-ring" }));
      g.append(mirrorLine(x, y, mirrors[k], "ef-mirror"));
      svg.append(g);
    }
  }
  const beam = s("g", { class: "ef-beam" });
  for (const [r0, c0, r1, c1] of sim.segments) {
    const clamp = (v, max) => Math.max(0, Math.min(max, v));
    beam.append(s("line", { x1: c0 * C + C / 2, y1: r0 * C + C / 2, x2: clamp(c1 * C + C / 2, W), y2: clamp(r1 * C + C / 2, H) }));
  }
  svg.insertBefore(beam, svg.querySelector(".ef-mirror-btn") ?? null);
  return h("div", { class: "ef-lasers-wrap" }, svg,
    h("p", { class: "ef-muted" }, `Cristais acesos: ${sim.hit.length} de ${grid.targets.length}. Clique num espelho com aro para girá-lo.`));
});

/* ------------------------------ balança ------------------------------ */
const scales = simple((ctx, sess) => {
  const { items, target, showTotal, unit } = ctx.view;
  const on = sess.state.on ?? [];
  const total = items.reduce((a, it, i) => a + (on[i] && typeof it.w === "number" ? it.w : 0), 0);
  let tilt = 0;
  if (showTotal && target !== null) tilt = total < target ? -8 : total > target ? 8 : 0;
  return h("div", { class: "ef-scales" },
    h("div", { class: "ef-scale-graphic" },
      h("div", { class: "ef-scale-beam", style: { transform: `rotate(${tilt}deg)` } }, h("span", { class: "ef-pan left" }), h("span", { class: "ef-pan right" })),
      h("div", { class: "ef-scale-post" })),
    h("div", { class: "ef-scale-info" },
      showTotal ? h("span", {}, t("Na balança: {0} {1}", { 0: total, 1: unit })) : null,
      target !== null ? h("span", {}, t("Alvo: {0} {1}", { 0: target, 1: unit })) : null),
    h("div", { class: "ef-weights" }, items.map((it, i) =>
      btn([it.label, it.w !== null ? h("small", {}, ` (${it.w} ${unit})`) : null], () => ctx.send({ op: "toggle", i }), { class: ["ef-weight", on[i] && "on"] }))));
});

/* ------------------------------ canos ------------------------------ */
const pipes = simple((ctx, sess) => {
  const { rows, cols } = ctx.view;
  const cells = sess.state.cells ?? [];
  const powered = new Set(pipesPowered(cells, rows, cols, sess.state.source));
  return h("div", { class: "ef-pipes", style: { gridTemplateColumns: `repeat(${cols}, 1fr)` } }, cells.map((m, i) => {
    const svg = s("svg", { viewBox: "0 0 48 48", class: ["ef-pipe", powered.has(i) && "powered"] });
    const seg = (x, y) => svg.append(s("line", { x1: 24, y1: 24, x2: x, y2: y }));
    if (m & 1) seg(24, 0);
    if (m & 2) seg(48, 24);
    if (m & 4) seg(24, 48);
    if (m & 8) seg(0, 24);
    const deg = [1, 2, 4, 8].filter(b => m & b).length;
    if (i === sess.state.source) svg.append(s("circle", { cx: 24, cy: 24, r: 10, class: "ef-pipe-source" }));
    else if (deg === 1) svg.append(s("circle", { cx: 24, cy: 24, r: 6, class: "ef-pipe-rune" }));
    else svg.append(s("circle", { cx: 24, cy: 24, r: 3.5, class: "ef-pipe-joint" }));
    return h("button", { type: "button", class: "ef-pipe-cell", onclick: ev => { ev.preventDefault(); ctx.send({ op: "rotate", i }); } }, svg);
  }));
});

/* --------------------------- quadrado latino --------------------------- */
const latin = simple((ctx, sess) => {
  const { size, symbols, givens } = ctx.view;
  const box = { 4: [2, 2], 6: [2, 3], 9: [3, 3] }[size];
  const cells = sess.state.cells ?? [];
  const show = v => (v === 0 ? "" : (symbols[v - 1] ?? String(v)));
  return h("div", { class: ["ef-latin", `size-${size}`], style: { gridTemplateColumns: `repeat(${size}, 1fr)` } }, cells.map((v, i) => {
    const r = Math.floor(i / size), c = i % size;
    const style = {
      borderTopWidth: r % box[0] === 0 ? "2px" : "1px",
      borderLeftWidth: c % box[1] === 0 ? "2px" : "1px",
      borderBottomWidth: r === size - 1 ? "2px" : "1px",
      borderRightWidth: c === size - 1 ? "2px" : "1px"
    };
    if (givens[i] !== 0) return h("div", { class: "ef-latin-cell given", style }, show(v));
    return h("button", {
      type: "button", class: "ef-latin-cell", style, title: "Clique: próximo símbolo. Botão direito: anterior.",
      onclick: ev => { ev.preventDefault(); ctx.send({ op: "set", i, v: (v + 1) % (size + 1) }); },
      oncontextmenu: ev => { ev.preventDefault(); ctx.send({ op: "set", i, v: (v + size) % (size + 1) }); }
    }, show(v));
  }));
});

/* ------------------------------- selo ------------------------------- */
function crackPath(k, cx, cy, r) {
  // pseudoaleatório determinístico por índice, para todos verem as mesmas rachaduras
  let x = Math.sin(k * 12.9898) * 43758.5453;
  const rnd = () => { x = Math.sin(x) * 10000; return x - Math.floor(x); };
  const a0 = rnd() * Math.PI * 2;
  let px = cx + Math.cos(a0) * r * 0.15, py = cy + Math.sin(a0) * r * 0.15;
  let d = `M ${px.toFixed(1)} ${py.toFixed(1)}`;
  for (let i = 1; i <= 4; i++) {
    const a = a0 + (rnd() - 0.5) * 0.9;
    const rr = r * (0.15 + i * 0.2);
    px = cx + Math.cos(a) * rr; py = cy + Math.sin(a) * rr;
    d += ` L ${px.toFixed(1)} ${py.toFixed(1)}`;
  }
  return d;
}

const seal = (el, ctx) => {
  let session = ctx.session;
  const draw = () => {
    const { hits, sealLabel, color } = ctx.view;
    const cracks = session.state.cracks ?? 0;
    const svg = s("svg", { viewBox: "0 0 200 200", class: ["ef-seal", cracks >= hits && "broken"] });
    svg.append(s("circle", { cx: 100, cy: 100, r: 78, fill: color, class: "ef-seal-wax" }));
    svg.append(s("circle", { cx: 100, cy: 100, r: 58, class: "ef-seal-ring" }));
    svg.append(s("text", { x: 100, y: 104, class: "ef-seal-label", "text-anchor": "middle", "dominant-baseline": "middle" }, sealLabel || "✠"));
    for (let k = 0; k < cracks; k++) svg.append(s("path", { d: crackPath(k + 1, 100, 100, 80), class: "ef-seal-crack" }));
    const wrap = h("button", { type: "button", class: "ef-seal-btn", title: "Golpear o selo", onclick: ev => { ev.preventDefault(); ctx.send({ op: "hit" }); } }, svg);
    el.replaceChildren(h("div", { class: "ef-seal-wrap" }, wrap,
      h("div", { class: "ef-progress" }, h("span", { style: { width: `${Math.round(cracks / hits * 100)}%` } })),
      h("p", { class: "ef-muted" }, "Clique no lacre para golpeá-lo.")));
  };
  draw();
  return {
    update(next) {
      const before = session.state.cracks;
      session = next;
      draw();
      if ((next.state.cracks ?? 0) > (before ?? 0)) {
        const b = el.querySelector(".ef-seal-btn");
        b?.classList.add("shake");
        setTimeout(() => b?.classList.remove("shake"), 250);
      }
    },
    destroy() {}
  };
};

/* ------------------------------ poeira ------------------------------ */
const dust = (el, ctx) => {
  const { image, cols, rows, threshold } = ctx.view;
  const CELL = 16;
  let cleared = (ctx.session.state.cleared ?? "").split("");
  const queue = new Set();
  const img = h("img", { src: image, class: "ef-dust-img", alt: "", draggable: "false" });
  const canvas = h("canvas", { width: cols * CELL, height: rows * CELL, class: "ef-dust-canvas" });
  const pct = h("span", {});
  const g = canvas.getContext("2d");
  // textura de poeira fixa por casa
  const noise = Array.from({ length: cols * rows }, (_, i) => {
    let x = Math.sin((i + 1) * 78.233) * 43758.5453; x -= Math.floor(x); return x;
  });
  const drawCell = i => {
    const x = (i % cols) * CELL, y = Math.floor(i / cols) * CELL;
    g.clearRect(x, y, CELL, CELL);
    if (cleared[i] === "1") return;
    const shade = 120 + Math.floor(noise[i] * 40);
    g.fillStyle = `rgb(${shade}, ${shade - 12}, ${shade - 30})`;
    g.fillRect(x, y, CELL, CELL);
    g.fillStyle = "rgba(255,255,255,0.08)";
    g.fillRect(x + (noise[i] * 10) | 0, y + ((1 - noise[i]) * 10) | 0, 3, 3);
  };
  const drawAll = () => {
    for (let i = 0; i < cols * rows; i++) drawCell(i);
    const done = cleared.filter(b => b === "1").length / (cols * rows) * 100;
    pct.textContent = t("{0}% limpo (precisa de {1}%)", { 0: Math.floor(done), 1: threshold });
  };
  const wipeAt = ev => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const cx = Math.floor((ev.clientX - rect.left) / rect.width * cols);
    const cy = Math.floor((ev.clientY - rect.top) / rect.height * rows);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > 1) continue;
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
      const i = y * cols + x;
      if (cleared[i] !== "1") { cleared[i] = "1"; queue.add(i); drawCell(i); }
    }
  };
  let down = false;
  canvas.addEventListener("pointerdown", ev => { down = true; canvas.setPointerCapture?.(ev.pointerId); wipeAt(ev); });
  canvas.addEventListener("pointermove", ev => { if (down) wipeAt(ev); });
  const stop = () => { down = false; };
  canvas.addEventListener("pointerup", stop);
  canvas.addEventListener("pointercancel", stop);
  const flush = setInterval(() => {
    if (!queue.size) return;
    const cells = [...queue].slice(0, 200);
    for (const c of cells) queue.delete(c);
    ctx.send({ op: "wipe", cells }, { quiet: true });
  }, 160);
  el.replaceChildren(h("div", { class: "ef-dust" }, h("div", { class: "ef-dust-stage", style: { aspectRatio: `${cols} / ${rows}` } }, img, canvas), h("p", { class: "ef-muted" }, pct)));
  drawAll();
  return {
    update(next) {
      const incoming = (next.state.cleared ?? "").split("");
      cleared = incoming.map((b, i) => (b === "1" || queue.has(i) ? "1" : "0"));
      drawAll();
    },
    destroy() { clearInterval(flush); }
  };
};

/* ------------------------------ traçado ------------------------------ */
const trace = simple((ctx, sess) => {
  const { points, guide, total } = ctx.view;
  const size = 300, c = size / 2, R = 120;
  const pt = k => { const a = (k * 360 / points - 90) * Math.PI / 180; return [c + R * Math.cos(a), c + R * Math.sin(a)]; };
  const svg = s("svg", { viewBox: `0 0 ${size} ${size}`, class: "ef-trace" });
  svg.append(s("circle", { cx: c, cy: c, r: R + 14, class: "ef-trace-circle" }));
  svg.append(s("circle", { cx: c, cy: c, r: R + 6, class: "ef-trace-circle inner" }));
  const line = (key, cls) => {
    const [a, b] = key.split("-").map(Number);
    const [x1, y1] = pt(a), [x2, y2] = pt(b);
    svg.append(s("line", { x1, y1, x2, y2, class: cls }));
  };
  for (const k of guide ?? []) line(k, "ef-trace-guide");
  for (const k of sess.state.edges ?? []) line(k, "ef-trace-drawn");
  for (let k = 0; k < points; k++) {
    const [x, y] = pt(k);
    svg.append(s("circle", { cx: x, cy: y, r: 13, class: ["ef-trace-point", sess.state.last === k && "active"], onclick: ev => { ev.preventDefault(); ctx.send({ op: "touch", p: k }); } }));
    svg.append(s("text", { x, y, class: "ef-trace-num", "text-anchor": "middle", "dominant-baseline": "central" }, String(k + 1)));
  }
  return h("div", { class: "ef-trace-wrap" }, svg,
    h("p", { class: "ef-muted" }, `Traços: ${(sess.state.edges ?? []).length} de ${total}. Clique num ponto e depois no próximo para traçar.`),
    h("div", { class: "ef-row" },
      btn([icon("fa-solid fa-pen-nib"), " Levantar a pena"], () => ctx.send({ op: "lift" })),
      btn([icon("fa-solid fa-eraser"), " Apagar tudo"], () => ctx.send({ op: "reset" }))));
});

/* --------------------------- pares de runas --------------------------- */
const runematch = simple((ctx, sess) => {
  const { cards } = ctx.view;
  const faces = sess.state.faces ?? {};
  const matched = sess.state.matched ?? [];
  const cols = cards <= 8 ? 4 : cards <= 12 ? 4 : 6;
  const grid = h("div", { class: ["ef-memory", sess.state.peeking && "peeking"], style: { gridTemplateColumns: `repeat(${cols}, 1fr)` } }, Array.from({ length: cards }, (_, i) => {
    const face = faces[i];
    return h("button", { type: "button", class: ["ef-card", face !== undefined && "up", matched[i] && "matched"], disabled: !!matched[i] || sess.state.peeking, onclick: ev => { ev.preventDefault(); ctx.send({ op: "flip", i }); } },
      h("span", { notr: true }, face !== undefined ? face : "✦"));
  }));
  if (!ctx.view.peeks) return grid;
  return h("div", { class: "ef-memory-wrap" }, grid,
    h("div", { class: "ef-row" }, btn([icon("fa-solid fa-eye"), " ", t("Espiar todas ({0})", { 0: sess.state.peeksLeft ?? 0 })], () => ctx.send({ op: "peek" }), { disabled: !(sess.state.peeksLeft > 0) || sess.state.peeking || (sess.state.up ?? []).length > 0 })));
});

/* ------------------------- gazua giratória (v1.4) ------------------------- */
const BONUS_LABEL = { dex: "Destreza", thief: "Ferramentas de Ladrão", slt: "Prestidigitação", drunk: "Embriaguez" };
const lockRotate = (el, ctx) => {
  const { stages } = ctx.view;
  let session = ctx.session;
  let angle = 90;           // 0 = esquerda, 180 = direita
  let busy = false;
  let lastSeen = session.state.last?.n ?? 0;
  const size = 260, c = size / 2, R = 104;
  const rad = a => Math.PI - (a * Math.PI / 180); // 0° → esquerda, 180° → direita (semicírculo de cima)
  const cyl = s("g", { class: "ef-rot-cyl" },
    s("circle", { cx: c, cy: c, r: 70, class: "ef-rot-cyl-face" }),
    s("rect", { x: c - 6, y: c - 30, width: 12, height: 44, rx: 6, class: "ef-rot-keyhole" }),
    s("circle", { cx: c, cy: c - 30, r: 12, class: "ef-rot-keyhole" }));
  const pickLine = s("line", { x1: c, y1: c, x2: c, y2: c - R, class: "ef-rot-pick" });
  const pickTip = s("circle", { cx: c, cy: c - R, r: 5, class: "ef-rot-pick-tip" });
  const pickG = s("g", { class: "ef-rot-pick-g" }, pickLine, pickTip);
  const arcs = [];
  for (let a = 0; a <= 180; a += 15) {
    const x1 = c + Math.cos(rad(a)) * (R + 8), y1 = c - Math.sin(rad(a)) * (R + 8);
    const x2 = c + Math.cos(rad(a)) * (R + 16), y2 = c - Math.sin(rad(a)) * (R + 16);
    arcs.push(s("line", { x1, y1, x2, y2, class: "ef-rot-tick" }));
  }
  const svg = s("svg", { viewBox: `0 0 ${size} ${size * 0.78}`, class: "ef-rot-svg", tabindex: "0" },
    s("circle", { cx: c, cy: c, r: R + 20, class: "ef-rot-plate" }), ...arcs, cyl, pickG);
  const stagesEl = h("div", { class: "ef-rot-stages" });
  const healthBar = h("div", { class: "ef-rot-health-fill" });
  const health = h("div", { class: "ef-rot-health", title: "Resistência da gazua" }, healthBar);
  const info = h("p", { class: "ef-muted ef-rot-info" });
  const feedback = h("p", { class: "ef-rot-feedback" });
  const bonus = (ctx.perUser?.bonus ?? []).map(b => h("span", { class: ["ef-badge", b.key === "drunk" ? "bad" : "ok"] }, BONUS_LABEL[b.key] ?? b.key, ` ${b.key === "drunk" ? "−" : "+"}${Math.abs(b.value)}`));

  const placePick = () => {
    const x = c + Math.cos(rad(angle)) * R, y = c - Math.sin(rad(angle)) * R;
    pickLine.setAttribute("x2", x); pickLine.setAttribute("y2", y);
    pickTip.setAttribute("cx", x); pickTip.setAttribute("cy", y);
  };
  const setAngleFromEvent = ev => {
    const box = svg.getBoundingClientRect();
    if (!box.width) return;
    const x = (ev.clientX - box.left) / box.width * size - c;
    const y = c - (ev.clientY - box.top) / box.width * size;
    let a = Math.atan2(Math.max(0, y), x) * 180 / Math.PI; // 0..180, 0 = direita
    angle = Math.max(0, Math.min(180, 180 - a));
    placePick();
  };
  const rotateCyl = (deg, ms = 350) => { cyl.style.transition = `transform ${ms}ms ease-out`; cyl.style.transform = `rotate(${deg}deg)`; };
  const tryTurn = async () => {
    if (busy || session.solved || session.lockedOut) return;
    busy = true;
    svg.classList.add("tension");
    const res = await ctx.send({ op: "turn", angle: Math.round(angle) });
    if (!res) { busy = false; svg.classList.remove("tension"); }
  };
  const animateResult = last => {
    const turn = Number(last.turn) || 0;
    rotateCyl(turn * 90, 380);
    if (turn >= 1) {
      feedback.textContent = t(session.solved ? "A fechadura abriu!" : "Um cilindro girou. Há outro por trás.");
      feedback.className = "ef-rot-feedback ok";
      setTimeout(() => { if (!session.solved) rotateCyl(0, 250); busy = false; svg.classList.remove("tension"); }, 700);
      return;
    }
    svg.classList.add("strain");
    feedback.textContent = last.broke ? t("A gazua quebrou!") : t("O cilindro girou {0}% e travou. A gazua perdeu {1} de resistência.", { 0: Math.round(turn * 100), 1: last.damage ?? 0 });
    feedback.className = `ef-rot-feedback ${last.broke ? "bad" : "warn"}`;
    if (last.broke) ctx.sfx?.("crack");
    setTimeout(() => { svg.classList.remove("strain", "tension"); rotateCyl(0, 300); busy = false; }, 650);
  };
  const layout = () => {
    const st = session.state;
    stagesEl.replaceChildren(...Array.from({ length: stages }, (_, i) => h("span", { class: ["ef-pin", i < (st.stage ?? 0) && "set"] })));
    healthBar.style.width = `${Math.max(0, Math.min(100, st.health ?? 100))}%`;
    healthBar.classList.toggle("low", (st.health ?? 100) <= 35);
    info.textContent = t("Gazuas quebradas: {0}. Mova o mouse sobre a fechadura para posicionar a gazua; clique (ou Espaço) para girar. Setas ajustam com precisão.", { 0: st.broken ?? 0 });
  };
  svg.addEventListener("pointermove", ev => { if (!busy) setAngleFromEvent(ev); });
  svg.addEventListener("pointerdown", ev => { ev.preventDefault(); svg.focus(); setAngleFromEvent(ev); tryTurn(); });
  svg.addEventListener("keydown", ev => {
    if (["ArrowLeft", "a", "A"].includes(ev.key)) { angle = Math.max(0, angle - (ev.shiftKey ? 5 : 1)); placePick(); ev.preventDefault(); }
    else if (["ArrowRight", "d", "D"].includes(ev.key)) { angle = Math.min(180, angle + (ev.shiftKey ? 5 : 1)); placePick(); ev.preventDefault(); }
    else if (ev.key === " " || ev.key === "Enter") { ev.preventDefault(); tryTurn(); }
  });
  const button = btn([icon("fa-solid fa-rotate-right"), " Girar o cilindro"], () => tryTurn(), { class: "ef-btn-primary" });
  el.replaceChildren(h("div", { class: "ef-lockrotate" },
    h("div", { class: "ef-row ef-row-between" }, h("span", { class: "ef-muted" }, "Cilindros"), stagesEl),
    svg,
    h("div", { class: "ef-row ef-row-between" }, h("span", { class: "ef-muted" }, "Resistência da gazua"), health),
    bonus.length ? h("div", { class: "ef-row ef-rot-bonus" }, bonus) : null,
    h("div", { class: "ef-row" }, button), feedback, info));
  placePick(); layout();
  return {
    update(next) {
      session = next;
      layout();
      const last = next.state.last;
      if (last && last.n !== lastSeen) { lastSeen = last.n; animateResult(last); }
      else if (!last) { busy = false; svg.classList.remove("tension"); }
    },
    destroy() {}
  };
};

/* ------------------------------- gazuas ------------------------------- */
const lockpick = (el, ctx) => {
  if (ctx.view.mode === "rotate") return lockRotate(el, ctx);
  const { pins, speed } = ctx.view;
  const windowPct = Math.max(4, Math.min(60, Number(ctx.perUser?.window) || 14));
  let session = ctx.session;
  let pos = 0, dir = 1, zone = 0, raf = null, last = performance.now(), cooldown = false;
  const newZone = () => { zone = 5 + Math.random() * (90 - windowPct); };
  newZone();
  const needle = h("div", { class: "ef-pick-needle" });
  const zoneEl = h("div", { class: "ef-pick-zone" });
  const track = h("div", { class: "ef-pick-track" }, zoneEl, needle);
  const pinsEl = h("div", { class: "ef-pins" });
  const info = h("p", { class: "ef-muted" });
  const tryPin = () => {
    if (cooldown) return;
    cooldown = true;
    const ok = pos >= zone && pos <= zone + windowPct;
    track.classList.add(ok ? "hit" : "miss");
    ctx.send({ op: "pin", ok }).finally(() => {
      setTimeout(() => { track.classList.remove("hit", "miss"); cooldown = false; newZone(); layout(); }, 450);
    });
  };
  const button = btn([icon("fa-solid fa-hand-pointer"), " Prender pino"], tryPin, { class: "ef-btn-primary" });
  const layout = () => {
    zoneEl.style.left = `${zone}%`;
    zoneEl.style.width = `${windowPct}%`;
    const set = session.state.set ?? 0;
    pinsEl.replaceChildren(...Array.from({ length: pins }, (_, i) => h("span", { class: ["ef-pin", i < set && "set"] })));
    info.textContent = t("Janela de acerto: {0}%. Gazuas quebradas: {1}.", { 0: Math.round(windowPct), 1: session.state.broken ?? 0 });
  };
  const frame = now => {
    const dt = Math.min(64, now - last); last = now;
    pos += dir * dt * (0.04 + speed * 0.025);
    if (pos >= 100) { pos = 100; dir = -1; }
    if (pos <= 0) { pos = 0; dir = 1; }
    needle.style.left = `${pos}%`;
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  el.replaceChildren(h("div", { class: "ef-lockpick" }, pinsEl, track, h("div", { class: "ef-row" }, button), info));
  layout();
  return {
    update(next) { session = next; layout(); },
    destroy() { cancelAnimationFrame(raf); }
  };
};

export const RENDERERS = { keypad, password, choice, cipher, dials, switches, sequence, sliding, arrange, lasers, scales, pipes, latin, seal, dust, trace, runematch, lockpick, ...TECH_RENDERERS, ...EXTRA_RENDERERS };
