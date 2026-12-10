/**
 * Desenho dos tipos futuristas. Mesmo contrato de renderers.js:
 * mount(el, ctx) → { update(session), destroy() }
 */
import { h, s, icon } from "./dom.js";
import { t } from "../i18n.js";

const btn = (label, onClick, extra = {}) => h("button", { type: "button", class: ["ef-btn", extra.class], title: extra.title, disabled: extra.disabled, dataset: extra.dataset, onclick: ev => { ev.preventDefault(); onClick(ev); } }, label);

/** Gerador simples e estável (para o "lixo" visual do terminal não mudar a cada redesenho). */
function seeded(seed) {
  let a = seed >>> 0 || 1;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function hashStr(str) { let x = 2166136261; for (const ch of str) { x ^= ch.charCodeAt(0); x = Math.imul(x, 16777619); } return x >>> 0; }

/* ------------------------- invasão de terminal ------------------------- */
const terminal = (el, ctx) => {
  const { words, tries, scrubs, header } = ctx.view;
  const mode = ctx.view.inputMode ?? "click";
  let session = ctx.session;
  const JUNK = "!@#$%^&*()[]{}<>?/\\|;:'\",.=+-_~";
  const rng = seeded(hashStr(words.join("")));
  // Cada palavra vira uma linha de "memória" com lixo em volta (fixo para este terminal).
  const lines = words.map((w, i) => {
    const pre = Array.from({ length: 2 + Math.floor(rng() * 6) }, () => JUNK[Math.floor(rng() * JUNK.length)]).join("");
    const post = Array.from({ length: 2 + Math.floor(rng() * 6) }, () => JUNK[Math.floor(rng() * JUNK.length)]).join("");
    const addr = `0x${(0xF4A0 + i * 12 + Math.floor(rng() * 8)).toString(16).toUpperCase()}`;
    return { i, w, pre, post, addr };
  });
  const local = []; // linhas só deste cliente (ajuda, erros de digitação)
  const history = [];
  let histPos = -1;
  let busy = false;

  const dumpEl = h("div", { class: "ef-term-dump" });
  const logEl = h("div", { class: "ef-term-log" });
  const triesEl = h("div", { class: "ef-term-tries" });
  const toolsEl = h("div", { class: "ef-term-tools" });
  const input = h("input", {
    type: "text", class: "ef-term-input", maxlength: 32, autocomplete: "off", spellcheck: "false",
    placeholder: mode === "click" ? "" : "digite a senha ou “ajuda”", "aria-label": "Linha de comando"
  });
  const cmdLine = mode === "click" ? null : h("form", { class: "ef-term-cmd", onsubmit: ev => { ev.preventDefault(); run(input.value); } },
    h("span", { class: "ef-term-prompt" }, ">"), input,
    h("button", { type: "submit", class: "ef-btn ef-btn-small" }, icon("fa-solid fa-turn-down"), " Enter"));

  const say = (text, cls = "") => { local.push({ text, cls, at: (session.state.guesses ?? []).length, round: session.state.rounds ?? 0 }); if (local.length > 40) local.shift(); drawLog(); };

  const HELP = ["Comandos:", "  <palavra>  testa a senha", "  isca       remove uma palavra errada da memória", "  limpar     limpa esta tela", "  ajuda      mostra esta lista"];
  async function run(raw) {
    const text = String(raw ?? "").trim();
    if (!text || busy) return;
    history.unshift(text); if (history.length > 20) history.pop();
    histPos = -1;
    input.value = "";
    const cmd = text.toLowerCase();
    say(`> ${text.toUpperCase()}`, "ef-term-echo");
    if (["ajuda", "help", "?"].includes(cmd)) { for (const l of HELP) say(l, "ef-muted"); return; }
    if (["limpar", "clear", "cls"].includes(cmd)) { local.length = 0; cleared = (session.state.guesses ?? []).length; drawLog(); return; }
    if (["isca", "scrub", "remover"].includes(cmd)) {
      busy = true;
      try { await ctx.send({ op: "scrub" }, { quiet: true, rethrow: true }); }
      catch (err) { say(`> ${err.message}`, "ef-term-bad"); }
      finally { busy = false; }
      return;
    }
    busy = true;
    try { await ctx.send({ op: "type", text }, { quiet: true, rethrow: true }); }
    catch (err) { say(err.message.startsWith(">") ? err.message : `> ${err.message}`, "ef-term-bad"); }
    finally { busy = false; input.focus(); }
  }
  let cleared = 0;
  input.addEventListener("keydown", ev => {
    if (ev.key === "ArrowUp" && history.length) { histPos = Math.min(history.length - 1, histPos + 1); input.value = history[histPos]; ev.preventDefault(); }
    else if (ev.key === "ArrowDown") { histPos = Math.max(-1, histPos - 1); input.value = histPos >= 0 ? history[histPos] : ""; ev.preventDefault(); }
    else if (ev.key === "Tab") {
      // Completa com a palavra da memória que começa igual.
      const v = input.value.trim().toUpperCase();
      const removed = new Set(session.state.removed ?? []);
      const hit = v && words.find((w, i) => w.startsWith(v) && !removed.has(i));
      if (hit) { input.value = hit; ev.preventDefault(); }
    }
  });

  const pick = l => {
    if (mode === "click") return ctx.send({ op: "guess", i: l.i });
    input.value = l.w;
    input.focus();
    input.setSelectionRange?.(l.w.length, l.w.length);
    ctx.sfx?.("type");
  };

  const drawDump = () => {
    const st = session.state;
    const guessed = new Map((st.guesses ?? []).filter(g => g.i >= 0).map(g => [g.i, g]));
    const removed = new Set(st.removed ?? []);
    dumpEl.replaceChildren(...lines.map(l => {
      const g = guessed.get(l.i);
      const gone = removed.has(l.i);
      let word;
      if (gone) word = h("span", { class: "ef-term-gone" }, ".".repeat(l.w.length));
      else if (mode === "type") word = h("span", { class: ["ef-term-word", "ef-term-static", g && "tried", g?.ok && "ok"], notr: true }, l.w);
      else word = h("button", { type: "button", class: ["ef-btn", "ef-term-word", g && "tried", g?.ok && "ok"], disabled: !!g, notr: true, onclick: ev => { ev.preventDefault(); pick(l); } }, l.w);
      return h("div", { class: "ef-term-line" }, h("span", { class: "ef-term-addr", notr: true }, l.addr), " ", h("span", { class: "ef-term-junk", notr: true }, l.pre), word, h("span", { class: "ef-term-junk", notr: true }, l.post));
    }));
    const left = st.left ?? tries;
    triesEl.replaceChildren(t("TENTATIVAS: "), ...Array.from({ length: tries }, (_, i) => h("span", { class: ["ef-term-block", i < left && "on"] })));
    toolsEl.replaceChildren(scrubs > 0 ? h("button", { type: "button", class: "ef-btn ef-btn-small", disabled: !(st.scrubsLeft > 0), onclick: ev => { ev.preventDefault(); ctx.send({ op: "scrub" }); } }, icon("fa-solid fa-broom"), ` ${t("Remover isca ({0})", { 0: st.scrubsLeft ?? 0 })}`) : "");
  };

  const drawLog = () => {
    const st = session.state;
    const out = [];
    if (st.lastLock && !(st.guesses ?? []).length) out.push(h("div", { class: "ef-term-bad" }, "> TERMINAL TRAVADO. REINICIANDO…"));
    const guesses = st.guesses ?? [];
    const round = st.rounds ?? 0;
    const mine = local.filter(x => x.round === round);
    for (let k = 0; k <= guesses.length; k++) {
      if (k >= cleared) {
        for (const x of mine.filter(m => m.at === k)) out.push(h("div", { class: x.cls, notr: x.cls === "ef-term-echo" }, x.text));
      }
      const g = guesses[k];
      if (!g || k < cleared) continue;
      const word = g.i >= 0 ? words[g.i] : g.text;
      if (!mine.some(m => m.at === k && m.text === `> ${word}`)) out.push(h("div", { notr: true }, `> ${word}`));
      out.push(h("div", { class: g.ok ? "ef-term-ok" : "ef-term-bad" }, g.ok ? "> ACESSO LIBERADO" : t("> Acesso negado · semelhança {0}/{1}", { 0: g.like, 1: word.length })));
    }
    if (!out.length) out.push(h("div", { class: "ef-muted" }, mode === "click" ? "> aguardando entrada_" : "> digite “ajuda” para ver os comandos_"));
    logEl.replaceChildren(...out);
    logEl.scrollTop = logEl.scrollHeight;
  };

  el.replaceChildren(h("div", { class: ["ef-terminal", `ef-term-mode-${mode}`] },
    h("div", { class: "ef-term-header", notr: true }, header),
    h("div", { class: "ef-row ef-row-between" }, triesEl, toolsEl),
    h("div", { class: "ef-term-body" }, dumpEl, h("div", { class: "ef-term-right" }, logEl, cmdLine))));
  drawDump(); drawLog();
  if (cmdLine) setTimeout(() => input.focus(), 50);
  return {
    update(next) {
      const prevRound = session.state.rounds ?? 0;
      session = next;
      if ((next.state.rounds ?? 0) !== prevRound) cleared = 0;
      drawDump(); drawLog();
    },
    destroy() {}
  };
};

/* --------------------------- matriz de códigos --------------------------- */
const codematrix = (el, ctx) => {
  const { size, bufferSize, requireAll } = ctx.view;
  let session = ctx.session;
  const draw = () => {
    const st = session.state;
    const used = new Set(st.used ?? []);
    const grid = h("div", { class: "ef-matrix", style: { gridTemplateColumns: `repeat(${size}, 1fr)` } }, st.grid.map((code, i) => {
      const r = Math.floor(i / size), c = i % size;
      const active = st.axis === "row" ? r === st.line : c === st.line;
      return btn(used.has(i) ? "[ ]" : code, () => ctx.send({ op: "set", i }), { class: ["ef-matrix-cell", active && "active", used.has(i) && "used"], disabled: !active || used.has(i) });
    }));
    const buffer = h("div", { class: "ef-matrix-buffer" }, Array.from({ length: bufferSize }, (_, i) => h("span", { class: ["ef-matrix-slot", st.buffer[i] && "filled"] }, st.buffer[i] ?? "")));
    const seqs = h("div", { class: "ef-matrix-seqs" }, st.seqs.map((sq, k) => h("div", { class: ["ef-matrix-seq", st.done?.[k] && "done"] },
      h("span", { class: "ef-matrix-seq-codes" }, sq.map(c => h("span", {}, c))),
      h("span", { class: "ef-muted" }, st.done?.[k] ? "INSTALADA" : `sequência ${k + 1}`))));
    el.replaceChildren(h("div", { class: "ef-codematrix" },
      h("div", { class: "ef-row ef-row-between" }, h("span", { class: "ef-muted" }, `BUFFER (${st.buffer.length}/${bufferSize})`), btn([icon("fa-solid fa-rotate-left"), " Limpar"], () => ctx.send({ op: "clear" }), { class: "ef-btn-small", disabled: !st.buffer.length })),
      buffer,
      h("div", { class: "ef-matrix-wrap" }, grid,
        h("div", { class: "ef-matrix-side" }, h("h4", {}, requireAll ? "Instale todas" : "Instale uma"), seqs,
          h("p", { class: "ef-hint-text" }, st.axis === "row" ? "Escolha um código da LINHA destacada." : "Escolha um código da COLUNA destacada.")))));
  };
  draw();
  return { update(next) { session = next; draw(); }, destroy() {} };
};

/* ---------------------------- sintonizar sinal ---------------------------- */
const PARAM_LABEL = ["Frequência", "Amplitude", "Fase"];
function wavePath(values, steps, w, hgt, jitter = 0, rng = null) {
  const [f, a, p = 1] = values;
  const freq = 0.5 + (f - 1) * (3.5 / Math.max(1, steps - 1));
  const amp = (0.15 + (a - 1) * (0.8 / Math.max(1, steps - 1))) * (hgt / 2 - 4);
  const phase = ((p - 1) / steps) * Math.PI * 2;
  let d = "";
  for (let x = 0; x <= w; x += 3) {
    const y = hgt / 2 - amp * Math.sin((x / w) * Math.PI * 2 * freq + phase) + (jitter ? (rng() - 0.5) * jitter : 0);
    d += `${x === 0 ? "M" : "L"}${x} ${y.toFixed(1)} `;
  }
  return d;
}
const signal = (el, ctx) => {
  const { count, steps, noise } = ctx.view;
  let session = ctx.session;
  const W = 400, H = 140;
  const draw = () => {
    const st = session.state;
    const rng = seeded(7);
    const match = st.values.reduce((acc, v, i) => acc + (1 - Math.abs(v - st.target[i]) / Math.max(1, steps - 1)), 0) / count;
    const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, class: "ef-signal-svg" },
      s("line", { x1: 0, y1: H / 2, x2: W, y2: H / 2, class: "ef-signal-axis" }),
      s("path", { d: wavePath(st.target, steps, W, H, noise ? 14 : 0, rng), class: "ef-signal-target" }),
      s("path", { d: wavePath(st.values, steps, W, H), class: "ef-signal-mine" }));
    const knobs = h("div", { class: "ef-signal-knobs" }, st.values.map((v, i) => h("div", { class: "ef-signal-knob" },
      h("span", { class: "ef-muted" }, PARAM_LABEL[i]),
      h("div", { class: "ef-row tight" },
        btn(icon("fa-solid fa-minus"), () => ctx.send({ op: "tune", i, dir: -1 }), { class: "ef-btn-small", disabled: v <= 1 }),
        h("span", { class: "ef-signal-value" }, String(v)),
        btn(icon("fa-solid fa-plus"), () => ctx.send({ op: "tune", i, dir: 1 }), { class: "ef-btn-small", disabled: v >= steps })),
      h("div", { class: "ef-signal-bar" }, h("span", { style: { width: `${((v - 1) / Math.max(1, steps - 1)) * 100}%` } })))));
    el.replaceChildren(h("div", { class: "ef-signal" },
      svg,
      h("div", { class: "ef-row ef-row-between" }, h("span", { class: "ef-muted" }, "— alvo   — seu sinal"), h("span", { class: "ef-signal-match" }, `Sincronia: ${Math.round(match * 100)}%`)),
      knobs));
  };
  draw();
  return { update(next) { session = next; draw(); }, destroy() {} };
};

/* --------------------------- núcleos de energia --------------------------- */
const nodes = (el, ctx) => {
  const { size } = ctx.view;
  let session = ctx.session;
  const draw = () => {
    const on = session.state.on;
    const lit = on.filter(Boolean).length;
    el.replaceChildren(h("div", { class: "ef-nodes" },
      h("div", { class: "ef-nodes-grid", style: { gridTemplateColumns: `repeat(${size}, 1fr)` } }, on.map((v, i) =>
        btn(h("span", { class: "ef-node-core" }), () => ctx.send({ op: "press", i }), { class: ["ef-node", v && "on"], title: v ? "Ligado" : "Desligado" }))),
      h("p", { class: "ef-muted" }, `Núcleos ligados: ${lit} de ${on.length}. Reiniciar um núcleo inverte ele e os vizinhos.`)));
  };
  draw();
  return { update(next) { session = next; draw(); }, destroy() {} };
};

/* ------------------------- interceptar pacotes ------------------------- */
const GLYPHS = ["◆", "▲", "●", "■", "✚", "⬢", "✦", "⬣"];
const packets = (el, ctx) => {
  const { captures, speed } = ctx.view;
  const windowPct = Math.max(4, Math.min(60, Number(ctx.perUser?.window) || 16));
  let session = ctx.session;
  let raf = null, last = performance.now(), cooldown = false, spawnIn = 0;
  let target = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
  const zoneLeft = 50 - windowPct / 2;
  const lane = h("div", { class: "ef-pk-lane" });
  const zone = h("div", { class: "ef-pk-zone", style: { left: `${zoneLeft}%`, width: `${windowPct}%` } });
  lane.append(zone);
  const targetEl = h("span", { class: "ef-pk-target" }, target);
  const bar = h("div", { class: "ef-pk-progress" });
  const info = h("p", { class: "ef-muted" });
  let items = [];
  const spawn = () => {
    const isTarget = Math.random() < 0.38;
    const g = isTarget ? target : GLYPHS.filter(x => x !== target)[Math.floor(Math.random() * (GLYPHS.length - 1))];
    const node = h("span", { class: ["ef-pk", isTarget && "hot"] }, g);
    lane.append(node);
    items.push({ x: -6, g, node });
  };
  const capture = () => {
    if (cooldown) return;
    cooldown = true;
    const hit = items.find(it => it.g === target && it.x >= zoneLeft && it.x <= zoneLeft + windowPct);
    lane.classList.add(hit ? "hit" : "miss");
    if (hit) { hit.node.classList.add("caught"); hit.g = null; }
    ctx.send({ op: "capture", ok: !!hit }).finally(() => {
      setTimeout(() => {
        lane.classList.remove("hit", "miss");
        cooldown = false;
        target = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        targetEl.textContent = target;
      }, 420);
    });
  };
  const layout = () => {
    const got = session.state.got ?? 0;
    bar.replaceChildren(...Array.from({ length: captures }, (_, i) => h("span", { class: ["ef-pk-cell", i < got && "on"] })));
    info.textContent = t("Scanner: {0}%. Erros: {1}. Dica: depois do primeiro clique, a barra de espaço também captura.", { 0: Math.round(windowPct), 1: session.state.misses ?? 0 });
  };
  const frame = now => {
    const dt = Math.min(64, now - last); last = now;
    spawnIn -= dt;
    if (spawnIn <= 0) { spawn(); spawnIn = 900 - speed * 120 + Math.random() * 500; }
    const v = dt * (0.012 + speed * 0.008);
    for (const it of items) { it.x += v; it.node.style.left = `${it.x}%`; }
    items = items.filter(it => { if (it.x > 104) { it.node.remove(); return false; } return true; });
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  const button = h("button", { type: "button", class: "ef-btn ef-btn-primary", onclick: ev => { ev.preventDefault(); capture(); } }, icon("fa-solid fa-crosshairs"), " Capturar");
  el.replaceChildren(h("div", { class: "ef-packets" },
    h("div", { class: "ef-row" }, h("span", { class: "ef-muted" }, "Capture o pacote:"), targetEl),
    lane, bar, h("div", { class: "ef-row" }, button), info));
  layout();
  return {
    update(next) { session = next; layout(); },
    destroy() { cancelAnimationFrame(raf); }
  };
};

export const TECH_RENDERERS = { terminal, codematrix, signal, nodes, packets };
